export type BaseCurrency = "CNY" | "USD";

export type RebalanceMode = "threshold" | "periodic" | "hybrid";
export type RebalancePeriod = "quarterly" | "semiannual" | "annual";

export const DEFAULT_USD_TO_CNY_RATE = 7.25;

export interface AssetWeights {
  /** 美股 / 发达市场权益 (%) */
  usEquityPct: number;
  /** A 股 / 港股权益 (%) */
  cnHkEquityPct: number;
  /** 短债 / 同业存单 / 定期存款 (%) */
  shortBondPct: number;
  /** 长债 / 高久期利率债 (%) */
  longBondPct: number;
  /** 黄金 (%) */
  goldPct: number;
  /** 现金 / 货币基金 (%) */
  cashPct: number;
}

export interface RebalanceRuleConfig {
  mode: RebalanceMode;
  thresholdPct: number;
  period: RebalancePeriod;
  allowCashBufferCondition: string;
}

export interface HouseholdAllocationInput {
  baseCurrency: BaseCurrency;
  /** 美元兑人民币参考汇率（1 USD = ? CNY，默认 7.25，用于跨币种刚性支出折算） */
  usdToCnyRate?: number;
  /** 家庭总金融资产（本位币计价） */
  totalFinancialAssets: number;
  /** 月度刚性支出（房贷/房租、基本生活、医保教育刚需，本位币） */
  monthlyEssentialExpense: number;
  /** 紧急备用金覆盖月数（建议 6–12 个月） */
  emergencyMonthsTarget: number;
  /** 1~3 年内刚性大额支出（按 nearTermObligationCurrency 原币填写） */
  nearTermObligations1to3Y: number;
  /** 1~3 年内大额支出用途说明 */
  nearTermObligationLabel: string;
  /** 1~3 年内刚性支出的结算币种（原币） */
  nearTermObligationCurrency: BaseCurrency;
  /** 剩余可投资资金的配比（总和应为 100%） */
  weights: AssetWeights;
  /** 可投资组合的外币未对冲敞口比例（0~100%） */
  fxExposurePct: number;
  /** 组合加权年化综合费率（bps，100 bps = 1.00%） */
  annualFeeBps: number;
  /** 10 年费率拖累测算用毛回报教学基准（%，绝非未来承诺） */
  expectedAnnualGrossReturnPct: number;
  /** 单情景期末估算亏损容忍线（%，针对家庭总金融资产，教学情景口径） */
  maxDrawdownTolerancePct: number;
  /** 个人再平衡纪律条款配置 */
  rebalanceRule: RebalanceRuleConfig;
}

export interface AllocationPreset {
  id: string;
  label: string;
  summary: string;
  input: HouseholdAllocationInput;
}

export interface BalanceSheetBreakdown {
  usdToCnyRate: number;
  totalFinancialAssets: number;
  emergencyFundRequired: number;
  emergencyFundAllocated: number;
  emergencyShortfall: number;
  /** 近端支出原币金额（按 nearTermObligationCurrency 计价） */
  nearTermOriginalAmount: number;
  nearTermOriginalCurrency: BaseCurrency;
  /** 是否存在跨币种折算 */
  hasNearTermCurrencyConversion: boolean;
  /** 折算为家庭本位币后的 1~3 年刚性支出预留额 */
  nearTermRequired: number;
  nearTermLocked: number;
  nearTermShortfall: number;
  safetyBucketTotal: number;
  safetyBucketPctOfTotal: number;
  investableCapital: number;
  investablePctOfTotal: number;
  rawWeightSum: number;
  isWeightSumValid: boolean;
  normalizedWeights: AssetWeights;
  /** 穿透安全垫后，占家庭总金融资产的真实大类敞口 (%) */
  totalAssetsExposure: AssetWeights;
  /** 穿透后总权益占总金融资产比例 (%) */
  totalEquityPctOfTotal: number;
  /** 仅可投资金中权益占比 (%) */
  investableEquityPct: number;
  /** 估算债券与组合加权久期（年） */
  bondSleeveDurationYears: number;
  investableDurationYears: number;
  /** 建议自然外币敞口参考（美股 + 黄金外币计价属性参考） */
  naturalFxReferencePct: number;
}

export interface StressScenarioAssumption {
  label: string;
  shockText: string;
}

export type StressVerdict = "pass" | "caution" | "breach";

export interface StressScenarioResult {
  id:
    | "stagflation_shock"
    | "recession_credit_crunch"
    | "fx_mismatch_reversal"
    | "liquidity_tightening_double_kill";
  title: string;
  historicalReference: string;
  mechanismSummary: string;
  teachingDisclaimer: string;
  assumptions: StressScenarioAssumption[];
  /** 可投资金单情景期末估算收益率（本位币口径，%） */
  investableNominalReturnPct: number;
  /** 可投资金单情景期末估算盈亏额（本位币） */
  investableNominalPnL: number;
  /** 家庭总金融资产（含安全垫）单情景期末估算收益率（%） */
  totalAssetsNominalReturnPct: number;
  /** 家庭总金融资产单情景期末估算盈亏额（本位币） */
  totalAssetsNominalPnL: number;
  /** 扣除情景通胀后的家庭总金融资产实际购买力变化（%） */
  realPurchasingPowerReturnPct: number;
  /** 情景设定的年通胀率 (%) */
  scenarioInflationPct: number;
  /** 汇率折算拖累/贡献（仅作用于外币资产敞口，占可投资金 %） */
  fxTranslationImpactPct: number;
  /** 汇率折算拖累/贡献金额（本位币） */
  fxTranslationImpactAmount: number;
  /** 外币敞口篮子原币名义收益（%，用于交叉项精确校验） */
  foreignSleeveLocalReturnPct: number;
  /** 外币代表资产原币名义收益（%，用于直观对比汇率错配） */
  nominalForeignAssetReturnPct: number;
  /** 单情景期末估算亏损是否击穿用户设定的容忍线 */
  breachesDrawdownTolerance: boolean;
  /** 是否存在安全垫不足导致被迫在低点割肉的风险 */
  forcedLiquidationRisk: boolean;
  verdict: StressVerdict;
  keyTakeaway: string;
}

export interface AllocationRiskAlert {
  id: string;
  severity: "danger" | "caution" | "info";
  category:
    | "safety_cushion"
    | "near_term_mismatch"
    | "concentration"
    | "fx_risk"
    | "duration"
    | "fee_drag"
    | "weight_sum";
  title: string;
  detail: string;
  actionHint: string;
}

export interface FeeDragYearPoint {
  year: number;
  grossValue: number;
  netValue: number;
  lowCostBenchmarkValue: number;
}

export interface FeeDrag10YResult {
  horizonYears: number;
  principal: number;
  assumedGrossReturnPct: number;
  annualFeePct: number;
  lowCostBenchmarkFeePct: number;
  grossEndingValue: number;
  netEndingValue: number;
  lowCostEndingValue: number;
  totalFeeDragAmount: number;
  excessDragVsIndexAmount: number;
  dragShareOfGrossGainPct: number;
  yearlySeries: FeeDragYearPoint[];
  teachingNote: string;
}

export interface DisciplineCharter {
  title: string;
  generatedAtDate: string;
  clauses: Array<{
    id: string;
    heading: string;
    body: string;
  }>;
  plainText: string;
}

export interface HouseholdAllocationResult {
  input: Required<HouseholdAllocationInput>;
  balanceSheet: BalanceSheetBreakdown;
  stressScenarios: StressScenarioResult[];
  alerts: AllocationRiskAlert[];
  feeDrag10Y: FeeDrag10YResult;
  disciplineCharter: DisciplineCharter;
}

