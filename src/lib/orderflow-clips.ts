export interface FootprintCell {
  price: number;
  bidVol: number; // Aggressive market sells hitting Bid
  askVol: number; // Aggressive market buys lifting Ask
}

export interface FootprintBar {
  id: string;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  levels: FootprintCell[];
  totalVol: number;
  delta: number;
  cvd: number;
  pocPrice: number;
  coverage: "full" | "partial";
}

export interface DomEntry {
  price: number;
  size: number;
  tag?: string; // e.g. "补单墙" / "撤单变薄"
}

export interface OrderflowClipStep {
  stepIndex: number;
  timestampLabel: string;
  headline: string;
  bars: FootprintBar[];
  asks: DomEntry[]; // Sorted high -> low for ladder display
  bids: DomEntry[]; // Sorted high -> low for ladder display
  lastPrice: number;
  paNote: string;
  ictNote: string;
  orderflowNote: string;
  essenceTakeaway: string;
  microSignal?: string;
}

export interface OrderflowTeachingClip {
  id: string;
  title: string;
  subtitle: string;
  tickSize: number;
  keyLevel: number;
  keyLevelLabel: string;
  steps: OrderflowClipStep[];
}

function makeBar(
  id: string,
  label: string,
  open: number,
  close: number,
  rawLevels: Array<[number, number, number]>, // [price, bidVol, askVol]
  prevCvd: number
): FootprintBar {
  const levels: FootprintCell[] = rawLevels
    .map(([price, bidVol, askVol]) => ({ price, bidVol, askVol }))
    .sort((a, b) => b.price - a.price);
  const high = Math.max(open, close, ...levels.map((l) => l.price));
  const low = Math.min(open, close, ...levels.map((l) => l.price));
  let totalVol = 0;
  let delta = 0;
  let pocPrice = close;
  let maxVol = -1;
  for (const l of levels) {
    const v = l.bidVol + l.askVol;
    totalVol += v;
    delta += l.askVol - l.bidVol;
    if (v > maxVol) {
      maxVol = v;
      pocPrice = l.price;
    }
  }
  return {
    id,
    label,
    open,
    high,
    low,
    close,
    levels,
    totalVol,
    delta,
    cvd: prevCvd + delta,
    pocPrice,
    coverage: "full",
  };
}

// ============================================================
// Clip 1: Liquidity Sweep + Passive Ask Absorption -> MSS Down
// ============================================================
const c1b1 = makeBar(
  "c1-1",
  "13:55",
  99.5,
  99.8,
  [
    [99.9, 12, 26],
    [99.8, 18, 44],
    [99.7, 22, 38],
    [99.6, 19, 31],
    [99.5, 14, 20],
  ],
  0
);
const c1b2 = makeBar(
  "c1-2",
  "14:00",
  99.8,
  99.9,
  [
    [100.0, 28, 52],
    [99.9, 34, 48],
    [99.8, 25, 36],
    [99.7, 16, 18],
  ],
  c1b1.cvd
);
const c1b3 = makeBar(
  "c1-3",
  "14:05",
  99.9,
  100.2,
  [
    [100.3, 14, 96],
    [100.2, 19, 118],
    [100.1, 21, 88],
    [100.0, 24, 72],
    [99.9, 12, 24],
  ],
  c1b2.cvd
);
const c1b4 = makeBar(
  "c1-4",
  "14:10",
  100.2,
  99.8,
  [
    [100.4, 8, 134],
    [100.3, 22, 126],
    [100.2, 46, 54],
    [100.1, 68, 20],
    [100.0, 82, 18],
    [99.9, 54, 16],
    [99.8, 42, 12],
  ],
  c1b3.cvd
);
const c1b5 = makeBar(
  "c1-5",
  "14:15",
  99.8,
  99.3,
  [
    [99.8, 58, 14],
    [99.7, 92, 16],
    [99.6, 108, 12],
    [99.5, 124, 18],
    [99.4, 86, 14],
    [99.3, 64, 22],
  ],
  c1b4.cvd
);

