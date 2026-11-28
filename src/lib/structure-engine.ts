import type {
  OhlcBar,
  ReplayQuizCase,
  StructureEvent,
  TechnicalBias,
  TimeframeAnalysis,
  TimeframeKey,
  UnifiedStudyLesson,
} from "./types";

const ROLE_META: Record<TimeframeKey, { title: string; desc: string }> = {
  "1W": {
    title: "大背景 · 定箱体",
    desc: "定位长期区间边界、主要波段高低与折溢价（Premium / Discount），避免在区间顶部追多或底部杀跌。",
  },
  "1D": {
    title: "主方向 · 辨波段",
    desc: "跟踪日线推进与回撤结构（BOS / MSS）及未回补公允价值缺口（FVG），界定主次节奏。",
  },
  "1H": {
    title: "事件层 · 找博弈",
    desc: "捕捉盘中等高/等低流动性池（EQH/EQL）、扫流动性刺穿（Sweep）与结构转换。",
  },
  "15m": {
    title: "验证层 · 看收回",
    desc: "观察价格越过关键位后是收盘收回（拒绝）还是站稳推进（延续），给出明确失效条件。",
  },
};

function roundPrice(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (Math.abs(n) >= 1000) return Math.round(n * 100) / 100;
  if (Math.abs(n) >= 10) return Math.round(n * 100) / 100;
  return Math.round(n * 10000) / 10000;
}

export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 10000) return n.toFixed(1);
  if (Math.abs(n) >= 100) return n.toFixed(2);
  return n.toFixed(2);
}

function calcEma20(bars: OhlcBar[]): Array<number | null> {
  if (bars.length === 0) return [];
  const k = 2 / 21;
  const out: Array<number | null> = [];
  let prev = bars[0].close;
  for (let i = 0; i < bars.length; i++) {
    if (i === 0) {
      prev = bars[i].close;
    } else {
      prev = bars[i].close * k + prev * (1 - k);
    }
    out.push(i >= 14 ? roundPrice(prev) : null);
  }
  return out;
}

function calcAtrSeries(bars: OhlcBar[], period = 14): number[] {
  const trs: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    if (i === 0) {
      trs.push(bars[i].high - bars[i].low);
    } else {
      const pc = bars[i - 1].close;
      trs.push(
        Math.max(
          bars[i].high - bars[i].low,
          Math.abs(bars[i].high - pc),
          Math.abs(bars[i].low - pc)
        )
      );
    }
  }
  const atrs: number[] = [];
  let running = 0;
  for (let i = 0; i < trs.length; i++) {
    running += trs[i];
    if (i >= period) running -= trs[i - period];
    const denom = Math.min(i + 1, period);
    atrs.push(running / denom);
  }
  return atrs;
}

interface SwingPoint {
  idx: number;
  confirmedIdx: number;
  time: number;
  confirmedTime: number;
  price: number;
  type: "high" | "low";
  swept?: boolean;
  broken?: boolean;
}

/**
 * Deterministic, strict no-lookahead PA + ICT structure detector.
 * Every event records BOTH occurredIdx and confirmedIdx so bar-by-bar replay
 * NEVER reveals future swings, BOS/MSS, FVG, or OB before the confirming bar closes.
 */