export const ALLOCATION_PRESETS: AllocationPreset[] = [
  {
    id: "steady_cn_family",
    label: "典型人民币平衡家庭",
    summary: "120 万资产 · 6 个月备用金 · 2 年内 25 万刚性支出 · 均衡全球配置",
    input: {
      baseCurrency: "CNY",
      usdToCnyRate: DEFAULT_USD_TO_CNY_RATE,
      totalFinancialAssets: 1_200_000,
      monthlyEssentialExpense: 18_000,
      emergencyMonthsTarget: 6,
      nearTermObligations1to3Y: 250_000,
      nearTermObligationLabel: "子女教育与家庭置换预算",
      nearTermObligationCurrency: "CNY",
      weights: {
        usEquityPct: 30,
        cnHkEquityPct: 20,
        shortBondPct: 20,
        longBondPct: 10,
        goldPct: 12,
        cashPct: 8,
      },
      fxExposurePct: 38,
      annualFeeBps: 35,
      expectedAnnualGrossReturnPct: 6.5,
      maxDrawdownTolerancePct: 15,
      rebalanceRule: {
        mode: "hybrid",
        thresholdPct: 5,
        period: "semiannual",
        allowCashBufferCondition:
          "当家庭主收入面临裁员/行业收缩不确定性，或可投资金权益占比因大涨偏离目标超过 +8% 时，允许先将超配部分落袋为短债/货基，绝不因情绪恐慌在下跌中清仓。",
      },
    },
  },
  {
    id: "fx_mismatch_homebuyer",
    label: "高外币敞口 + 人民币买房刚需",
    summary: "200 万资产 · 70% 美元敞口 · 2 年内 60 万人民币首付（检验汇率错配）",
    input: {
      baseCurrency: "CNY",
      usdToCnyRate: DEFAULT_USD_TO_CNY_RATE,
      totalFinancialAssets: 2_000_000,
      monthlyEssentialExpense: 22_000,
      emergencyMonthsTarget: 6,
      nearTermObligations1to3Y: 600_000,
      nearTermObligationLabel: "2 年内人民币购房首付",
      nearTermObligationCurrency: "CNY",
      weights: {
        usEquityPct: 55,
        cnHkEquityPct: 10,
        shortBondPct: 10,
        longBondPct: 15,
        goldPct: 5,
        cashPct: 5,
      },
      fxExposurePct: 75,
      annualFeeBps: 85,
      expectedAnnualGrossReturnPct: 7.0,
      maxDrawdownTolerancePct: 18,
      rebalanceRule: {
        mode: "threshold",
        thresholdPct: 5,
        period: "quarterly",
        allowCashBufferCondition:
          "距离刚性人民币支出不足 18 个月时，强制将对应额度分批换回本位币短债/存单，不赌短期汇率方向。",
      },
    },
  },
  {
    id: "defensive_purchasing_power",
    label: "低波防守型家庭（抗回撤/防滞胀）",
    summary: "300 万资产 · 12 个月备用金 · 重短债与黄金 · 检验通胀购买力侵蚀",
    input: {
      baseCurrency: "CNY",
      usdToCnyRate: DEFAULT_USD_TO_CNY_RATE,
      totalFinancialAssets: 3_000_000,
      monthlyEssentialExpense: 25_000,
      emergencyMonthsTarget: 12,
      nearTermObligations1to3Y: 300_000,
      nearTermObligationLabel: "医疗与赡养预留金",
      nearTermObligationCurrency: "CNY",
      weights: {
        usEquityPct: 15,
        cnHkEquityPct: 10,
        shortBondPct: 35,
        longBondPct: 15,
        goldPct: 15,
        cashPct: 10,
      },
      fxExposurePct: 25,
      annualFeeBps: 20,
      expectedAnnualGrossReturnPct: 5.0,
      maxDrawdownTolerancePct: 10,
      rebalanceRule: {
        mode: "periodic",
        thresholdPct: 5,
        period: "annual",
        allowCashBufferCondition:
          "当长债名义收益率低于通胀预期或高收益信用利差处于历史低分位时，暂停拉长久期，新增资金优先留存短债与货基。",
      },
    },
  },
];

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.round(n * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

export function convertCurrencyAmount(
  amount: number,
  from: BaseCurrency,
  to: BaseCurrency,
  usdToCnyRate = DEFAULT_USD_TO_CNY_RATE
): number {
  const safeRate = clamp(usdToCnyRate, 3, 15);
  if (from === to) return round2(amount);
  if (from === "USD" && to === "CNY") {
    return round2(amount * safeRate);
  }
  return round2(amount / safeRate);
}

export function formatCurrencyAmount(
  amount: number,
  currency: BaseCurrency
): string {
  const symbol = currency === "CNY" ? "¥" : "$";
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  if (currency === "CNY") {
    if (abs >= 100_000_000) {
      return `${sign}${symbol}${(abs / 100_000_000).toFixed(2)}亿`;
    }
    if (abs >= 10_000) {
      return `${sign}${symbol}${(abs / 10_000).toFixed(2).replace(/\.?0+$/, "")}万`;
    }
    return `${sign}${symbol}${Math.round(abs).toLocaleString("zh-CN")}`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}${symbol}${Math.round(abs).toLocaleString("en-US")}`;
}

export function sanitizeAllocationInput(
  raw: HouseholdAllocationInput
): Required<HouseholdAllocationInput> {
  const rateRaw =
    typeof raw.usdToCnyRate === "number" && Number.isFinite(raw.usdToCnyRate)
      ? raw.usdToCnyRate
      : DEFAULT_USD_TO_CNY_RATE;
  return {
    baseCurrency: raw.baseCurrency === "USD" ? "USD" : "CNY",
    usdToCnyRate: round2(clamp(rateRaw, 3, 15)),
    totalFinancialAssets: clamp(raw.totalFinancialAssets, 0, 10_000_000_000),
    monthlyEssentialExpense: clamp(raw.monthlyEssentialExpense, 0, 50_000_000),
    emergencyMonthsTarget: clamp(raw.emergencyMonthsTarget, 0, 36),
    nearTermObligations1to3Y: clamp(
      raw.nearTermObligations1to3Y,
      0,
      10_000_000_000
    ),
    nearTermObligationLabel: (
      raw.nearTermObligationLabel || "1~3 年刚性支出"
    ).trim(),
    nearTermObligationCurrency:
      raw.nearTermObligationCurrency === "USD" ? "USD" : "CNY",
    weights: {
      usEquityPct: clamp(raw.weights.usEquityPct, 0, 100),
      cnHkEquityPct: clamp(raw.weights.cnHkEquityPct, 0, 100),
      shortBondPct: clamp(raw.weights.shortBondPct, 0, 100),
      longBondPct: clamp(raw.weights.longBondPct, 0, 100),
      goldPct: clamp(raw.weights.goldPct, 0, 100),
      cashPct: clamp(raw.weights.cashPct, 0, 100),
    },
    fxExposurePct: clamp(raw.fxExposurePct, 0, 100),
    annualFeeBps: clamp(raw.annualFeeBps, 0, 400),
    expectedAnnualGrossReturnPct: clamp(raw.expectedAnnualGrossReturnPct, 0, 20),
    maxDrawdownTolerancePct: clamp(raw.maxDrawdownTolerancePct, 3, 60),
    rebalanceRule: {
      mode: raw.rebalanceRule.mode,
      thresholdPct: clamp(raw.rebalanceRule.thresholdPct, 1, 20),
      period: raw.rebalanceRule.period,
      allowCashBufferCondition: (
        raw.rebalanceRule.allowCashBufferCondition ||
        "仅当家庭现金流出现客观缺口或单类资产大幅超配触发再平衡上限时提高现金比例。"
      ).trim(),
    },
  };
}

function normalizeWeights(w: AssetWeights): {
  rawSum: number;
  normalized: AssetWeights;
} {
  const rawSum = round2(
    w.usEquityPct +
      w.cnHkEquityPct +
      w.shortBondPct +
      w.longBondPct +
      w.goldPct +
      w.cashPct
  );
  if (rawSum <= 0) {
    return {
      rawSum: 0,
      normalized: {
        usEquityPct: 0,
        cnHkEquityPct: 0,
        shortBondPct: 0,
        longBondPct: 0,
        goldPct: 0,
        cashPct: 100,
      },
    };
  }
  const scale = 100 / rawSum;
  return {
    rawSum,
    normalized: {
      usEquityPct: round2(w.usEquityPct * scale),
      cnHkEquityPct: round2(w.cnHkEquityPct * scale),
      shortBondPct: round2(w.shortBondPct * scale),
      longBondPct: round2(w.longBondPct * scale),
      goldPct: round2(w.goldPct * scale),
      cashPct: round2(w.cashPct * scale),
    },
  };
}

function computeBalanceSheet(
  input: Required<HouseholdAllocationInput>
): BalanceSheetBreakdown {
  const total = input.totalFinancialAssets;
  const emergencyFundRequired = round2(
    input.monthlyEssentialExpense * input.emergencyMonthsTarget
  );
  const emergencyFundAllocated = round2(Math.min(total, emergencyFundRequired));
  const emergencyShortfall = round2(
    Math.max(0, emergencyFundRequired - total)
  );

  const afterEmergency = Math.max(0, total - emergencyFundRequired);
  const nearTermOriginalAmount = round2(input.nearTermObligations1to3Y);
  const nearTermOriginalCurrency = input.nearTermObligationCurrency;
  const hasNearTermCurrencyConversion =
    nearTermOriginalAmount > 0 &&
    nearTermOriginalCurrency !== input.baseCurrency;

  // Convert cross-currency near-term obligation strictly into household baseCurrency
  const nearTermRequired = convertCurrencyAmount(
    nearTermOriginalAmount,
    nearTermOriginalCurrency,
    input.baseCurrency,
    input.usdToCnyRate
  );
  const nearTermLocked = round2(Math.min(afterEmergency, nearTermRequired));
  const nearTermShortfall = round2(
    Math.max(0, nearTermRequired - afterEmergency)
  );

  const safetyBucketTotal = round2(emergencyFundAllocated + nearTermLocked);
  const investableCapital = round2(
    Math.max(0, total - emergencyFundRequired - nearTermRequired)
  );

  const safetyBucketPctOfTotal =
    total > 0 ? round2((safetyBucketTotal / total) * 100) : 0;
  const investablePctOfTotal =
    total > 0 ? round2((investableCapital / total) * 100) : 0;

  const { rawSum, normalized } = normalizeWeights(input.weights);
  const isWeightSumValid = Math.abs(rawSum - 100) <= 0.5;

  const invShare = total > 0 ? investableCapital / total : 0;
  const emergShare = total > 0 ? emergencyFundAllocated / total : 0;
  const nearTermShare = total > 0 ? nearTermLocked / total : 0;

  const totalAssetsExposure: AssetWeights = {
    usEquityPct: round2(normalized.usEquityPct * invShare),
    cnHkEquityPct: round2(normalized.cnHkEquityPct * invShare),
    shortBondPct: round2(
      normalized.shortBondPct * invShare + nearTermShare * 100
    ),
    longBondPct: round2(normalized.longBondPct * invShare),
    goldPct: round2(normalized.goldPct * invShare),
    cashPct: round2(normalized.cashPct * invShare + emergShare * 100),
  };

  const investableEquityPct = round2(
    normalized.usEquityPct + normalized.cnHkEquityPct
  );
  const totalEquityPctOfTotal = round2(
    totalAssetsExposure.usEquityPct + totalAssetsExposure.cnHkEquityPct
  );

  const bondWeight = normalized.shortBondPct + normalized.longBondPct;
  const bondSleeveDurationYears =
    bondWeight > 0
      ? round2(
          (normalized.shortBondPct * 1.5 + normalized.longBondPct * 12.0) /
            bondWeight
        )
      : 0;
  const investableDurationYears = round2(
    (normalized.shortBondPct * 1.5 +
      normalized.longBondPct * 12.0 +
      normalized.cashPct * 0.2) /
      100
  );

  const naturalFxReferencePct =
    input.baseCurrency === "CNY"
      ? round2(Math.min(100, normalized.usEquityPct + normalized.goldPct))
      : round2(Math.min(100, normalized.cnHkEquityPct));

  return {
    usdToCnyRate: input.usdToCnyRate,
    totalFinancialAssets: total,
    emergencyFundRequired,
    emergencyFundAllocated,
    emergencyShortfall,
    nearTermOriginalAmount,
    nearTermOriginalCurrency,
    hasNearTermCurrencyConversion,
    nearTermRequired,
    nearTermLocked,
    nearTermShortfall,
    safetyBucketTotal,
    safetyBucketPctOfTotal,
    investableCapital,
    investablePctOfTotal,
    rawWeightSum: rawSum,
    isWeightSumValid,
    normalizedWeights: normalized,
    totalAssetsExposure,
    totalEquityPctOfTotal,
    investableEquityPct,
    bondSleeveDurationYears,
    investableDurationYears,
    naturalFxReferencePct,
  };
}

/**
 * Splits normalized investable weights into exact foreign-currency sleeve vs base-currency sleeve
 * so that FX shocks apply ONLY to foreign-currency assets: (1 + r_foreign) * (1 + fx_shock) - 1,
 * never multiplying base-currency assets by the FX shock.
 */
function splitForeignAndBaseSleeveWeights(
  weights: AssetWeights,
  fxExposurePct: number,
  baseCurrency: BaseCurrency
): { foreign: AssetWeights; base: AssetWeights } {
  const priorityOrder: Array<keyof AssetWeights> =
    baseCurrency === "CNY"
      ? [
          "usEquityPct",
          "goldPct",
          "longBondPct",
          "shortBondPct",
          "cashPct",
          "cnHkEquityPct",
        ]
      : [
          "cnHkEquityPct",
          "shortBondPct",
          "longBondPct",
          "cashPct",
          "goldPct",
          "usEquityPct",
        ];

  const foreign: AssetWeights = {
    usEquityPct: 0,
    cnHkEquityPct: 0,
    shortBondPct: 0,
    longBondPct: 0,
    goldPct: 0,
    cashPct: 0,
  };
  const base: AssetWeights = { ...weights };

  let remainingFx = clamp(fxExposurePct, 0, 100);
  for (const key of priorityOrder) {
    if (remainingFx <= 0) break;
    const take = Math.min(base[key], remainingFx);
    foreign[key] = take;
    base[key] = Math.max(0, base[key] - take);
    remainingFx -= take;
  }

  return { foreign, base };
}

function sumWeightedReturn(weights: AssetWeights, returnsPct: AssetWeights): number {
  return (
    weights.usEquityPct * returnsPct.usEquityPct +
    weights.cnHkEquityPct * returnsPct.cnHkEquityPct +
    weights.shortBondPct * returnsPct.shortBondPct +
    weights.longBondPct * returnsPct.longBondPct +
    weights.goldPct * returnsPct.goldPct +
    weights.cashPct * returnsPct.cashPct
  );
}

interface ScenarioSpec {
  id: StressScenarioResult["id"];
  title: string;
  historicalReference: string;
  mechanismSummary: string;
  assetReturnsPct: AssetWeights;
  safetyReturnPct: number;
  fxMoveAgainstBasePct: number;
  inflationPct: number;
  headlineForeignAssetReturnPct: number;
  assumptions: StressScenarioAssumption[];
}

function buildStressScenarios(
  input: Required<HouseholdAllocationInput>,
  bs: BalanceSheetBreakdown
): StressScenarioResult[] {
  const isCny = input.baseCurrency === "CNY";
  const fxPairLabel = isCny ? "美元兑人民币 (USD/CNY)" : "非美货币兑美元";
  const teachingDisclaimer =
    "教学情景期末估算损益（基于历史宏观传导机制参数假设，非历史路径峰谷最大回撤，亦不构成未来收益预测）。";

  const specs: ScenarioSpec[] = [
    {
      id: "stagflation_shock",
      title: "1. 通胀与滞胀冲击",
      historicalReference: "历史机制参照：1970s 滞胀期 / 2022 上半年能源通胀冲击",
      mechanismSummary:
        "高通胀迫使名义利率与贴现率大幅上行，高估值权益与长久期国债同步承压；现金名义不亏但实际购买力缩水，黄金与实物敞口提供部分缓冲。",
      assetReturnsPct: {
        usEquityPct: -18,
        cnHkEquityPct: -14,
        shortBondPct: 1.5,
        longBondPct: -20,
        goldPct: 14,
        cashPct: 2.5,
      },
      safetyReturnPct: 2.2,
      fxMoveAgainstBasePct: isCny ? 3 : -2,
      inflationPct: 5.5,
      headlineForeignAssetReturnPct: -18,
      assumptions: [
        { label: "通胀率假设", shockText: "+5.5% YoY（侵蚀现金购买力）" },
        { label: "10Y 利率变动", shockText: "+180 bps（长债久期 -20%）" },
        { label: "权益冲击", shockText: "美股 -18% · A/港股 -14%" },
        { label: "避险与现金", shockText: "黄金 +14% · 短债 +1.5% · 货基 +2.5%" },
      ],
    },
    {
      id: "recession_credit_crunch",
      title: "2. 经济衰退与信用紧缩",
      historicalReference: "历史机制参照：2008 信用危机 / 2020 Q1 流动性休克",
      mechanismSummary:
        "企业盈利下修叠加信用利差飙升，风险资产大幅回撤；央行降息托底推动高质量长债上涨避险。核心考验：紧急备用金是否足够厚，避免在权益腰斩区被迫卖股变现。",
      assetReturnsPct: {
        usEquityPct: -32,
        cnHkEquityPct: -28,
        shortBondPct: 3.5,
        longBondPct: 14,
        goldPct: 6,
        cashPct: 1.8,
      },
      safetyReturnPct: 2.0,
      fxMoveAgainstBasePct: isCny ? 4 : -4,
      inflationPct: 0.8,
      headlineForeignAssetReturnPct: -32,
      assumptions: [
        { label: "企业盈利与信用", shockText: "权益大幅回撤：美股 -32% · A/港股 -28%" },
        { label: "政策利率路径", shockText: "央行降息 -150 bps（长债 +14% 避险）" },
        { label: "黄金与短债", shockText: "黄金 +6% · 短债 +3.5% · 货基 +1.8%" },
        { label: "汇率避险", shockText: `${fxPairLabel} ${isCny ? "+4%" : "-4%"}` },
      ],
    },
    {
      id: "fx_mismatch_reversal",
      title: "3. 本位币汇率反向波动（经典错配）",
      historicalReference:
        "真实家庭痛点：海外股市名义上涨，但本位币大幅升值叠加近端刚性支出到期",
      mechanismSummary: isCny
        ? "美股按美元计价大涨 +12%，但美元兑人民币同步走弱 -12%（人民币升值）；若家庭未锁定近期人民币大额支出的币种，账面“美股赚钱”换回人民币可能变成零收益甚至亏损。"
        : "海外权益按当地货币上涨 +12%，但外币兑美元同步走弱 -12%，非美敞口未对冲部分遭遇汇率折算回吐。",
      assetReturnsPct: {
        usEquityPct: isCny ? 12 : 4,
        cnHkEquityPct: isCny ? 4 : 12,
        shortBondPct: 2.5,
        longBondPct: 3.0,
        goldPct: 5.0,
        cashPct: 2.0,
      },
      safetyReturnPct: 2.0,
      fxMoveAgainstBasePct: -12,
      inflationPct: 1.5,
      headlineForeignAssetReturnPct: 12,
      assumptions: [
        {
          label: "海外权益原币收益",
          shockText: isCny ? "美股美元计价 +12%" : "非美权益原币 +12%",
        },
        {
          label: "汇率反向冲击",
          shockText: `${fxPairLabel} -12%（仅作用于外币敞口）`,
        },
        {
          label: "受影响敞口",
          shockText: `按外币未对冲敞口 ${input.fxExposurePct.toFixed(0)}% 执行 (1+r_fx)(1+fx)-1`,
        },
        {
          label: "其他资产原币",
          shockText: "短债 +2.5% · 长债 +3.0% · 黄金 +5.0%",
        },
      ],
    },
    {
      id: "liquidity_tightening_double_kill",
      title: "4. 流动性紧缩与股债双杀",
      historicalReference: "历史机制参照：2022 美联储激进加息 + QT 缩表",
      mechanismSummary:
        "实际利率快速飙升（+220 bps）打破传统“股跌债涨”负相关假设，高久期长债与股票同步深跌，黄金也因无息属性承压；唯有短久期现金/短债与低集中度能守住亏损底线。",
      assetReturnsPct: {
        usEquityPct: -24,
        cnHkEquityPct: -22,
        shortBondPct: -1.5,
        longBondPct: -24,
        goldPct: -3,
        cashPct: 3.2,
      },
      safetyReturnPct: 2.5,
      fxMoveAgainstBasePct: isCny ? 5 : -5,
      inflationPct: 3.8,
      headlineForeignAssetReturnPct: -24,
      assumptions: [
        { label: "实际利率飙升", shockText: "+220 bps（股债相关性转正双杀）" },
        { label: "权益与长债", shockText: "美股 -24% · A/港股 -22% · 长债 -24%" },
        { label: "黄金与短久期", shockText: "黄金 -3% · 短债 -1.5% · 货基 +3.2%" },
        { label: "汇率波动", shockText: `${fxPairLabel} ${isCny ? "+5%" : "-5%"}` },
      ],
    },
  ];

  const w = bs.normalizedWeights;
  const feePct = input.annualFeeBps / 100;
  const { foreign: foreignW, base: baseW } = splitForeignAndBaseSleeveWeights(
    w,
    input.fxExposurePct,
    input.baseCurrency
  );
  const foreignWeightTotal =
    foreignW.usEquityPct +
    foreignW.cnHkEquityPct +
    foreignW.shortBondPct +
    foreignW.longBondPct +
    foreignW.goldPct +
    foreignW.cashPct;
  const baseWeightTotal = Math.max(0, 100 - foreignWeightTotal);

  return specs.map((spec) => {
    const foreignSleeveLocalReturnPct =
      foreignWeightTotal > 0
        ? sumWeightedReturn(foreignW, spec.assetReturnsPct) / foreignWeightTotal
        : 0;
    const baseSleeveLocalReturnPct =
      baseWeightTotal > 0
        ? sumWeightedReturn(baseW, spec.assetReturnsPct) / baseWeightTotal
        : 0;

    // Exact FX cross-term ONLY on the foreign-currency slice:
    // r_foreign_base = (1 + r_foreign_local) * (1 + fx_shock) - 1
    const fxRateDecimal = spec.fxMoveAgainstBasePct / 100;
    const foreignInBaseReturnPct =
      ((1 + foreignSleeveLocalReturnPct / 100) * (1 + fxRateDecimal) - 1) * 100;

    const fxShare = foreignWeightTotal / 100;
    const baseShare = baseWeightTotal / 100;

    const fxTranslationImpactPct = round2(
      fxShare * (foreignInBaseReturnPct - foreignSleeveLocalReturnPct)
    );
    const fxTranslationImpactAmount = round2(
      (bs.investableCapital * fxTranslationImpactPct) / 100
    );

    const investableNominalReturnPct = round2(
      baseShare * baseSleeveLocalReturnPct +
        fxShare * foreignInBaseReturnPct -
        feePct
    );
    const investableNominalPnL = round2(
      (bs.investableCapital * investableNominalReturnPct) / 100
    );

    // Safety bucket: emergency fund stays in base currency; near-term locked matches nearTermObligationCurrency
    const emergencyPnL =
      (bs.emergencyFundAllocated * spec.safetyReturnPct) / 100;
    const nearTermLocalReturnDecimal = spec.safetyReturnPct / 100;
    const nearTermBaseReturnDecimal = bs.hasNearTermCurrencyConversion
      ? (1 + nearTermLocalReturnDecimal) * (1 + fxRateDecimal) - 1
      : nearTermLocalReturnDecimal;
    const nearTermPnL = bs.nearTermLocked * nearTermBaseReturnDecimal;
    const safetyPnL = emergencyPnL + nearTermPnL;

    const totalAssetsNominalPnL = round2(investableNominalPnL + safetyPnL);
    const totalAssetsNominalReturnPct =
      bs.totalFinancialAssets > 0
        ? round2((totalAssetsNominalPnL / bs.totalFinancialAssets) * 100)
        : 0;

    const realPurchasingPowerReturnPct = round2(
      ((1 + totalAssetsNominalReturnPct / 100) / (1 + spec.inflationPct / 100) -
        1) *
        100
    );

    const scenarioLossPct = Math.max(0, -totalAssetsNominalReturnPct);
    const breachesDrawdownTolerance =
      scenarioLossPct > input.maxDrawdownTolerancePct;

    const forcedLiquidationRisk =
      bs.emergencyShortfall > 0 ||
      bs.nearTermShortfall > 0 ||
      (investableNominalReturnPct <= -15 && input.emergencyMonthsTarget < 4);

    let verdict: StressVerdict = "pass";
    if (breachesDrawdownTolerance || forcedLiquidationRisk) {
      verdict = "breach";
    } else if (
      scenarioLossPct > input.maxDrawdownTolerancePct * 0.7 ||
      realPurchasingPowerReturnPct <= -8 ||
      (spec.id === "fx_mismatch_reversal" && fxTranslationImpactPct <= -6)
    ) {
      verdict = "caution";
    }

    let keyTakeaway = "";
    if (spec.id === "stagflation_shock") {
      keyTakeaway =
        realPurchasingPowerReturnPct < -6
          ? `通胀 +5.5% 叠加长久期/高估值承压，家庭总资产实际购买力期末估算缩水 ${Math.abs(realPurchasingPowerReturnPct).toFixed(1)}%。可检查长债占比（当前 ${w.longBondPct.toFixed(0)}%）与黄金对冲比例（${w.goldPct.toFixed(0)}%）。`
          : `在通胀滞胀冲击下，实际购买力期末估算变动为 ${realPurchasingPowerReturnPct.toFixed(1)}%，短久期与黄金缓冲发挥了稳定器作用。`;
    } else if (spec.id === "recession_credit_crunch") {
      keyTakeaway = forcedLiquidationRisk
        ? `安全垫不足或备用金偏薄，在权益 -30% 级衰退冲击时存在被迫低位变现风险；先补足 ${input.emergencyMonthsTarget} 个月刚性备用金比择时更重要。`
        : `总资产单情景期末估算变动 ${totalAssetsNominalReturnPct.toFixed(1)}%，紧急备用金（${formatCurrencyAmount(bs.emergencyFundAllocated, input.baseCurrency)}）可支撑家庭熬过衰退周期而无需低位卖股。`;
    } else if (spec.id === "fx_mismatch_reversal") {
      keyTakeaway = `外币资产篮子原币估算收益 ${foreignSleeveLocalReturnPct >= 0 ? "+" : ""}${foreignSleeveLocalReturnPct.toFixed(1)}%，但 ${input.fxExposurePct.toFixed(0)}% 未对冲外币敞口在汇率 -12% 时产生 ${fxTranslationImpactPct.toFixed(1)}%（${formatCurrencyAmount(fxTranslationImpactAmount, input.baseCurrency)}）折算拖累，折回${input.baseCurrency}后可投资金期末净收益为 ${investableNominalReturnPct >= 0 ? "+" : ""}${investableNominalReturnPct.toFixed(1)}%。`;
    } else {
      keyTakeaway = breachesDrawdownTolerance
        ? `股债双杀单情景期末估算亏损 ${scenarioLossPct.toFixed(1)}%，超过你设定的 ${input.maxDrawdownTolerancePct.toFixed(0)}% 容忍线；主要来自权益（${(w.usEquityPct + w.cnHkEquityPct).toFixed(0)}%）与长债（${w.longBondPct.toFixed(0)}%）同向承压。`
        : `即使 2022 式股债双杀重演，因安全垫隔离与久期控制，总资产单情景期末估算亏损 ${scenarioLossPct.toFixed(1)}% 仍落在 ${input.maxDrawdownTolerancePct.toFixed(0)}% 容忍线内。`;
    }

    return {
      id: spec.id,
      title: spec.title,
      historicalReference: spec.historicalReference,
      mechanismSummary: spec.mechanismSummary,
      teachingDisclaimer,
      assumptions: spec.assumptions,
      investableNominalReturnPct,
      investableNominalPnL,
      totalAssetsNominalReturnPct,
      totalAssetsNominalPnL,
      realPurchasingPowerReturnPct,
      scenarioInflationPct: spec.inflationPct,
      fxTranslationImpactPct,
      fxTranslationImpactAmount,
      foreignSleeveLocalReturnPct: round2(foreignSleeveLocalReturnPct),
      nominalForeignAssetReturnPct: spec.headlineForeignAssetReturnPct,
      breachesDrawdownTolerance,
      forcedLiquidationRisk,
      verdict,
      keyTakeaway,
    };
  });
}

function buildRiskAlerts(
  input: Required<HouseholdAllocationInput>,
  bs: BalanceSheetBreakdown,
  scenarios: StressScenarioResult[]
): AllocationRiskAlert[] {
  const alerts: AllocationRiskAlert[] = [];
  const w = bs.normalizedWeights;

  if (!bs.isWeightSumValid) {
    alerts.push({
      id: "weight_sum_mismatch",
      severity: "caution",
      category: "weight_sum",
      title: `可投资金配比合计为 ${bs.rawWeightSum.toFixed(1)}%（非 100%）`,
      detail:
        "引擎已按比例归一化计算压力测试结果，建议点击「自动补足至 100%」以获得最精确的个人纪律条款。",
      actionHint: "调整大类权重使总和等于 100%。",
    });
  }

  if (bs.emergencyShortfall > 0) {
    alerts.push({
      id: "emergency_shortfall",
      severity: "danger",
      category: "safety_cushion",
      title: `紧急备用金缺口 ${formatCurrencyAmount(bs.emergencyShortfall, input.baseCurrency)}`,
      detail: `按月刚性支出 ${formatCurrencyAmount(input.monthlyEssentialExpense, input.baseCurrency)} × ${input.emergencyMonthsTarget} 个月，应先预留 ${formatCurrencyAmount(bs.emergencyFundRequired, input.baseCurrency)} 不可冒风险的安全垫。`,
      actionHint: "优先补足高流动性存款/货基安全垫，再谈风险资产配置。",
    });
  } else if (
    input.emergencyMonthsTarget < 6 &&
    input.monthlyEssentialExpense > 0
  ) {
    alerts.push({
      id: "emergency_thin",
      severity: "caution",
      category: "safety_cushion",
      title: `紧急备用金仅覆盖 ${input.emergencyMonthsTarget} 个月刚性支出`,
      detail:
        "若家庭仅依赖单一工资收入或处于波动行业，低于 6 个月的备用金容易在经济下行叠加股市回撤时被迫低位变现。",
      actionHint: "建议评估收入稳定性，考虑将备用金提高至 6–12 个月。",
    });
  }

  if (bs.nearTermShortfall > 0) {
    alerts.push({
      id: "near_term_shortfall",
      severity: "danger",
      category: "near_term_mismatch",
      title: `1~3 年刚性支出（${input.nearTermObligationLabel}）资金缺口 ${formatCurrencyAmount(bs.nearTermShortfall, input.baseCurrency)}`,
      detail: bs.hasNearTermCurrencyConversion
        ? `原币支出 ${formatCurrencyAmount(bs.nearTermOriginalAmount, bs.nearTermOriginalCurrency)} 按汇率 ${bs.usdToCnyRate.toFixed(2)} 折算需预留 ${formatCurrencyAmount(bs.nearTermRequired, input.baseCurrency)}，扣除紧急备用金后资金尚不足以覆盖。`
        : "扣除紧急备用金后，剩余金融资产尚不足以全额覆盖 1~3 年内刚性支出，当前可投资风险资金应为 0。",
      actionHint: "严禁把 1~3 年内必须动用的钱投入权益或长久期资产搏收益。",
    });
  }

  if (bs.hasNearTermCurrencyConversion && bs.nearTermShortfall === 0) {
    alerts.push({
      id: "near_term_cross_currency_info",
      severity: "info",
      category: "fx_risk",
      title: `近端刚性支出已按 ${bs.usdToCnyRate.toFixed(2)} 汇率折算为 ${formatCurrencyAmount(bs.nearTermRequired, input.baseCurrency)}`,
      detail: `你的 1~3 年支出以 ${bs.nearTermOriginalCurrency} 计价（${formatCurrencyAmount(bs.nearTermOriginalAmount, bs.nearTermOriginalCurrency)}），建议直接以 ${bs.nearTermOriginalCurrency} 存款/短债锁仓，彻底消除到期前换汇波动风险。`,
      actionHint: `用对应币种（${bs.nearTermOriginalCurrency}）低波资产匹配该笔近端负债。`,
    });
  }

  if (
    bs.nearTermRequired > 0 &&
    input.fxExposurePct >= 50 &&
    input.nearTermObligationCurrency === input.baseCurrency
  ) {
    alerts.push({
      id: "fx_near_term_warning",
      severity: "caution",
      category: "fx_risk",
      title: `外币敞口达 ${input.fxExposurePct.toFixed(0)}%，注意与近期${input.baseCurrency}支出隔离`,
      detail: `你未来 1~3 年有 ${formatCurrencyAmount(bs.nearTermRequired, input.baseCurrency)} 的${input.baseCurrency}刚性支出。若未将这笔钱单独锁定在${input.baseCurrency}短债/存款中，汇率单年反向波动 10%~12% 会直接吞噬海外投资收益。`,
      actionHint: "坚持“近端支出按币种专款锁仓 + 远期可投资金再做跨境分散”。",
    });
  }

  const maxSingleSleeve = Math.max(
    w.usEquityPct,
    w.cnHkEquityPct,
    w.shortBondPct,
    w.longBondPct,
    w.goldPct,
    w.cashPct
  );
  if (bs.investableCapital > 0 && maxSingleSleeve > 60) {
    alerts.push({
      id: "single_asset_concentration",
      severity: "caution",
      category: "concentration",
      title: `单一资产类别占比高达 ${maxSingleSleeve.toFixed(0)}%（集中度偏高）`,
      detail:
        "单一资产集中度超过 60% 时，家庭净值高度绑定单一宏观因子（如单一国家利率、估值周期或监管周期）。",
      actionHint: "检查是否具备跨市场、跨久期或抗通胀资产对冲。",
    });
  }

  if (bs.investableCapital > 0 && w.longBondPct >= 30) {
    alerts.push({
      id: "duration_risk",
      severity: "caution",
      category: "duration",
      title: `长债高久期占比 ${w.longBondPct.toFixed(0)}%（债仓估算久期 ${bs.bondSleeveDurationYears.toFixed(1)} 年）`,
      detail:
        "长债在衰退期是优秀避险垫，但在通胀或财政供给冲击导致利率上行 150–200 bps 时，其账面跌幅可达 18%–24%（类似 2022 年）。",
      actionHint: "明确区分“短债保本金”与“长债博利率下行/衰退对冲”两种完全不同的功能。",
    });
  }

  if (input.annualFeeBps >= 80 && bs.investableCapital > 0) {
    alerts.push({
      id: "high_fee_drag",
      severity: "caution",
      category: "fee_drag",
      title: `年化综合费率 ${(input.annualFeeBps / 100).toFixed(2)}%（${input.annualFeeBps} bps）偏高`,
      detail:
        "费率是投资中唯一确定每年扣除的负复利。主动管理费、申赎费、高频换手滑点或高费率跨境通道会在 10 年维度吃掉显著份额的复利收益。",
      actionHint: "核查持仓底层的管理费 + 托管费 + 换汇点差，对比 0.10%~0.25% 宽基 ETF。",
    });
  }

  const breachedScenarios = scenarios.filter((s) => s.breachesDrawdownTolerance);
  if (breachedScenarios.length > 0 && bs.investableCapital > 0) {
    alerts.push({
      id: "drawdown_breach",
      severity: "danger",
      category: "concentration",
      title: `${breachedScenarios.length} 个教学压力情景期末估算亏损击穿 -${input.maxDrawdownTolerancePct.toFixed(0)}% 容忍线`,
      detail: `触发情景：${breachedScenarios.map((s) => s.title).join("、")}。注意：单情景期末估算尚未计入真实路径中的盘中极端峰谷波动，真实波动可能更剧烈。`,
      actionHint: "适度降低风险资产权重、缩短债券久期或提高安全垫占比，直到组合承压匹配真实承受力。",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "all_clear",
      severity: "info",
      category: "safety_cushion",
      title: "安全垫、支出期限与四大教学情景估算损益均在纪律红线内",
      detail:
        "当前方案完成了“先安全垫、再支出锁仓、后分散投资”的基本闭环；请定期在收入、负债或大额支出计划变化时重新体检。",
      actionHint: "将下方生成的个人再平衡纪律条款保存备查，减少行情波动时的临场犹豫。",
    });
  }

  return alerts;
}

function computeFeeDrag10Y(
  input: Required<HouseholdAllocationInput>,
  investableCapital: number
): FeeDrag10YResult {
  const horizonYears = 10;
  const principal = Math.max(0, investableCapital);
  const grossRate = input.expectedAnnualGrossReturnPct / 100;
  const annualFeeRate = input.annualFeeBps / 10_000;
  const lowCostBenchmarkFeeRate = 0.001;
  const netRate = grossRate - annualFeeRate;
  const lowCostRate = grossRate - lowCostBenchmarkFeeRate;

  const yearlySeries: FeeDragYearPoint[] = [];
  for (let y = 1; y <= horizonYears; y++) {
    yearlySeries.push({
      year: y,
      grossValue: round2(principal * Math.pow(1 + grossRate, y)),
      netValue: round2(principal * Math.pow(1 + netRate, y)),
      lowCostBenchmarkValue: round2(principal * Math.pow(1 + lowCostRate, y)),
    });
  }

  const last = yearlySeries[yearlySeries.length - 1] ?? {
    grossValue: principal,
    netValue: principal,
    lowCostBenchmarkValue: principal,
  };

  const totalFeeDragAmount = round2(Math.max(0, last.grossValue - last.netValue));
  const excessDragVsIndexAmount = round2(
    Math.max(0, last.lowCostBenchmarkValue - last.netValue)
  );
  const grossGain = Math.max(0, last.grossValue - principal);
  const dragShareOfGrossGainPct =
    grossGain > 0 ? round2((totalFeeDragAmount / grossGain) * 100) : 0;

  return {
    horizonYears,
    principal,
    assumedGrossReturnPct: input.expectedAnnualGrossReturnPct,
    annualFeePct: round2(input.annualFeeBps / 100),
    lowCostBenchmarkFeePct: 0.1,
    grossEndingValue: last.grossValue,
    netEndingValue: last.netValue,
    lowCostEndingValue: last.lowCostBenchmarkValue,
    totalFeeDragAmount,
    excessDragVsIndexAmount,
    dragShareOfGrossGainPct,
    yearlySeries,
    teachingNote: `按教学假设毛年化 ${input.expectedAnnualGrossReturnPct.toFixed(1)}% 测算（非未来承诺），${(input.annualFeeBps / 100).toFixed(2)}% 年化费率在 10 年复利下合计拖累 ${formatCurrencyAmount(totalFeeDragAmount, input.baseCurrency)}，吃掉约 ${dragShareOfGrossGainPct.toFixed(1)}% 的毛复利收益。`,
  };
}

function buildDisciplineCharter(
  input: Required<HouseholdAllocationInput>,
  bs: BalanceSheetBreakdown
): DisciplineCharter {
  const ccy = input.baseCurrency;
  const w = bs.normalizedWeights;
  const periodLabel: Record<RebalancePeriod, string> = {
    quarterly: "每季度末",
    semiannual: "每半年（6 月与 12 月）",
    annual: "每年固定复盘日",
  };

  const rebalanceText =
    input.rebalanceRule.mode === "threshold"
      ? `采用「阈值再平衡」：任意大类资产实际权重偏离目标超过 ±${input.rebalanceRule.thresholdPct}% 时触发校准，卖高补低（优先用新增储蓄补齐低配项，减少摩擦成本）。`
      : input.rebalanceRule.mode === "periodic"
        ? `采用「定期再平衡」：${periodLabel[input.rebalanceRule.period]}核对一次账户权重，将偏离项调回目标比例，平时不因短期新闻频繁调仓。`
        : `采用「混合再平衡」：常规在${periodLabel[input.rebalanceRule.period]}执行核对；若行情剧烈波动导致单类资产偏离目标超过 ±${input.rebalanceRule.thresholdPct}%，则提前触发纪律校准。`;

  const nearTermBody =
    bs.nearTermOriginalAmount > 0
      ? bs.hasNearTermCurrencyConversion
        ? `未来 1~3 年内的刚性支出「${input.nearTermObligationLabel}」（原币 ${formatCurrencyAmount(bs.nearTermOriginalAmount, bs.nearTermOriginalCurrency)}，按汇率 ${bs.usdToCnyRate.toFixed(2)} 折合本位币 ${formatCurrencyAmount(bs.nearTermRequired, ccy)}）全额锁定在 ${bs.nearTermOriginalCurrency} 现金/短债/定存中，与股票及汇率波动彻底解耦。`
        : `未来 1~3 年内的刚性支出「${input.nearTermObligationLabel}」（${formatCurrencyAmount(bs.nearTermRequired, ccy)}，结算币种 ${bs.nearTermOriginalCurrency}）全额锁定在同币种现金/短债/定存，与股票波动彻底解耦。`
      : "若未来新增 1~3 年内买房、教育或还债计划，必须在计划确认当月立即从可投资金中划出对应额度锁仓，不得心存侥幸。";

  const clauses = [
    {
      id: "safety_first",
      heading: "第一条 · 安全垫红线",
      body: `家庭始终保留 ${input.emergencyMonthsTarget} 个月刚性支出作为紧急备用金（目标 ${formatCurrencyAmount(bs.emergencyFundRequired, ccy)}，存放于活期/货基/高流动存款）。安全垫未补足前，严禁新增权益或长久期风险敞口。`,
    },
    {
      id: "near_term_match",
      heading: "第二条 · 近端刚性支出期限与币种隔离",
      body: nearTermBody,
    },
    {
      id: "target_weights",
      heading: "第三条 · 可投资金目标配比与汇率边界",
      body: `扣除安全垫后的可投资金（当前 ${formatCurrencyAmount(bs.investableCapital, ccy)}）按目标权重运行：美股 ${w.usEquityPct.toFixed(0)}% / A港股 ${w.cnHkEquityPct.toFixed(0)}% / 短债 ${w.shortBondPct.toFixed(0)}% / 长债 ${w.longBondPct.toFixed(0)}% / 黄金 ${w.goldPct.toFixed(0)}% / 货基 ${w.cashPct.toFixed(0)}%；外币未对冲敞口上限控制在 ${input.fxExposurePct.toFixed(0)}% 以内。`,
    },
    {
      id: "rebalance_trigger",
      heading: "第四条 · 再平衡执行规则",
      body: rebalanceText,
    },
    {
      id: "cash_buffer_rule",
      heading: "第五条 · 允许空仓/提高现金比例的客观条件",
      body: input.rebalanceRule.allowCashBufferCondition,
    },
    {
      id: "cost_and_drawdown",
      heading: "第六条 · 费率与单情景承压纪律",
      body: `组合加权年化综合费率力争控制在 ${(input.annualFeeBps / 100).toFixed(2)}%（${input.annualFeeBps} bps）以下；家庭总金融资产单情景期末估算亏损警戒线为 -${input.maxDrawdownTolerancePct.toFixed(0)}%（教学情景口径，非历史路径峰谷最大回撤）。若压力测试击穿该警戒线，必须先调降仓位或久期，而非事后硬扛。`,
    },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const title = `个人家庭资产配置与再平衡纪律书（${ccy} 本位币）`;
  const plainText = [
    `# ${title}`,
    `生成日期：${today} · 参考汇率 USD/CNY=${bs.usdToCnyRate.toFixed(2)} · 来源：DailyDesk 家庭资产配置沙盘`,
    "",
    ...clauses.map((c) => `${c.heading}\n${c.body}`),
    "",
    "注：本纪律书为个人理性决策与风控清单模板，不构成任何持牌投资建议。",
  ].join("\n");

  return {
    title,
    generatedAtDate: today,
    clauses,
    plainText,
  };
}