// ============================================================
// Clip 2: FVG Pullback + Selling Exhaustion + Stacked Buying Imbalance
// ============================================================
const c2b1 = makeBar(
  "c2-1",
  "09:30",
  99.2,
  99.8,
  [
    [99.8, 16, 62],
    [99.7, 14, 74],
    [99.6, 12, 82],
    [99.5, 18, 68],
    [99.4, 22, 46],
    [99.3, 19, 32],
    [99.2, 14, 20],
  ],
  0
);
const c2b2 = makeBar(
  "c2-2",
  "09:35",
  99.8,
  99.5,
  [
    [99.8, 42, 18],
    [99.7, 48, 22],
    [99.6, 36, 20],
    [99.5, 28, 26],
  ],
  c2b1.cvd
);
const c2b3 = makeBar(
  "c2-3",
  "09:40",
  99.5,
  99.4,
  [
    [99.5, 24, 22],
    [99.4, 30, 34],
    [99.3, 18, 46],
    [99.2, 4, 28],
  ],
  c2b2.cvd
);
const c2b4 = makeBar(
  "c2-4",
  "09:45",
  99.4,
  100.1,
  [
    [100.1, 12, 84],
    [100.0, 18, 126],
    [99.9, 14, 98],
    [99.8, 16, 86],
    [99.7, 18, 72],
    [99.6, 20, 58],
    [99.5, 22, 40],
    [99.4, 10, 24],
  ],
  c2b3.cvd
);