export function analyzeTimeframe(
  symbol: string,
  name: string,
  timeframe: TimeframeKey,
  rawBars: OhlcBar[],
  hasOrderflowData: boolean,
  dataCoverageNote: string
): TimeframeAnalysis {
  const ema20s = calcEma20(rawBars);
  const bars: OhlcBar[] = rawBars.map((b, i) => ({
    ...b,
    ema20: ema20s[i],
  }));

  const atrs = calcAtrSeries(bars, 14);
  const lastIdx = bars.length - 1;
  const lastAtr = lastIdx >= 0 ? roundPrice(atrs[lastIdx]) : null;
  const events: StructureEvent[] = [];
  let eventSeq = 0;
  const nextId = (prefix: string) => `${timeframe}-${prefix}-${++eventSeq}`;

  const orderflowCaveat = hasOrderflowData
    ? "该标的具备逐价主动成交与盘口深度数据，可切至「订单流实验室」直接核对逐档买卖量（Bid×Ask）、Delta 与挂单补撤。"
    : "传统市场零成本数据源仅含 OHLCV，缺少真实 Level-2 挂单与逐笔主动方向；下方订单流视角给出的是「若当时有盘口/足迹，需要核查哪项证据」，而非伪造数据。";

  const swingLeft = 2;
  const swingRight = 2;
  const swingHighs: SwingPoint[] = [];
  const swingLows: SwingPoint[] = [];

  // Step 1: Detect fractal swings (confirmed strictly at idx + swingRight)
  for (let i = swingLeft; i < bars.length - swingRight; i++) {
    const cur = bars[i];
    let isHigh = true;
    let isLow = true;
    for (let k = i - swingLeft; k <= i + swingRight; k++) {
      if (k === i) continue;
      if (bars[k].high >= cur.high) isHigh = false;
      if (bars[k].low <= cur.low) isLow = false;
    }
    const confIdx = i + swingRight;
    if (isHigh) {
      const sp: SwingPoint = {
        idx: i,
        confirmedIdx: confIdx,
        time: cur.time,
        confirmedTime: bars[confIdx].time,
        price: roundPrice(cur.high),
        type: "high",
      };
      swingHighs.push(sp);

      // Check for Equal Highs (EQH) against prior confirmed swing high
      const prevHigh = swingHighs.length >= 2 ? swingHighs[swingHighs.length - 2] : null;
      const tol = Math.max((atrs[i] || cur.close * 0.004) * 0.35, cur.close * 0.0018);
      if (prevHigh && Math.abs(prevHigh.price - sp.price) <= tol && sp.idx - prevHigh.idx <= 35) {
        const level = roundPrice(Math.max(prevHigh.price, sp.price));
        events.push({
          id: nextId("eqh"),
          kind: "EQH",
          timeframe,
          direction: "neutral",
          occurredIdx: sp.idx,
          occurredTime: sp.time,
          confirmedIdx: sp.confirmedIdx,
          confirmedTime: sp.confirmedTime,
          price: level,
          zoneLow: roundPrice(Math.min(prevHigh.price, sp.price)),
          zoneHigh: level,
          shortLabel: "EQH 等高",
          title: `${timeframe} 形成等高流动性候选区（${formatPrice(level)}）`,
          essenceSummary: `价格两次在 ${formatPrice(level)} 附近受阻回落，说明此处存在重复供给或卖盘承压，同时上方容易聚集空头止损单与突破买单。`,
          paView: `PA 视角：双顶/箱体上沿阻力 ${formatPrice(level)}。在此处不要提前猜突破，观察后续实体能否有效收在其上方。`,
          ictView: `ICT 视角：Equal Highs（EQH）构成明显的买方流动性池（BSL），价格常倾向先刺穿扫过该位置，再决定是真突破还是反转。`,
          orderflowView: `订单流视角：等高上方常堆积条件触发的买入市价单（空头止损+突破追多）。触发瞬间若出现大量主动买盘却推不动价格，需警惕被动卖盘吸收。${orderflowCaveat}`,
          invalidation: `实体 K 线放量收于 ${formatPrice(level)} 上方且回踩不跌回区间内，则转为阻力变支撑（S/R Flip）。`,
        });
      }
    }

    if (isLow) {
      const sp: SwingPoint = {
        idx: i,
        confirmedIdx: confIdx,
        time: cur.time,
        confirmedTime: bars[confIdx].time,
        price: roundPrice(cur.low),
        type: "low",
      };
      swingLows.push(sp);

      // Check for Equal Lows (EQL)
      const prevLow = swingLows.length >= 2 ? swingLows[swingLows.length - 2] : null;
      const tol = Math.max((atrs[i] || cur.close * 0.004) * 0.35, cur.close * 0.0018);
      if (prevLow && Math.abs(prevLow.price - sp.price) <= tol && sp.idx - prevLow.idx <= 35) {
        const level = roundPrice(Math.min(prevLow.price, sp.price));
        events.push({
          id: nextId("eql"),
          kind: "EQL",
          timeframe,
          direction: "neutral",
          occurredIdx: sp.idx,
          occurredTime: sp.time,
          confirmedIdx: sp.confirmedIdx,
          confirmedTime: sp.confirmedTime,
          price: level,
          zoneLow: level,
          zoneHigh: roundPrice(Math.max(prevLow.price, sp.price)),
          shortLabel: "EQL 等低",
          title: `${timeframe} 形成等低流动性候选区（${formatPrice(level)}）`,
          essenceSummary: `价格两次在 ${formatPrice(level)} 附近获支撑反弹，下方通常堆积多头防守止损与破位空单，构成重要博弈边界。`,
          paView: `PA 视角：双底/箱体下沿支撑 ${formatPrice(level)}。重点看再次测试时是长下影收回，还是实体阴线有效跌穿。`,
          ictView: `ICT 视角：Equal Lows（EQL）为卖方流动性池（SSL），常成为短线向下扫止损的目标区。`,
          orderflowView: `订单流视角：跌破 ${formatPrice(level)} 瞬间会触发一连串主动卖出市价单；若此时卖量激增但价格迅速收回，往往对应买盘限价吸收。${orderflowCaveat}`,
          invalidation: `收盘有效跌破 ${formatPrice(level)} 且反抽受阻于该位下方，说明支撑转阻力。`,
        });
      }
    }
  }

  // Step 2: Walk forward chronologically to detect Sweeps, BOS, MSS, FVG, and OB with strict visibility
  let currentTrend: TechnicalBias = "neutral";
  let activeSwingHigh: SwingPoint | null = null;
  let activeSwingLow: SwingPoint | null = null;

  for (let i = 3; i < bars.length; i++) {
    const bar = bars[i];
    const atr = atrs[i] || bar.close * 0.005 || 1;
    const body = Math.abs(bar.close - bar.open);
    const isDisplacement = body >= atr * 0.85;

    // Activate any swing whose confirmedIdx === i
    for (const sh of swingHighs) {
      if (sh.confirmedIdx === i) {
        activeSwingHigh = sh;
      }
    }
    for (const sl of swingLows) {
      if (sl.confirmedIdx === i) {
        activeSwingLow = sl;
      }
    }

    // 2a. Liquidity Sweep High (wick above confirmed swing high, close back below)
    if (
      activeSwingHigh &&
      !activeSwingHigh.swept &&
      !activeSwingHigh.broken &&
      i > activeSwingHigh.confirmedIdx &&
      bar.high > activeSwingHigh.price &&
      bar.close < activeSwingHigh.price
    ) {
      activeSwingHigh.swept = true;
      const lvl = activeSwingHigh.price;
      events.push({
        id: nextId("sweep-h"),
        kind: "SWEEP_HIGH",
        timeframe,
        direction: "bearish",
        occurredIdx: i,
        occurredTime: bar.time,
        confirmedIdx: i,
        confirmedTime: bar.time,
        price: roundPrice(bar.high),
        zoneLow: lvl,
        zoneHigh: roundPrice(bar.high),
        shortLabel: "Sweep ↑",
        title: `${timeframe} 刺穿前高 ${formatPrice(lvl)} 后收回（上扫拒绝）`,
        essenceSummary: `价格向上冲破前高 ${formatPrice(lvl)} 触及 ${formatPrice(bar.high)}，但收盘退回 ${formatPrice(bar.close)}，表明高位追买动能不足或遭遇更强的被动卖盘压制。`,
        paView: `PA 视角：典型的“假突破 / 冲高回落拒绝（Failed Breakout）”。单根收回只是预警，还需观察后续 K 线是否跌破最近回踩低点以确认转弱。`,
        ictView: `ICT 视角：上方买方流动性（BSL @ ${formatPrice(lvl)}）被扫过（Sweep）。接下来要等反向结构转换（MSS）或位移阴线确认，不单凭一根影线盲空。`,
        orderflowView: `订单流视角：在 ${formatPrice(lvl)}–${formatPrice(bar.high)} 区间需要核验：是否出现明显正 Delta（主动买单涌入）却无法维持高价（吸收假设），或是买盘耗尽（Exhaustion）。${orderflowCaveat}`,
        invalidation: `后续 K 线实体重新收在刺穿高点 ${formatPrice(bar.high)} 上方，则“假突破/吸收”假设失效。`,
      });
    }

    // 2b. Liquidity Sweep Low (wick below confirmed swing low, close back above)
    if (
      activeSwingLow &&
      !activeSwingLow.swept &&
      !activeSwingLow.broken &&
      i > activeSwingLow.confirmedIdx &&
      bar.low < activeSwingLow.price &&
      bar.close > activeSwingLow.price
    ) {
      activeSwingLow.swept = true;
      const lvl = activeSwingLow.price;
      events.push({
        id: nextId("sweep-l"),
        kind: "SWEEP_LOW",
        timeframe,
        direction: "bullish",
        occurredIdx: i,
        occurredTime: bar.time,
        confirmedIdx: i,
        confirmedTime: bar.time,
        price: roundPrice(bar.low),
        zoneLow: roundPrice(bar.low),
        zoneHigh: lvl,
        shortLabel: "Sweep ↓",
        title: `${timeframe} 下探前低 ${formatPrice(lvl)} 后收回（下扫承接）`,
        essenceSummary: `价格跌穿前低 ${formatPrice(lvl)} 至 ${formatPrice(bar.low)} 后收回 ${formatPrice(bar.close)}，说明低位抛压被有效承接、空头未能把价格按在区间下方。`,
        paView: `PA 视角：向下假跌破 / 弹簧测试（Spring / Failed Breakdown）。说明下方有承接，关注后续能否向上突破最近小高点确认反攻。`,
        ictView: `ICT 视角：卖方流动性（SSL @ ${formatPrice(lvl)}）已被扫过。若随后出现强劲阳线位移并打破最近受保护高点（MSS ↑），则构成经典反转结构。`,
        orderflowView: `订单流视角：跌破 ${formatPrice(lvl)} 一瞬间的主动卖单（负 Delta）若伴随下方买盘反复补单托住价格，就是典型买方吸收；随后看主动买单是否接棒。${orderflowCaveat}`,
        invalidation: `后续 K 线实体有效收在刺穿低点 ${formatPrice(bar.low)} 下方，则下扫承接假设失效。`,
      });
    }

    // 2c. Upward Structure Break (BOS_UP or MSS_UP)
    if (
      activeSwingHigh &&
      !activeSwingHigh.broken &&
      i > activeSwingHigh.confirmedIdx &&
      bar.close > activeSwingHigh.price
    ) {
      activeSwingHigh.broken = true;
      const lvl = activeSwingHigh.price;
      const isShift = currentTrend === "bearish" && isDisplacement;
      const kind = isShift ? "MSS_UP" : "BOS_UP";
      currentTrend = "bullish";

      events.push({
        id: nextId(isShift ? "mss-up" : "bos-up"),
        kind,
        timeframe,
        direction: "bullish",
        occurredIdx: i,
        occurredTime: bar.time,
        confirmedIdx: i,
        confirmedTime: bar.time,
        price: lvl,
        shortLabel: isShift ? "MSS ↑" : "BOS ↑",
        title: isShift
          ? `${timeframe} 强力收破前高 ${formatPrice(lvl)}（多头结构转换 MSS）`
          : `${timeframe} 实体收破前高 ${formatPrice(lvl)}（向上结构突破 BOS）`,
        essenceSummary: `收盘站上已确认波段高点 ${formatPrice(lvl)}（收 ${formatPrice(bar.close)}），说明买方愿意在更高价格成交并消化了该处原有卖盘。`,
        paView: isShift
          ? `PA 视角：空头节奏被大实体阳线打破，走出更高的高点（HH），观察回踩原阻力位 ${formatPrice(lvl)} 是否转为支撑。`
          : `PA 视角：多头趋势延续（Higher High），实体收盘确认而非影线虚破。回撤不破前低前维持偏多观察。`,
        ictView: isShift
          ? `ICT 视角：向上市场结构转换（MSS ↑），伴随明显位移（Displacement），可关注本段推进留下的看涨 FVG 或起涨前最后阴线（OB）的回踩反应。`
          : `ICT 视角：顺势结构突破（BOS ↑），确认高周期/本周期买方主导延续，回落至折价区（Discount）更有盈亏比优势。`,
        orderflowView: `订单流视角：真突破需要突破位上方持续出现主动买盘跟进（正 Delta 扩张）且卖盘挂单变薄或上移；若破位后买盘迅速枯竭，需提防假突破回落。${orderflowCaveat}`,
        invalidation: activeSwingLow
          ? `收盘有效跌破受保护波段低点 ${formatPrice(activeSwingLow.price)}，本段多头结构被破坏。`
          : `收盘迅速跌回 ${formatPrice(lvl)} 下方并连续两根无法收复。`,
      });

      // Detect Bullish Order Block (last bearish candle within 4 bars before displacement break)
      if (isDisplacement) {
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) {
          if (bars[k].close < bars[k].open) {
            events.push({
              id: nextId("ob-bull"),
              kind: "OB_BULL",
              timeframe,
              direction: "bullish",
              occurredIdx: k,
              occurredTime: bars[k].time,
              confirmedIdx: i, // Strictly visible ONLY after the break closes!
              confirmedTime: bar.time,
              price: roundPrice((bars[k].open + bars[k].low) / 2),
              zoneLow: roundPrice(bars[k].low),
              zoneHigh: roundPrice(bars[k].open),
              shortLabel: "OB +",
              title: `${timeframe} 候选看涨订单块（${formatPrice(bars[k].low)}–${formatPrice(bars[k].open)}）`,
              essenceSummary: `强力向上突破前的最后一根回调阴线区间，代表大资金发力推升前的密集换手区；价格再次回到此处时易出现多空再博弈。`,
              paView: `PA 视角：强力推进前的起涨需求区（Demand Zone），回踩该区间若出现下影收回则具备顺势观察价值。`,
              ictView: `ICT 视角：看涨订单块（Bullish OB），在突破 ${formatPrice(lvl)} 收盘确认后才成立，避免提前主观画框。`,
              orderflowView: `订单流视角：K 线无法证明这里一定有“机构埋单”；只有当价格回踩到 ${formatPrice(bars[k].low)}–${formatPrice(bars[k].open)} 时观察到真实买盘承接/卖压枯竭，才算验证生效。${orderflowCaveat}`,
              invalidation: `实体收盘完全跌穿该区间下沿 ${formatPrice(bars[k].low)}，需求区失效。`,
            });
            break;
          }
        }
      }
    }

    // 2d. Downward Structure Break (BOS_DOWN or MSS_DOWN)
    if (
      activeSwingLow &&
      !activeSwingLow.broken &&
      i > activeSwingLow.confirmedIdx &&
      bar.close < activeSwingLow.price
    ) {
      activeSwingLow.broken = true;
      const lvl = activeSwingLow.price;
      const isShift = currentTrend === "bullish" && isDisplacement;
      const kind = isShift ? "MSS_DOWN" : "BOS_DOWN";
      currentTrend = "bearish";

      events.push({
        id: nextId(isShift ? "mss-dn" : "bos-dn"),
        kind,
        timeframe,
        direction: "bearish",
        occurredIdx: i,
        occurredTime: bar.time,
        confirmedIdx: i,
        confirmedTime: bar.time,
        price: lvl,
        shortLabel: isShift ? "MSS ↓" : "BOS ↓",
        title: isShift
          ? `${timeframe} 强力跌破前低 ${formatPrice(lvl)}（空头结构转换 MSS）`
          : `${timeframe} 实体跌破前低 ${formatPrice(lvl)}（向下结构突破 BOS）`,
        essenceSummary: `收盘跌穿已确认波段低点 ${formatPrice(lvl)}（收 ${formatPrice(bar.close)}），表明原有买盘支撑已被击穿，卖方愿意接受更低价格出货。`,
        paView: isShift
          ? `PA 视角：上升波段的关键回踩低点失守（Lower Low），原有上涨节奏被破坏，反抽 ${formatPrice(lvl)} 不过是常见弱势确认。`
          : `PA 视角：空头趋势延续（Lower Low），未收复前高前不做逆势抄底假设。`,
        ictView: isShift
          ? `ICT 视角：向下市场结构转换（MSS ↓），伴随位移下跌。重点观察后续反抽上方看跌 FVG 或派发区（OB）的受阻反应。`
          : `ICT 视角：顺势向下突破（BOS ↓），空头结构延续，反抽至溢价区（Premium）才关注风险回报。`,
        orderflowView: `订单流视角：有效破位需要看到主动卖单持续释放（负 Delta 扩大）且买盘挂单撤退；若跌破后卖量骤减且买盘迅速拉回，警惕空头陷阱。${orderflowCaveat}`,
        invalidation: activeSwingHigh
          ? `实体收盘重新站上受保护波段高点 ${formatPrice(activeSwingHigh.price)}，本段空头结构失效。`
          : `迅速拉回 ${formatPrice(lvl)} 上方并连续站稳两根 K 线。`,
      });

      // Detect Bearish Order Block
      if (isDisplacement) {
        for (let k = i - 1; k >= Math.max(0, i - 4); k--) {
          if (bars[k].close > bars[k].open) {
            events.push({
              id: nextId("ob-bear"),
              kind: "OB_BEAR",
              timeframe,
              direction: "bearish",
              occurredIdx: k,
              occurredTime: bars[k].time,
              confirmedIdx: i,
              confirmedTime: bar.time,
              price: roundPrice((bars[k].high + bars[k].open) / 2),
              zoneLow: roundPrice(bars[k].open),
              zoneHigh: roundPrice(bars[k].high),
              shortLabel: "OB -",
              title: `${timeframe} 候选看跌订单块（${formatPrice(bars[k].open)}–${formatPrice(bars[k].high)}）`,
              essenceSummary: `向下强力破位前的最后一根阳线区间，记录了空头集中发力前的最后一批买盘成本区，反抽至此常遇解套盘与新空单压制。`,
              paView: `PA 视角：破位前的供给区（Supply Zone），反抽进入该区间若收出长上影或阴包阳则是偏空确认。`,
              ictView: `ICT 视角：看跌订单块（Bearish OB），严格在跌破 ${formatPrice(lvl)} 后才标记为有效候选区。`,
              orderflowView: `订单流视角：反抽进入 ${formatPrice(bars[k].open)}–${formatPrice(bars[k].high)} 时，观察是否出现主动买盘衰竭或卖方限价吸收，而非盲目挂左侧空单。${orderflowCaveat}`,
              invalidation: `实体收盘向上收穿 ${formatPrice(bars[k].high)}，该供给区失效。`,
            });
            break;
          }
        }
      }
    }

    // 2e. Fair Value Gap (FVG) — 3-candle sequence (i-2, i-1, i), strictly confirmed at i!
    const b0 = bars[i - 2];
    const b2 = bars[i];
    const minGap = Math.max(atr * 0.2, bar.close * 0.0008);

    if (b2.low - b0.high >= minGap) {
      const zLow = roundPrice(b0.high);
      const zHigh = roundPrice(b2.low);
      // Track mitigation strictly forward
      let mitigatedIdx: number | null = null;
      for (let m = i + 1; m < bars.length; m++) {
        if (bars[m].low <= zHigh) {
          mitigatedIdx = m;
          break;
        }
      }
      events.push({
        id: nextId("fvg-bull"),
        kind: "FVG_BULL",
        timeframe,
        direction: "bullish",
        occurredIdx: i - 1,
        occurredTime: bars[i - 1].time,
        confirmedIdx: i,
        confirmedTime: b2.time,
        price: roundPrice((zLow + zHigh) / 2),
        zoneLow: zLow,
        zoneHigh: zHigh,
        mitigatedIdx,
        shortLabel: "FVG +",
        title: `${timeframe} 看涨公允价值缺口（${formatPrice(zLow)}–${formatPrice(zHigh)}）`,
        essenceSummary: `三根 K 线急速拉升导致首尾影线未重叠，说明买方在 ${formatPrice(zLow)}–${formatPrice(zHigh)} 区间以极高紧迫度扫空了薄弱卖盘，成交极不充分。`,
        paView: `PA 视角：强劲单边推进留下的“真空加速带 / 突破缺口”，价格回踩此带时往往考验多头是否愿意继续护盘。`,
        ictView: `ICT 视角：看涨 FVG（BISI，买方失衡/卖方低效）。在第三根收盘瞬间成立，后续若价格回踩进入 ${formatPrice(zLow)}–${formatPrice(zHigh)}，重点观察是否出现下影收回或低周期止跌确认。`,
        orderflowView: `订单流视角：价格快速穿越说明当时卖盘流动性稀薄、主动买盘出现堆叠失衡（Stacked Imbalance）。再次回踩此区时看卖压是否枯竭。${orderflowCaveat}`,
        invalidation: `实体收盘直接跌穿缺口下沿 ${formatPrice(zLow)}，说明失衡区被完全击穿转为反压（Inversion FVG）。`,
      });
    } else if (b0.low - b2.high >= minGap) {
      const zLow = roundPrice(b2.high);
      const zHigh = roundPrice(b0.low);
      let mitigatedIdx: number | null = null;
      for (let m = i + 1; m < bars.length; m++) {
        if (bars[m].high >= zLow) {
          mitigatedIdx = m;
          break;
        }
      }
      events.push({
        id: nextId("fvg-bear"),
        kind: "FVG_BEAR",
        timeframe,
        direction: "bearish",
        occurredIdx: i - 1,
        occurredTime: bars[i - 1].time,
        confirmedIdx: i,
        confirmedTime: b2.time,
        price: roundPrice((zLow + zHigh) / 2),
        zoneLow: zLow,
        zoneHigh: zHigh,
        mitigatedIdx,
        shortLabel: "FVG -",
        title: `${timeframe} 看跌公允价值缺口（${formatPrice(zLow)}–${formatPrice(zHigh)}）`,
        essenceSummary: `三根 K 线急速下挫在 ${formatPrice(zLow)}–${formatPrice(zHigh)} 留下影线空白，说明卖方不计成本向下砸单而买盘承接稀薄。`,
        paView: `PA 视角：空头强势加速带，反抽至此区间常遭遇套牢盘与顺势卖盘压制。`,
        ictView: `ICT 视角：看跌 FVG（SIBI，卖方失衡/买方低效）。在第三根收盘瞬间成立，后续若反抽进入 ${formatPrice(zLow)}–${formatPrice(zHigh)}，重点观察是否承压受阻。`,
        orderflowView: `订单流视角：对应急速下跌中的卖方堆叠失衡与买盘抽离；反抽该区间时需观察买盘能否放量吸收上方供给。${orderflowCaveat}`,
        invalidation: `实体收盘向上突破缺口上沿 ${formatPrice(zHigh)}，空头失衡失效。`,
      });
    }
  }

  // Dealing range from recent 40 bars (or all bars if fewer)
  const rangeWindow = bars.slice(-40);
  const rangeHigh = roundPrice(Math.max(...rangeWindow.map((b) => b.high)));
  const rangeLow = roundPrice(Math.min(...rangeWindow.map((b) => b.low)));
  const equilibrium = roundPrice((rangeHigh + rangeLow) / 2);
  const lastClose = bars[lastIdx]?.close ?? equilibrium;
  const relPos = rangeHigh > rangeLow ? (lastClose - rangeLow) / (rangeHigh - rangeLow) : 0.5;
  const zoneStatus: "premium" | "equilibrium" | "discount" =
    relPos >= 0.58 ? "premium" : relPos <= 0.42 ? "discount" : "equilibrium";

  // Keep the most recent 18 high-signal events so chart stays readable
  const prunedEvents = events.slice(-18);

  const recentStruct = [...prunedEvents]
    .reverse()
    .find((e) => e.kind.startsWith("MSS") || e.kind.startsWith("BOS"));
  const recentSweep = [...prunedEvents]
    .reverse()
    .find((e) => e.kind.startsWith("SWEEP"));
  const openFvg = [...prunedEvents]
    .reverse()
    .find((e) => e.kind.startsWith("FVG") && e.mitigatedIdx === null);

  const zoneCn =
    zoneStatus === "premium"
      ? "溢价区（区间上半部）"
      : zoneStatus === "discount"
        ? "折价区（区间下半部）"
        : "中轴平衡区";

  const summaryParts: string[] = [
    `${name} ${timeframe} 当前收于 ${formatPrice(lastClose)}，处于近 ${rangeWindow.length} 根区间（${formatPrice(rangeLow)}–${formatPrice(rangeHigh)}）的${zoneCn}（中轴 ${formatPrice(equilibrium)}）。`,
  ];
  if (recentStruct) {
    summaryParts.push(`最近结构信号为「${recentStruct.shortLabel} @ ${formatPrice(recentStruct.price)}」。`);
  }
  if (recentSweep) {
    summaryParts.push(`曾出现「${recentSweep.shortLabel} @ ${formatPrice(recentSweep.price)}」流动性扫过。`);
  }
  if (openFvg) {
    summaryParts.push(
      `下方/上方仍存未回补 ${openFvg.shortLabel}（${formatPrice(openFvg.zoneLow ?? openFvg.price)}–${formatPrice(openFvg.zoneHigh ?? openFvg.price)}）。`
    );
  }

  return {
    timeframe,
    roleTitle: ROLE_META[timeframe].title,
    roleDesc: ROLE_META[timeframe].desc,
    bars,
    events: prunedEvents,
    rangeHigh,
    rangeLow,
    equilibrium,
    zoneStatus,
    trendBias: currentTrend,
    atr14: lastAtr,
    summary: summaryParts.join(""),
    dataCoverageNote,
  };
}