export function runHouseholdAllocationEngine(
  rawInput: HouseholdAllocationInput
): HouseholdAllocationResult {
  const input = sanitizeAllocationInput(rawInput);
  const balanceSheet = computeBalanceSheet(input);
  const stressScenarios = buildStressScenarios(input, balanceSheet);
  const alerts = buildRiskAlerts(input, balanceSheet, stressScenarios);
  const feeDrag10Y = computeFeeDrag10Y(input, balanceSheet.investableCapital);
  const disciplineCharter = buildDisciplineCharter(input, balanceSheet);

  return {
    input,
    balanceSheet,
    stressScenarios,
    alerts,
    feeDrag10Y,
    disciplineCharter,
  };
}

// =========================================================================
// v3: Monthly Contribution & Deviation Rebalance Plan + Execution Ledger
// =========================================================================

export type AssetSleeveKey =
  | "usEquity"
  | "cnHkEquity"
  | "shortBond"
  | "longBond"
  | "gold"
  | "cash";

export interface AssetHoldings {
  usEquity: number;
  cnHkEquity: number;
  shortBond: number;
  longBond: number;
  gold: number;
  cash: number;
}

export interface RebalanceAssetRow {
  key: AssetSleeveKey;
  label: string;
  targetWeightPct: number;
  currentValue: number;
  currentWeightPct: number;
  /** Current deviation in percentage points (positive = overweight, negative = underweight) */
  currentDeviationPct: number;
  breachesThresholdBefore: boolean;
  /** Exact amount of monthlyContribution routed to this sleeve (fill underweight gaps first) */
  suggestedContributionAmount: number;
  valueAfterContribution: number;
  weightAfterContributionPct: number;
  deviationAfterContributionPct: number;
  breachesThresholdAfterContribution: boolean;
  /** Residual buy (+) / sell (-) trade required ONLY if new contribution cannot cure threshold breach */
  residualRebalanceTradeAmount: number;
}