export const ORDERFLOW_TEACHING_CLIPS: OrderflowTeachingClip[] = [
  {
    id: "clip-sweep-absorption",
    title: "案例 1：前高扫流动性 + 被动卖盘吸收（假突破反转）",
    subtitle:
      "教学刻度 0.1 · 演示 PA“假突破”、ICT“扫前高 + MSS”与订单流“正 Delta 推不动 + 卖盘补单吸收”如何指向同一件事。",
    tickSize: 0.1,
    keyLevel: 100.0,
    keyLevelLabel: "1H 等高阻力 / 买方流动性 EQH @ 100.0",
    steps: [
      {
        stepIndex: 0,
        timestampLabel: "Step 1 / 4 · 14:00 逼近前高 100.0",
        headline: "价格试探 100.0 关键位：先标位置，不急着猜方向",
        bars: [c1b1, c1b2],
        lastPrice: 99.9,
        asks: [
          { price: 100.4, size: 88 },
          { price: 100.3, size: 95 },
          { price: 100.2, size: 74 },
          { price: 100.1, size: 62 },
          { price: 100.0, size: 140, tag: "前高厚卖盘" },
        ],
        bids: [
          { price: 99.9, size: 58 },
          { price: 99.8, size: 66 },
          { price: 99.7, size: 52 },
          { price: 99.6, size: 48 },
          { price: 99.5, size: 75 },
        ],
        paNote:
          "PA 视角：价格第二次贴近箱体上沿 100.0，15m 受保护回踩低点在 99.5。此时没有信号，任务只是划好边界。",
        ictNote:
          "ICT 视角：100.0 形成等高（EQH），上方大概率聚集空头止损单和突破追多买单（买方流动性 BSL）。",
        orderflowNote:
          "订单流视角：100.0 档位挂出 140 手限价卖盘；当前正 Delta 温和推进，等待观察买方撞上 100.0 墙时的真实反应。",
        essenceTakeaway:
          "在关键位没被测试前，三个流派都在做同一件事——定位“对手盘集中区”，而不是凭空预测涨跌。",
      },
      {
        stepIndex: 1,
        timestampLabel: "Step 2 / 4 · 14:05 放量刺破 100.0 冲至 100.3",
        headline: "突破瞬间主动买单激增，但看右侧盘口发生了什么！",
        bars: [c1b1, c1b2, c1b3],
        lastPrice: 100.2,
        asks: [
          { price: 100.5, size: 92 },
          { price: 100.4, size: 220, tag: "卖盘补单加厚" },
          { price: 100.3, size: 185, tag: "越吃越厚" },
          { price: 100.2, size: 70 },
          { price: 100.1, size: 42 },
        ],
        bids: [
          { price: 100.1, size: 38 },
          { price: 100.0, size: 44 },
          { price: 99.9, size: 35 },
          { price: 99.8, size: 40 },
          { price: 99.7, size: 52 },
        ],
        microSignal: "突破柱 Delta = +308（堆叠买方失衡），但上方卖盘反复补单",
        paNote:
          "PA 视角：实体阳线站上 100.0，单看普通 K 线非常像“放量真突破”，这是新手最容易追高的位置。",
        ictNote:
          "ICT 视角：价格刚扫入 100.0 上方的买方流动性池，但尚未收回区间，不能提前喊“假突破”。",
        orderflowNote:
          "订单流视角：100.1–100.3 连续出现 96、118、88 手主动市价买单（止损+追多触发），但看盘口 100.3/100.4 的卖盘不减反增到 185/220 手——高度怀疑有大被动卖单正在借流动性出货！",
        essenceTakeaway:
          "这就是订单流相对纯 K 线的增量价值：普通 K 线看起来很强，但盘口补单已经提前亮起“被动吸收”黄灯。",
      },
      {
        stepIndex: 2,
        timestampLabel: "Step 3 / 4 · 14:10 冲高 100.4 后剧烈收回 99.8",
        headline: "高位正 Delta 买不动 + 收回区间内 = 典型吸收与拒绝",
        bars: [c1b1, c1b2, c1b3, c1b4],
        lastPrice: 99.8,
        asks: [
          { price: 100.2, size: 130 },
          { price: 100.1, size: 118 },
          { price: 100.0, size: 165, tag: "阻力重新压顶" },
          { price: 99.9, size: 95 },
          { price: 99.8, size: 64 },
        ],
        bids: [
          { price: 99.7, size: 32 },
          { price: 99.6, size: 28 },
          { price: 99.5, size: 62 },
          { price: 99.4, size: 40 },
          { price: 99.3, size: 36 },
        ],
        microSignal: "顶部 100.4 出现 8×134 极端主动买单却收阴回落 → 买方被套（Trapped Buyers）",
        paNote:
          "PA 视角：长上影冲高回落，收盘退回 100.0 下方（收 99.8），构成“假突破拒绝”；下一步盯紧 99.5 回踩低点是否失守。",
        ictNote:
          "ICT 视角：确认向上扫过流动性（BSL Sweep）并收回区间。此时仍处于候选反转阶段，等待跌破 99.5 确认 MSS。",
        orderflowNote:
          "订单流视角：100.4 和 100.3 分别打出 134、126 手主动买单却一根价位都推不上去，随后 100.0 下方主动卖盘反扑（68、82 手），说明追高多头已被套在顶部（Trapped Buyers）！",
        essenceTakeaway:
          "记住核心公式：大量主动买单 + 价格推不动 + 回落 = 被动卖盘吸收 + 追多者变未来的止损燃料。",
      },
      {
        stepIndex: 3,
        timestampLabel: "Step 4 / 4 · 14:15 实体砸穿 99.5 收于 99.3",
        headline: "多头止损连环触发：PA 破位 = ICT MSS ↓ = 订单流卖方失衡",
        bars: [c1b1, c1b2, c1b3, c1b4, c1b5],
        lastPrice: 99.3,
        asks: [
          { price: 99.7, size: 94 },
          { price: 99.6, size: 110 },
          { price: 99.5, size: 138, tag: "支撑转阻力" },
          { price: 99.4, size: 86 },
          { price: 99.3, size: 72 },
        ],
        bids: [
          { price: 99.2, size: 26 },
          { price: 99.1, size: 24 },
          { price: 99.0, size: 48 },
          { price: 98.9, size: 32 },
          { price: 98.8, size: 30 },
        ],
        microSignal: "单柱 Delta = -436 · 99.5–99.7 连续三档卖方堆叠失衡（Stacked Selling Imbalance）",
        paNote:
          "PA 视角：实体大阴线跌破前回踩低点 99.5，上升结构被彻底破坏；失效条件设为连续两根收复 100.4 上方。",
        ictNote:
          "ICT 视角：正式确认向下市场结构转换（MSS ↓）+ 位移下跌，随后可观察反抽 99.6–99.9 失衡区时的二次承压。",
        orderflowNote:
          "订单流视角：买盘在 99.5 下方迅速变薄，主动卖单在 99.7/99.6/99.5 连续打出 92/108/124 手（单柱 Delta -436），刚才顶部被套的多头止损彻底引爆下跌。",
        essenceTakeaway:
          "到此三派彻底合拢：不是三个神奇指标巧合共振，而是同一场“吸收→被套→止损反踩”的完整微观博弈！",
      },
    ],
  },
  {
    id: "clip-fvg-stacked-imbalance",
    title: "案例 2：回踩 FVG + 卖压枯竭 + 买方堆叠失衡（真突破延续）",
    subtitle:
      "教学刻度 0.1 · 演示真趋势延续与假突破的区别：回踩时卖单越砸越少（Exhaustion），启动时主动买盘堆叠失衡且卖盘撤单。",
    tickSize: 0.1,
    keyLevel: 99.4,
    keyLevelLabel: "看涨 FVG 需求区 @ 99.2–99.5",
    steps: [
      {
        stepIndex: 0,
        timestampLabel: "Step 1 / 3 · 09:35 强力拉升后温和回踩 FVG",
        headline: "急涨留下失衡带，价格缩量回踩测试 99.5 边界",
        bars: [c2b1, c2b2],
        lastPrice: 99.5,
        asks: [
          { price: 99.9, size: 54 },
          { price: 99.8, size: 68 },
          { price: 99.7, size: 60 },
          { price: 99.6, size: 52 },
          { price: 99.5, size: 46 },
        ],
        bids: [
          { price: 99.4, size: 88, tag: "FVG 托盘" },
          { price: 99.3, size: 112, tag: "买盘集中" },
          { price: 99.2, size: 96 },
          { price: 99.1, size: 55 },
          { price: 99.0, size: 48 },
        ],
        paNote:
          "PA 视角：第一根大阳线推进强劲，第二根回撤幅度浅、实体小，属于健康回调而非恐慌抛售。",
        ictNote:
          "ICT 视角：价格回踩进早盘位移留下的看涨 FVG 上沿（99.5），等待低周期出现止跌反应，不闭眼挂单。",
        orderflowNote:
          "订单流视角：回踩柱虽然是阴线（Delta -68），但卖单成交量远小于第一根推升柱的买量（Delta +306），同时 99.3–99.4 下方买盘挂单饱满。",
        essenceTakeaway:
          "健康回踩的本质是获利盘小幅兑现，而不是主力反手砸盘——通过对比推进与回调的成交强度一眼可辨。",
      },
      {
        stepIndex: 1,
        timestampLabel: "Step 2 / 3 · 09:40 下探 99.2 出现“卖盘枯竭（Exhaustion）”",
        headline: "最低档只剩 4 手主动卖单：空头已经砸不动了",
        bars: [c2b1, c2b2, c2b3],
        lastPrice: 99.4,
        asks: [
          { price: 99.8, size: 48 },
          { price: 99.7, size: 42 },
          { price: 99.6, size: 38 },
          { price: 99.5, size: 34 },
          { price: 99.4, size: 28 },
        ],
        bids: [
          { price: 99.3, size: 124, tag: "护盘坚固" },
          { price: 99.2, size: 108 },
          { price: 99.1, size: 70 },
          { price: 99.0, size: 58 },
          { price: 98.9, size: 50 },
        ],
        microSignal: "最低档 99.2 仅 4 手主动卖单（vs 28 手主动买单）→ 典型卖方枯竭（Exhaustion）",
        paNote:
          "PA 视角：在需求区收出带下影的止跌十字星/锤子线，确认 99.2 附近有承接。",
        ictNote:
          "ICT 视角：FVG 被温和回补一半后迅速收回，满足回踩确认条件；失效位直接放在 99.2 下方。",
        orderflowNote:
          "订单流视角：看 99.2 最低档只有 4 手主动卖单，而 99.3/99.4 主动买单反超（单柱 Delta 转正 +54），说明卖盘在需求区内彻底枯竭。",
        essenceTakeaway:
          "对比案例 1 的“吸收”（巨量对撞）与案例 2 的“枯竭”（无人愿卖）：两者都是反转/延续的微观燃料，但足迹图一眼能分清。",
      },
      {
        stepIndex: 2,
        timestampLabel: "Step 3 / 3 · 09:45 连续买方堆叠失衡直接打穿 100.0",
        headline: "真突破的特征：买盘堆叠失衡 + 上方卖盘撤单变薄",
        bars: [c2b1, c2b2, c2b3, c2b4],
        lastPrice: 100.1,
        asks: [
          { price: 100.5, size: 42 },
          { price: 100.4, size: 36 },
          { price: 100.3, size: 28, tag: "卖盘撤离变薄" },
          { price: 100.2, size: 22 },
          { price: 100.1, size: 30 },
        ],
        bids: [
          { price: 100.0, size: 145, tag: "买盘跟进上移" },
          { price: 99.9, size: 110 },
          { price: 99.8, size: 88 },
          { price: 99.7, size: 74 },
          { price: 99.6, size: 60 },
        ],
        microSignal: "99.8–100.1 连续 4 档买方堆叠失衡（Delta +458），且突破后买盘在 100.0 托底",
        paNote:
          "PA 视角：大实体阳线干净收过 100.0 阻力，完成阻力转支撑（BOS ↑）。",
        ictNote:
          "ICT 视角：从 FVG 起涨完成顺势 BOS ↑，并创造新的下方失衡带作为下一道防守参考。",
        orderflowNote:
          "订单流视角：与案例 1 截然不同——价格冲过 100.0 时，上方卖盘没有补单抗压，反而撤退变薄（22–36 手），而买盘直接把 145 手托单抬升到 100.0 护盘！",
        essenceTakeaway:
          "同样是正 Delta 冲破 100.0：如果上方卖盘越吃越厚推不动，是陷阱；如果卖盘变薄且买盘跟着上移护盘，才是真突破。",
      },
    ],
  },
];