/**
 * Picks the highest-value teaching event from 1H / 15m / 1D and creates a
 * bar-by-bar blind replay quiz strictly obeying no-lookahead visibility.
 */
export function buildReplayQuizCase(
  symbol: string,
  name: string,
  timeframes: Partial<Record<TimeframeKey, TimeframeAnalysis>>
): ReplayQuizCase | null {
  const candidates: Array<{ tf: TimeframeKey; analysis: TimeframeAnalysis }> = [];
  for (const tf of ["1H", "15m", "1D"] as TimeframeKey[]) {
    const a = timeframes[tf];
    if (a && a.bars.length >= 25 && a.events.length > 0) {
      candidates.push({ tf, analysis: a });
    }
  }
  if (candidates.length === 0) return null;

  const priority = (kind: StructureEvent["kind"]): number => {
    if (kind === "SWEEP_HIGH" || kind === "SWEEP_LOW") return 5;
    if (kind === "MSS_UP" || kind === "MSS_DOWN") return 4;
    if (kind === "BOS_UP" || kind === "BOS_DOWN") return 3;
    if (kind === "FVG_BULL" || kind === "FVG_BEAR") return 2;
    return 1;
  };

  let best: { tf: TimeframeKey; analysis: TimeframeAnalysis; ev: StructureEvent; score: number } | null = null;

  for (const { tf, analysis } of candidates) {
    const maxFreeze = analysis.bars.length - 5; // Ensure at least 4 bars after event to step through!
    const minFreeze = Math.max(12, Math.floor(analysis.bars.length * 0.35));
    for (const ev of analysis.events) {
      if (ev.confirmedIdx < minFreeze || ev.confirmedIdx > maxFreeze) continue;
      const score = priority(ev.kind) * 100 + ev.confirmedIdx;
      if (!best || score > best.score) {
        best = { tf, analysis, ev, score };
      }
    }
  }

  // Fallback: pick latest event that still has >= 3 bars after it
  if (!best) {
    const first = candidates[0];
    const fallbackEv = [...first.analysis.events]
      .reverse()
      .find((e) => e.confirmedIdx <= first.analysis.bars.length - 3);
    if (!fallbackEv) return null;
    best = { tf: first.tf, analysis: first.analysis, ev: fallbackEv, score: 1 };
  }

  const { tf, analysis, ev } = best;
  const freezeIdx = Math.max(10, ev.confirmedIdx);
  const revealEndIdx = Math.min(analysis.bars.length - 1, freezeIdx + 6);
  const freezeBar = analysis.bars[freezeIdx];
  const endBar = analysis.bars[revealEndIdx];
  // Strictly compute ATR using ONLY bars up to freezeIdx (zero future leakage!)
  const frozenBars = analysis.bars.slice(0, freezeIdx + 1);
  const frozenAtrs = calcAtrSeries(frozenBars, 14);
  const atr = frozenAtrs[frozenAtrs.length - 1] || freezeBar.close * 0.005 || 1;
  const move = endBar.close - freezeBar.close;

  const isBearishEvent = ev.direction === "bearish";
  const isBullishEvent = ev.direction === "bullish";
  let expectedOutcome: "continuation" | "rejection" | "range" = "range";
  if (Math.abs(move) < atr * 0.45) {
    expectedOutcome = "range";
  } else if (
    (isBullishEvent && move > 0) ||
    (isBearishEvent && move < 0)
  ) {
    expectedOutcome = "continuation";
  } else {
    expectedOutcome = "rejection";
  }

  const pctMove = ((endBar.close - freezeBar.close) / freezeBar.close) * 100;
  const moveDirText = pctMove >= 0 ? `上涨 +${pctMove.toFixed(2)}%` : `下跌 ${pctMove.toFixed(2)}%`;

  const outcomeSummary =
    expectedOutcome === "continuation"
      ? `随后 ${revealEndIdx - freezeIdx} 根 K 线顺着信号方向延续（${formatPrice(freezeBar.close)} → ${formatPrice(endBar.close)}，${moveDirText}），说明关键位处的供需失衡获得了持续跟进。`
      : expectedOutcome === "rejection"
        ? `随后 ${revealEndIdx - freezeIdx} 根 K 线出现反向走法（${formatPrice(freezeBar.close)} → ${formatPrice(endBar.close)}，${moveDirText}），正好演示了为什么任何单一形态都不是 100% 胜率，必须先写清「失效条件」。`
        : `随后 ${revealEndIdx - freezeIdx} 根 K 线围绕 ${formatPrice(freezeBar.close)} 窄幅整理（最终 ${formatPrice(endBar.close)}，${moveDirText}），说明该位置多空分歧尚未彻底出清，耐心等待二次确认比急着入场更重要。`;

  return {
    id: `quiz-${symbol}-${tf}-${ev.id}`,
    symbol,
    timeframe: tf,
    freezeIdx,
    revealEndIdx,
    targetEventId: ev.id,
    keyLevelPrice: ev.price,
    keyLevelLabel: `${ev.shortLabel} @ ${formatPrice(ev.price)}`,
    promptQuestion: `画面已冻结在 ${name}（${tf}）刚出现「${ev.shortLabel}（${formatPrice(ev.price)}）」的收盘瞬间（当时收盘 ${formatPrice(freezeBar.close)}）。不偷看后面 K 线，请先判断接下来 ${revealEndIdx - freezeIdx} 根更像哪一种演变，再点击「下一根」逐步验证：`,
    bullishCondition: `后续实体收盘站稳 ${formatPrice(Math.max(ev.price, freezeBar.high))} 上方且回踩不破，证明主动买盘持续接棒。`,
    bearishCondition: `后续实体收破 ${formatPrice(Math.min(ev.price, freezeBar.low))} 下方且反抽受阻，证明供给压倒承接。`,
    invalidationRule: ev.invalidation,
    expectedOutcome,
    outcomeSummary,
    threeSchoolBreakdown: {
      essence: ev.essenceSummary,
      pa: ev.paView,
      ict: ev.ictView,
      orderflow: ev.orderflowView,
    },
  };
}