export type RebalancePlanStatus =
  | "within_band"
  | "contribution_only_cured"
  | "needs_sell_rebalance";

export interface RebalancePlanResult {
  currentTotalHoldings: number;
  monthlyContribution: number;
  postContributionTotal: number;
  thresholdPct: number;
  status: RebalancePlanStatus;
  maxAbsDeviationBeforePct: number;
  maxAbsDeviationAfterContributionPct: number;
  totalAllocatedContribution: number;
  rows: RebalanceAssetRow[];
  summaryText: string;
}

export interface RebalanceExecutionLog {
  id: string;
  recordedAt: string;
  dateLabel: string;
  baseCurrency: BaseCurrency;
  decision: "executed" | "deferred";
  monthlyContribution: number;
  postContributionTotal: number;
  maxDeviationBeforePct: number;
  maxDeviationAfterPct: number;
  status: RebalancePlanStatus;
  actionSummary: string;
  reasonNote: string;
  nextCheckDate: string;
}

const SLEEVE_META: Array<{
  key: AssetSleeveKey;
  weightKey: keyof AssetWeights;
  label: string;
}> = [
  { key: "usEquity", weightKey: "usEquityPct", label: "美股 / 发达权益" },
  { key: "cnHkEquity", weightKey: "cnHkEquityPct", label: "A 股 / 港股权益" },
  { key: "shortBond", weightKey: "shortBondPct", label: "短债 / 存单 / 定存" },
  { key: "longBond", weightKey: "longBondPct", label: "长债（高久期利率债）" },
  { key: "gold", weightKey: "goldPct", label: "黄金" },
  { key: "cash", weightKey: "cashPct", label: "现金 / 货币基金" },
];

export function buildDefaultHoldingsFromInvestable(
  investableCapital: number,
  targetWeights: AssetWeights
): AssetHoldings {
  const { normalized } = normalizeWeights(targetWeights);
  const base = Math.max(0, investableCapital);
  // Seed slightly drifted holdings (+6% US equity drift if >0) or exact target if 0
  return {
    usEquity: round2((base * normalized.usEquityPct) / 100),
    cnHkEquity: round2((base * normalized.cnHkEquityPct) / 100),
    shortBond: round2((base * normalized.shortBondPct) / 100),
    longBond: round2((base * normalized.longBondPct) / 100),
    gold: round2((base * normalized.goldPct) / 100),
    cash: round2((base * normalized.cashPct) / 100),
  };
}

/**
 * Deterministic monthly contribution & threshold rebalance planner.
 * Priority 1: Route monthlyContribution to underweight sleeves first to minimize sell tax/slippage.
 * Priority 2: If leftover cash remains after filling all underweight gaps, deploy by target weights.
 * Guarantees: sum(suggestedContributionAmount) === round2(monthlyContribution) exactly.
 */
export function computeRebalancePlan(
  targetWeights: AssetWeights,
  actualHoldings: AssetHoldings,
  monthlyContribution: number,
  thresholdPct: number
): RebalancePlanResult {
  const { normalized } = normalizeWeights(targetWeights);
  const cleanContribution = round2(Math.max(0, Number(monthlyContribution) || 0));
  const cleanThreshold = clamp(Number(thresholdPct) || 5, 0.5, 30);

  const cleanHoldings: AssetHoldings = {
    usEquity: round2(Math.max(0, Number(actualHoldings.usEquity) || 0)),
    cnHkEquity: round2(Math.max(0, Number(actualHoldings.cnHkEquity) || 0)),
    shortBond: round2(Math.max(0, Number(actualHoldings.shortBond) || 0)),
    longBond: round2(Math.max(0, Number(actualHoldings.longBond) || 0)),
    gold: round2(Math.max(0, Number(actualHoldings.gold) || 0)),
    cash: round2(Math.max(0, Number(actualHoldings.cash) || 0)),
  };

  const currentTotalHoldings = round2(
    cleanHoldings.usEquity +
      cleanHoldings.cnHkEquity +
      cleanHoldings.shortBond +
      cleanHoldings.longBond +
      cleanHoldings.gold +
      cleanHoldings.cash
  );
  const postContributionTotal = round2(currentTotalHoldings + cleanContribution);

  // Target values after deploying monthly contribution
  const targetValues: Record<AssetSleeveKey, number> = {
    usEquity: (postContributionTotal * normalized.usEquityPct) / 100,
    cnHkEquity: (postContributionTotal * normalized.cnHkEquityPct) / 100,
    shortBond: (postContributionTotal * normalized.shortBondPct) / 100,
    longBond: (postContributionTotal * normalized.longBondPct) / 100,
    gold: (postContributionTotal * normalized.goldPct) / 100,
    cash: (postContributionTotal * normalized.cashPct) / 100,
  };

  // Positive underweight shortfall for each sleeve relative to post-contribution target
  const gaps: Record<AssetSleeveKey, number> = {
    usEquity: Math.max(0, targetValues.usEquity - cleanHoldings.usEquity),
    cnHkEquity: Math.max(0, targetValues.cnHkEquity - cleanHoldings.cnHkEquity),
    shortBond: Math.max(0, targetValues.shortBond - cleanHoldings.shortBond),
    longBond: Math.max(0, targetValues.longBond - cleanHoldings.longBond),
    gold: Math.max(0, targetValues.gold - cleanHoldings.gold),
    cash: Math.max(0, targetValues.cash - cleanHoldings.cash),
  };

  const totalGap =
    gaps.usEquity +
    gaps.cnHkEquity +
    gaps.shortBond +
    gaps.longBond +
    gaps.gold +
    gaps.cash;

  const rawAlloc: Record<AssetSleeveKey, number> = {
    usEquity: 0,
    cnHkEquity: 0,
    shortBond: 0,
    longBond: 0,
    gold: 0,
    cash: 0,
  };

  if (cleanContribution > 0) {
    if (totalGap >= cleanContribution && totalGap > 0) {
      // Deploy 100% of new cash strictly into underweight gaps proportionally
      for (const m of SLEEVE_META) {
        rawAlloc[m.key] = (cleanContribution * gaps[m.key]) / totalGap;
      }
    } else {
      // Fill every underweight gap completely, then allocate leftover cash by target weights
      const leftover = Math.max(0, cleanContribution - totalGap);
      for (const m of SLEEVE_META) {
        rawAlloc[m.key] =
          gaps[m.key] + (leftover * normalized[m.weightKey]) / 100;
      }
    }
  }

  // Round allocations to 2 decimals and reconcile any 0.01 rounding residual to guarantee exact sum
  const roundedAlloc: Record<AssetSleeveKey, number> = {
    usEquity: round2(rawAlloc.usEquity),
    cnHkEquity: round2(rawAlloc.cnHkEquity),
    shortBond: round2(rawAlloc.shortBond),
    longBond: round2(rawAlloc.longBond),
    gold: round2(rawAlloc.gold),
    cash: round2(rawAlloc.cash),
  };

  if (cleanContribution > 0) {
    const allocSum = round2(
      roundedAlloc.usEquity +
        roundedAlloc.cnHkEquity +
        roundedAlloc.shortBond +
        roundedAlloc.longBond +
        roundedAlloc.gold +
        roundedAlloc.cash
    );
    const residual = round2(cleanContribution - allocSum);
    if (residual !== 0) {
      // Apply penny residual to the sleeve with largest allocation (or highest target weight)
      let anchorKey: AssetSleeveKey = "cash";
      let bestScore = -1;
      for (const m of SLEEVE_META) {
        const score = roundedAlloc[m.key] > 0 ? roundedAlloc[m.key] : normalized[m.weightKey] / 1000;
        if (score > bestScore) {
          bestScore = score;
          anchorKey = m.key;
        }
      }
      roundedAlloc[anchorKey] = round2(Math.max(0, roundedAlloc[anchorKey] + residual));
    }
  }

  const totalAllocatedContribution = round2(
    roundedAlloc.usEquity +
      roundedAlloc.cnHkEquity +
      roundedAlloc.shortBond +
      roundedAlloc.longBond +
      roundedAlloc.gold +
      roundedAlloc.cash
  );

  const rows: RebalanceAssetRow[] = SLEEVE_META.map((m) => {
    const targetWeightPct = normalized[m.weightKey];
    const currentValue = cleanHoldings[m.key];
    const currentWeightPct =
      currentTotalHoldings > 0
        ? round2((currentValue / currentTotalHoldings) * 100)
        : 0;
    const currentDeviationPct =
      currentTotalHoldings > 0 ? round2(currentWeightPct - targetWeightPct) : 0;
    const breachesThresholdBefore =
      currentTotalHoldings > 0 && Math.abs(currentDeviationPct) >= cleanThreshold;

    const suggestedContributionAmount = roundedAlloc[m.key];
    const valueAfterContribution = round2(
      currentValue + suggestedContributionAmount
    );
    const weightAfterContributionPct =
      postContributionTotal > 0
        ? round2((valueAfterContribution / postContributionTotal) * 100)
        : targetWeightPct;
    const deviationAfterContributionPct =
      postContributionTotal > 0
        ? round2(weightAfterContributionPct - targetWeightPct)
        : 0;
    const breachesThresholdAfterContribution =
      postContributionTotal > 0 &&
      Math.abs(deviationAfterContributionPct) >= cleanThreshold;

    const residualRebalanceTradeAmount = round2(
      targetValues[m.key] - valueAfterContribution
    );

    return {
      key: m.key,
      label: m.label,
      targetWeightPct,
      currentValue,
      currentWeightPct,
      currentDeviationPct,
      breachesThresholdBefore,
      suggestedContributionAmount,
      valueAfterContribution,
      weightAfterContributionPct,
      deviationAfterContributionPct,
      breachesThresholdAfterContribution,
      residualRebalanceTradeAmount,
    };
  });

  const maxAbsDeviationBeforePct = round2(
    Math.max(0, ...rows.map((r) => Math.abs(r.currentDeviationPct)))
  );
  const maxAbsDeviationAfterContributionPct = round2(
    Math.max(0, ...rows.map((r) => Math.abs(r.deviationAfterContributionPct)))
  );

  const anyBreachBefore = rows.some((r) => r.breachesThresholdBefore);
  const anyBreachAfter = rows.some((r) => r.breachesThresholdAfterContribution);

  let status: RebalancePlanStatus = "within_band";
  let summaryText = "";

  if (anyBreachAfter) {
    status = "needs_sell_rebalance";
    const stillOver = rows
      .filter((r) => r.deviationAfterContributionPct >= cleanThreshold)
      .map((r) => `${r.label} (+${r.deviationAfterContributionPct.toFixed(1)}%)`)
      .join("、");
    summaryText = `即使将本月新增资金全部优先补齐低配缺口，仍有资产偏离超过 ±${cleanThreshold.toFixed(1)}% 阈值${stillOver ? `（如 ${stillOver}）` : ""}，建议按右侧「存量调仓」金额卖出超配项并补入低配项。`;
  } else if (anyBreachBefore) {
    status = "contribution_only_cured";
    summaryText = `原本存在超 ±${cleanThreshold.toFixed(1)}% 偏离，但仅靠将本月新增资金定向补入低配缺口，即可将最大偏离从 ${maxAbsDeviationBeforePct.toFixed(1)}% 收敛至 ${maxAbsDeviationAfterContributionPct.toFixed(1)}%——实现「零卖出、零印花税/资本利得税摩擦」再平衡！`;
  } else {
    status = "within_band";
    summaryText =
      cleanContribution > 0
        ? `当前所有大类偏离均在 ±${cleanThreshold.toFixed(1)}% 容忍带内，无需卖出存量持仓；按下方低配优先分配本月新增资金即可保持纪律。`
        : `当前所有大类偏离均在 ±${cleanThreshold.toFixed(1)}% 容忍带内，无需调仓。`;
  }

  return {
    currentTotalHoldings,
    monthlyContribution: cleanContribution,
    postContributionTotal,
    thresholdPct: cleanThreshold,
    status,
    maxAbsDeviationBeforePct,
    maxAbsDeviationAfterContributionPct,
    totalAllocatedContribution,
    rows,
    summaryText,
  };
}