export function buildUnifiedLesson(
  name: string,
  timeframes: Partial<Record<TimeframeKey, TimeframeAnalysis>>,
  featuredEvent: StructureEvent | null,
  hasOrderflowData: boolean
): UnifiedStudyLesson {
  const tf1W = timeframes["1W"];
  const tf1D = timeframes["1D"];
  const tf1H = timeframes["1H"];
  const tf15m = timeframes["15m"];

  const htfDesc = tf1W
    ? `周线位于${tf1W.zoneStatus === "premium" ? "溢价区" : tf1W.zoneStatus === "discount" ? "折价区" : "中轴区"}（${formatPrice(tf1W.rangeLow)}–${formatPrice(tf1W.rangeHigh)}）`
    : tf1D
      ? `日线区间 ${formatPrice(tf1D.rangeLow)}–${formatPrice(tf1D.rangeHigh)}`
      : "高周期震荡区间";

  const d1BiasCn =
    tf1D?.trendBias === "bullish"
      ? "偏多结构"
      : tf1D?.trendBias === "bearish"
        ? "偏空结构"
        : "中性整理";

  if (!featuredEvent) {
    return {
      headline: `${name} 多周期处于区间平衡博弈，等待边界突破或扫流动性`,
      underlyingEssence: `${htfDesc}，日线呈现${d1BiasCn}。当价格处在区间中段时，主动买卖双方都没有迫切推动价格的动力，胜率往往最低。`,
      paLens: `PA 视角：盯紧 ${tf1D ? `${formatPrice(tf1D.rangeLow)} / ${formatPrice(tf1D.rangeHigh)}` : "近期箱体边界"}，等价格触及边界后再看收盘是拒绝还是站稳。`,
      ictLens: `ICT 视角：中轴附近缺少清晰流动性猎杀目标，耐心等待价格去测试上方 EQH/前高或下方 EQL/前低。`,
      orderflowLens: hasOrderflowData
        ? "订单流视角：区间中段通常 Delta 来回拉锯，切到「订单流实验室」重点盯住边界厚挂单墙被测试时的吸收与撤单。"
        : "订单流视角：当前标的仅提供免费多周期 OHLCV，无真实 L2/逐笔成交；建议切到右侧「订单流实验室（OKX BTC 永续）」体验真实盘口与足迹图。",
      commonPitfall: "新手最常犯的错是在区间正中间强行套用 PA 或 ICT 名词找交易机会，把随机波动当成机构信号。",
      keyLevels: tf1D
        ? `日线区间 ${formatPrice(tf1D.rangeLow)} – ${formatPrice(tf1D.rangeHigh)}（中轴 ${formatPrice(tf1D.equilibrium)}）`
        : "参考当前图表标注的区间上下沿",
      invalidation: "任何在箱体边界做出的判断，都以实体有效收破该边界且回踩不回为失效标准。",
    };
  }

  return {
    headline: `${name}：${featuredEvent.title}`,
    underlyingEssence: `【多周期上下文】${htfDesc}，日线${d1BiasCn}。回到本次核心事件：${featuredEvent.essenceSummary}`,
    paLens: featuredEvent.paView,
    ictLens: featuredEvent.ictView,
    orderflowLens: featuredEvent.orderflowView,
    commonPitfall:
      "注意：PA 与 ICT 往往是在用不同词汇描述同一组 K 线，不能把“PA 假突破 + ICT 扫流动性”当成两份独立证据；真正能缩小解释范围的增量证据是收盘确认与真实订单流（成交方向 + 盘口挂单变化）。",
    keyLevels: [
      tf1D ? `日线中轴 ${formatPrice(tf1D.equilibrium)}` : null,
      tf1H ? `1H 区间 ${formatPrice(tf1H.rangeLow)}–${formatPrice(tf1H.rangeHigh)}` : null,
      tf15m ? `15m 焦点位 ${formatPrice(featuredEvent.price)}` : `焦点位 ${formatPrice(featuredEvent.price)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    invalidation: featuredEvent.invalidation,
  };
}
