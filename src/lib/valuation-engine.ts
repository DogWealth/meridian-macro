import type { BusinessModelCategory } from "./types";

export type ValuationModelKind =
  | "fcf_reverse_dcf"
  | "bank_pb_roe"
  | "unverifiable";

export type CashFlowBasis = "standard_fcf" | "owner_fcf_ex_sbc";
export type TerminalValueMode = "exit_multiple" | "perpetuity";
export type FlowPeriodKind = "ttm_4q" | "annual_10k_fy" | "invalid";

export interface ShareCountProvenance {
  tag: string;
  end: string;
  filed: string;
  form: string;
}

export interface ConsecutiveTtmCheckResult {
  valid: boolean;
  gapsDays: number[];
  estimatedCoverageDays: number | null;
  reason: string | null;
}

export interface ResolvedCashResult {
  totalCash: number | null;
  cashTag: string | null;
  shortTermInvestmentsUsed: number | null;
  shortTermInvestmentsTag: string | null;
  shortTermInvestmentsIncluded: boolean;
  cashBasisNote: string;
}

export interface ValuationDirectFacts {
  latestPeriodEnd: string;
  latestFilingForm: string;
  latestFiledDate: string;
  flowPeriodKind: FlowPeriodKind;
  flowPeriodLabel: string;
  flowPeriodValid: boolean;
  flowFallbackNote: string | null;
  ttmQuarterCount: number;
  ttmRevenue: number | null;
  ttmNetIncome: number | null;
  ttmOperatingCashFlow: number | null;
  ttmCapex: number | null;
  ttmSbc: number | null;
  dilutedShares: number | null;
  dilutedSharesSource: ShareCountProvenance | null;
  balanceSheetAsOf: string;
  cashAndEquivalents: number | null;
  cashTag: string | null;
  shortTermInvestments: number | null;
  shortTermInvestmentsTag: string | null;
  cashBasisNote: string;
  shortTermDebt: number | null;
  longTermDebt: number | null;
  debtTag: string | null;
  stockholdersEquity: number | null;
  historicalRevenueYoYPct: number | null;
  historicalFcfYoYPct: number | null;
}

export interface ValuationQuoteSnapshot {
  price: number | null;
  priceDate: string | null;
  priceCurrency: string | null;
  priceSource:
    | "yahoo-live"
    | "yahoo-cache"
    | "manual-override"
    | "unavailable";
  quoteNote?: string;
}

export interface ValuationRawInputs {
  ticker: string;
  cik: string;
  companyName: string;
  englishName: string;
  businessModel: BusinessModelCategory;
  currency: "USD" | "CNY" | "HKD";
  secUrl: string;
  quote: ValuationQuoteSnapshot;
  directFacts: ValuationDirectFacts;
  fetchedAt: string;
}

export interface ValuationDerivedMetrics {
  ttmStandardFcf: number | null;
  ttmOwnerFcfExSbc: number | null;
  totalCash: number | null;
  totalDebt: number | null;
  netDebt: number | null;
  marketCap: number | null;
  enterpriseValue: number | null;
  evAvailable: boolean;
  evUnavailableReason: string | null;
  peTtm: number | null;
  pbRatio: number | null;
  roeTtmPct: number | null;
  priceToFcf: number | null;
  priceToOwnerFcf: number | null;
  fcfYieldPct: number | null;
  ownerFcfYieldPct: number | null;
  sbcPctOfFcf: number | null;
}

export interface ReverseDcfAssumptions {
  cashFlowBasis: CashFlowBasis;
  discountRatePct: number; // Required Return on Equity (r_e)
  terminalMode: TerminalValueMode;
  exitMultiple: number; // Year 5 Equity Exit P/FCF Multiple
  perpetualGrowthPct: number;
  assumedCagrPct: number;
  projectionYears?: number;
}

export interface ReverseDcfSolveResult {
  solved: boolean;
  impliedCagrPct: number | null;
  boundHit:
    | "below_min"
    | "above_max"
    | "invalid_base"
    | "invalid_discount"
    | null;
  note: string;
}

export interface DcfValuationPoint {
  impliedEquityValue: number | null;
  impliedSharePrice: number | null;
  marginOfSafetyPct: number | null;
}

export interface SensitivityMatrixCell {
  discountRatePct: number;
  cagrPct: number;
  impliedSharePrice: number | null;
  marginOfSafetyPct: number | null;
}

export interface SensitivityMatrix {
  rowDiscountRates: number[];
  colCagrRates: number[];
  cells: SensitivityMatrixCell[][];
}

export interface BankPbRoeResult {
  actualPb: number | null;
  actualRoePct: number | null;
  impliedSustainableRoePct: number | null;
  roeGapPct: number | null;
  costOfEquityPct: number;
  perpetualGrowthPct: number;
  roeBasisNote: string;
  interpretation: string;
}

export interface ValuationEvaluation {
  modelKind: ValuationModelKind;
  verifiable: boolean;
  unverifiableReason: string | null;
  bankGateNote: string | null;
  derived: ValuationDerivedMetrics;
  sbcAdjustedAvailable: boolean;
  sbcUnavailableReason: string | null;
  sbcAdjusted: ReverseDcfSolveResult | null;
  activeBaseFcf: number | null;
  reverseStandardFcf: ReverseDcfSolveResult | null;
  reverseOwnerFcfExSbc: ReverseDcfSolveResult | null;
  sbcCagrJumpPct: number | null;
  activeReverse: ReverseDcfSolveResult | null;
  singleVarPoint: DcfValuationPoint | null;
  sensitivityMatrix: SensitivityMatrix | null;
  bankPbRoe: BankPbRoeResult | null;
}

export type RiskFactorId =
  | "us_tech"
  | "high_duration_rates"
  | "usd_assets"
  | "ai_capex_cycle"
  | "consumer_cycle"
  | "credit_rate_cycle";

export interface RiskFactorOption {
  id: RiskFactorId;
  label: string;
  desc: string;
}

export const PORTFOLIO_RISK_FACTORS: RiskFactorOption[] = [
  {
    id: "us_tech",
    label: "美股大科技 / 纳指核心权重",
    desc: "持仓已集中于标普/纳指头部科技股或 QQQ",
  },
  {
    id: "high_duration_rates",
    label: "高久期 / 美债利率敏感",
    desc: "现金流高度依赖远期增长，10Y 美债利率飙升时估值承压",
  },
  {
    id: "usd_assets",
    label: "美元资产敞口",
    desc: "主要资产已以美元计价，承受汇率波动同步影响",
  },
  {
    id: "ai_capex_cycle",
    label: "AI 算力与数据中心资本开支周期",
    desc: "盈利高度绑定云巨头 AI 基础设施投入节奏",
  },
  {
    id: "consumer_cycle",
    label: "居民消费与零售景气",
    desc: "依赖终端消费支出与硬件换机/零售客流",
  },
  {
    id: "credit_rate_cycle",
    label: "银行利差与信用违约周期",
    desc: "对收益率曲线形态与实体信贷质量高度敏感",
  },
];

export const COMPANY_RISK_MAP: Record<string, RiskFactorId[]> = {
  NVDA: ["us_tech", "high_duration_rates", "usd_assets", "ai_capex_cycle"],
  MSFT: ["us_tech", "high_duration_rates", "usd_assets", "ai_capex_cycle"],
  AAPL: ["us_tech", "usd_assets", "consumer_cycle"],
  META: ["us_tech", "high_duration_rates", "usd_assets", "ai_capex_cycle"],
  AMZN: [
    "us_tech",
    "high_duration_rates",
    "usd_assets",
    "ai_capex_cycle",
    "consumer_cycle",
  ],
  GOOGL: ["us_tech", "usd_assets", "ai_capex_cycle"],
  TSLA: ["us_tech", "high_duration_rates", "usd_assets", "consumer_cycle"],
  COST: ["usd_assets", "consumer_cycle", "high_duration_rates"],
  CRM: ["us_tech", "high_duration_rates", "usd_assets"],
  AVGO: ["us_tech", "high_duration_rates", "usd_assets", "ai_capex_cycle"],
  JPM: ["usd_assets", "credit_rate_cycle"],
  LLY: ["high_duration_rates", "usd_assets"],
};

export interface PortfolioOverlapAssessment {
  companyFactors: RiskFactorId[];
  overlappingFactors: RiskFactorId[];
  level: "high" | "medium" | "low";
  label: string;
  guidance: string;
}

export function evaluatePortfolioOverlap(
  ticker: string,
  userSelectedFactors: RiskFactorId[]
): PortfolioOverlapAssessment {
  const companyFactors = COMPANY_RISK_MAP[ticker.toUpperCase()] ?? [
    "usd_assets",
  ];
  const userSet = new Set(userSelectedFactors);
  const overlappingFactors = companyFactors.filter((f) => userSet.has(f));

  if (userSelectedFactors.length === 0) {
    return {
      companyFactors,
      overlappingFactors: [],
      level: "low",
      label: "请先勾选现有持仓敞口",
      guidance:
        "勾选你目前账户里已经重仓的风险因子，系统会自动检验再买入该标的是“分散风险”还是“重复下注同一条宏观链条”。",
    };
  }

  const ratio = overlappingFactors.length / Math.max(1, companyFactors.length);
  if (overlappingFactors.length >= 3 || ratio >= 0.75) {
    return {
      companyFactors,
      overlappingFactors,
      level: "high",
      label: "高度风险叠加（警惕伪分散）",
      guidance:
        "你选中的标的与现有账户共享多数核心宏观/行业因子。即使再看好这家公司，也应把它计入同一风险预算上限，而非当成“独立新仓位”。",
    };
  }
  if (overlappingFactors.length >= 2) {
    return {
      companyFactors,
      overlappingFactors,
      level: "medium",
      label: "中度敞口重合",
      guidance:
        "存在多条共同风险因子（如美元资产或利率久期），若加仓建议同步审视总组合在极端加息/行业回撤下的最大回撤承受度。",
    };
  }
  return {
    companyFactors,
    overlappingFactors,
    level: "low",
    label: "相对分散互补",
    guidance:
      "该标的与你勾选的现有核心敞口重叠较少，但在单股层面仍需独立核验估值隐含预期与财务安全垫。",
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function daysBetweenDates(startIso: string, endIso: string): number {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return NaN;
  return Math.round((e - s) / 86400000);
}

/**
 * Strictly validates that 4 quarterly records are genuinely consecutive:
 * - Each adjacent quarter-end gap is between 70 and 115 days (catches skipped quarters & duplicates)
 * - Total 4-quarter covered span (3 gaps + 1st quarter ~91.25d) is between 330 and 395 days.
 */
export function validateConsecutiveFourQuarters(
  quarters: Array<{ periodEnd: string }>
): ConsecutiveTtmCheckResult {
  if (quarters.length !== 4) {
    return {
      valid: false,
      gapsDays: [],
      estimatedCoverageDays: null,
      reason: `仅找到 ${quarters.length} 个单季记录，不足 4 个连续季度构成 TTM。`,
    };
  }

  const sorted = [...quarters].sort((a, b) =>
    a.periodEnd.localeCompare(b.periodEnd)
  );
  const gapsDays: number[] = [];

  for (let i = 0; i < 3; i++) {
    const gap = daysBetweenDates(sorted[i].periodEnd, sorted[i + 1].periodEnd);
    if (!Number.isFinite(gap)) {
      return {
        valid: false,
        gapsDays,
        estimatedCoverageDays: null,
        reason: "单季截止日期格式无效，无法校验 TTM 连续性。",
      };
    }
    gapsDays.push(gap);
    if (gap < 70 || gap > 115) {
      return {
        valid: false,
        gapsDays,
        estimatedCoverageDays: null,
        reason: `相邻季报间隔异常（${sorted[i].periodEnd} → ${sorted[i + 1].periodEnd} 相隔 ${gap} 天，允许区间 70~115 天），疑似缺季或重报，拒绝硬拼 TTM。`,
      };
    }
  }

  const endToEndDays = daysBetweenDates(
    sorted[0].periodEnd,
    sorted[3].periodEnd
  );
  // 4 consecutive quarters span 3 inter-quarter gaps plus the duration of the 1st quarter (~91.25 days)
  const estimatedCoverageDays = Math.round(endToEndDays + 91.25);

  if (estimatedCoverageDays < 330 || estimatedCoverageDays > 395) {
    return {
      valid: false,
      gapsDays,
      estimatedCoverageDays,
      reason: `4 季覆盖总跨度约为 ${estimatedCoverageDays} 天（允许区间 330~395 天），无法构成有效 12 个月 TTM 口径。`,
    };
  }

  return {
    valid: true,
    gapsDays,
    estimatedCoverageDays,
    reason: null,
  };
}

/**
 * Resolves total cash strictly without double-counting short-term investments.
 * If CashCashEquivalentsAndShortTermInvestments is already selected, shortTermInvestments
 * MUST NEVER be added again.
 */
export function resolveVerifiedCash(params: {
  cashVal: number | null;
  cashTag: string | null;
  shortTermInvestmentsVal: number | null;
  shortTermInvestmentsTag: string | null;
}): ResolvedCashResult {
  const {
    cashVal,
    cashTag,
    shortTermInvestmentsVal,
    shortTermInvestmentsTag,
  } = params;

  if (cashVal === null || !Number.isFinite(cashVal)) {
    return {
      totalCash: null,
      cashTag: null,
      shortTermInvestmentsUsed: null,
      shortTermInvestmentsTag: null,
      shortTermInvestmentsIncluded: false,
      cashBasisNote: "未在 SEC XBRL 中核验到最新现金科目。",
    };
  }

  const isCombinedTag =
    cashTag === "CashCashEquivalentsAndShortTermInvestments";
  if (isCombinedTag) {
    return {
      totalCash: cashVal,
      cashTag,
      shortTermInvestmentsUsed: null,
      shortTermInvestmentsTag: null,
      shortTermInvestmentsIncluded: false,
      cashBasisNote:
        "采用合并科目 us-gaap:CashCashEquivalentsAndShortTermInvestments（已包含短期投资，绝不重复叠加短投）。",
    };
  }

  const isPureCashTag = cashTag === "CashAndCashEquivalentsAtCarryingValue";
  if (
    isPureCashTag &&
    shortTermInvestmentsVal !== null &&
    Number.isFinite(shortTermInvestmentsVal) &&
    shortTermInvestmentsVal > 0
  ) {
    return {
      totalCash: cashVal + shortTermInvestmentsVal,
      cashTag,
      shortTermInvestmentsUsed: shortTermInvestmentsVal,
      shortTermInvestmentsTag,
      shortTermInvestmentsIncluded: true,
      cashBasisNote: `采用纯现金科目 us-gaap:${cashTag} + 同日短期投资 us-gaap:${
        shortTermInvestmentsTag || "ShortTermInvestments"
      }。`,
    };
  }

  return {
    totalCash: cashVal,
    cashTag: cashTag || "CashAndCashEquivalentsAtCarryingValue",
    shortTermInvestmentsUsed: null,
    shortTermInvestmentsTag: null,
    shortTermInvestmentsIncluded: false,
    cashBasisNote: `仅采用纯现金科目 us-gaap:${
      cashTag || "CashAndCashEquivalentsAtCarryingValue"
    }（同报表日未检出可叠加短期投资标签）。`,
  };
}

/**
 * Pure deterministic Equity-Side (Levered FCF) DCF Calculator.
 * US-GAAP CFO - CapEx already deducts cash interest paid, so it belongs to equity holders
 * and MUST be discounted at Required Return on Equity (r_e) to produce Implied Equity Value
 * (directly comparable to Market Cap, with NO EV / Net Debt mismatch).
 */
export function computeEquityDcfValuation(params: {
  baseLeveredFcf: number;
  cagrPct: number;
  requiredEquityReturnPct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number; // Year 5 P/FCF exit multiple
  perpetualGrowthPct: number;
  dilutedShares: number;
  currentPrice: number | null;
  years?: number;
}): DcfValuationPoint {
  const {
    baseLeveredFcf,
    cagrPct,
    requiredEquityReturnPct,
    terminalMode,
    exitMultiple,
    perpetualGrowthPct,
    dilutedShares,
    currentPrice,
    years = 5,
  } = params;

  if (
    !Number.isFinite(baseLeveredFcf) ||
    baseLeveredFcf <= 0 ||
    dilutedShares <= 0
  ) {
    return {
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  const re = requiredEquityReturnPct / 100;
  const g = cagrPct / 100;
  const gInf = perpetualGrowthPct / 100;

  if (re <= 0) {
    return {
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  if (terminalMode === "perpetuity" && re <= gInf + 0.005) {
    return {
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  let pvExplicit = 0;
  let fcfT = baseLeveredFcf;
  for (let t = 1; t <= years; t++) {
    fcfT = fcfT * (1 + g);
    pvExplicit += fcfT / Math.pow(1 + re, t);
  }

  const terminalEquityValue =
    terminalMode === "exit_multiple"
      ? fcfT * exitMultiple
      : (fcfT * (1 + gInf)) / (re - gInf);

  const pvTerminal = terminalEquityValue / Math.pow(1 + re, years);
  const impliedEquityValue = pvExplicit + pvTerminal;
  const impliedSharePrice =
    impliedEquityValue > 0 ? impliedEquityValue / dilutedShares : 0;

  const marginOfSafetyPct =
    currentPrice && currentPrice > 0
      ? round1(((impliedSharePrice - currentPrice) / currentPrice) * 100)
      : null;

  return {
    impliedEquityValue,
    impliedSharePrice: round2(impliedSharePrice),
    marginOfSafetyPct,
  };
}

/**
 * Pure deterministic bisection solver for Equity-Side Reverse DCF.
 * Matches Levered FCF (CFO - CapEx, or FCF - SBC) directly against Market Cap
 * using Required Return on Equity (r_e).
 */
export function solveImpliedFiveYearCagr(params: {
  targetMarketCap: number;
  baseLeveredFcf: number;
  requiredEquityReturnPct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
  years?: number;
}): ReverseDcfSolveResult {
  const {
    targetMarketCap,
    baseLeveredFcf,
    requiredEquityReturnPct,
    terminalMode,
    exitMultiple,
    perpetualGrowthPct,
    years = 5,
  } = params;

  if (!Number.isFinite(targetMarketCap) || targetMarketCap <= 0) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "目标总市值（Market Cap）无效，无法执行股权侧反向 DCF 求解。",
    };
  }
  if (!Number.isFinite(baseLeveredFcf) || baseLeveredFcf <= 0) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "所选口径的股权自由现金流（Levered FCF）≤ 0，无法用正现金流复利模型反推增速（请先核查资本开支/亏损原因）。",
    };
  }
  if (
    terminalMode === "perpetuity" &&
    requiredEquityReturnPct <= perpetualGrowthPct + 0.5
  ) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_discount",
      note: "永续增长模式下，股权要求回报率（r_e）必须至少高于永续增长率 0.5 个百分点。",
    };
  }

  const evalEquity = (cagrPct: number): number => {
    const res = computeEquityDcfValuation({
      baseLeveredFcf,
      cagrPct,
      requiredEquityReturnPct,
      terminalMode,
      exitMultiple,
      perpetualGrowthPct,
      dilutedShares: 1,
      currentPrice: null,
      years,
    });
    return res.impliedEquityValue ?? NaN;
  };

  const minCagr = -40;
  const maxCagr = 120;
  const eqAtMin = evalEquity(minCagr);
  const eqAtMax = evalEquity(maxCagr);

  if (!Number.isFinite(eqAtMin) || !Number.isFinite(eqAtMax)) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "参数超出可求解域，请调整股权要求回报率或终值参数。",
    };
  }

  if (targetMarketCap < eqAtMin) {
    return {
      solved: false,
      impliedCagrPct: minCagr,
      boundHit: "below_min",
      note: "当前总市值隐含未来 5 年股权自由现金流年化下滑超过 -40%（低于求解下限）。",
    };
  }

  if (targetMarketCap > eqAtMax) {
    return {
      solved: false,
      impliedCagrPct: maxCagr,
      boundHit: "above_max",
      note: "当前总市值隐含的 5 年股权自由现金流年化增速已超过 +120%（通常意味着当期 CapEx 激增压低了基期 FCF，或市场计入了极高远期预期）。",
    };
  }

  let lo = minCagr;
  let hi = maxCagr;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const eqMid = evalEquity(mid);
    if (eqMid < targetMarketCap) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const implied = round1((lo + hi) / 2);
  return {
    solved: true,
    impliedCagrPct: implied,
    boundHit: null,
    note: `以股权自由现金流（Levered FCF）直接匹配当前总市值：在股权要求回报率 r_e = ${requiredEquityReturnPct.toFixed(
      1
    )}% 与${
      terminalMode === "exit_multiple"
        ? `第 5 年 ${exitMultiple.toFixed(0)}× 退出市现率（P/FCF）`
        : `${perpetualGrowthPct.toFixed(1)}% 永续增长率`
    }假设下，当前市值隐含未来 5 年该口径现金流需维持年化 ${
      implied >= 0 ? "+" : ""
    }${implied.toFixed(1)}% 复合增速。`,
  };
}

/**
 * Bank Valuation Gate: P/B vs Sustainable ROE identity.
 * Explicitly discloses that TTM Net Income / Ending Stockholders' Equity is a
 * teaching approximation, whereas formal bank valuation uses Net Income Available to Common
 * divided by Average Common Equity (excluding Preferred Stock).
 */
export function computeBankPbRoeImplied(params: {
  marketCap: number | null;
  stockholdersEquity: number | null;
  ttmNetIncome: number | null;
  costOfEquityPct: number;
  perpetualGrowthPct: number;
}): BankPbRoeResult {
  const {
    marketCap,
    stockholdersEquity,
    ttmNetIncome,
    costOfEquityPct,
    perpetualGrowthPct,
  } = params;

  const roeBasisNote =
    "口径说明：此处展示的为「期末股东权益近似 ROE（教学参考）」（近 12 个月净利润 ÷ 期末总股东权益）。正式银行估值应使用「归属普通股股东净利润 ÷ 期初期末平均普通股权益（排除优先股，即 ROAE / ROTCE）」。";

  const actualPb =
    marketCap && stockholdersEquity && stockholdersEquity > 0
      ? round2(marketCap / stockholdersEquity)
      : null;

  const actualRoePct =
    ttmNetIncome !== null && stockholdersEquity && stockholdersEquity > 0
      ? round1((ttmNetIncome / stockholdersEquity) * 100)
      : null;

  if (actualPb === null || costOfEquityPct <= perpetualGrowthPct + 0.5) {
    return {
      actualPb,
      actualRoePct,
      impliedSustainableRoePct: null,
      roeGapPct: null,
      costOfEquityPct,
      perpetualGrowthPct,
      roeBasisNote,
      interpretation:
        "缺少核验后的股东权益或股权要求回报率不高于永续增速，暂无法计算 P/B 隐含 ROE。",
    };
  }

  const impliedRoe = round1(
    perpetualGrowthPct + actualPb * (costOfEquityPct - perpetualGrowthPct)
  );
  const roeGapPct =
    actualRoePct !== null ? round1(impliedRoe - actualRoePct) : null;

  const interpretation =
    roeGapPct !== null
      ? roeGapPct > 1
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含市场要求该行长期维持约 ${impliedRoe.toFixed(1)}% 的可持续 ROE，高于期末近似 ROE（${actualRoePct?.toFixed(1)}%）约 +${roeGapPct.toFixed(1)} 个百分点，说明价格计入了较高的盈利韧性或资本回报溢价。`
        : roeGapPct < -1
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期可持续 ROE 要求约 ${impliedRoe.toFixed(1)}%，低于期末近似 ROE（${actualRoePct?.toFixed(1)}%），说明市场正在对未来净息差回落或信贷周期拨备上升计入折价。`
        : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期 ROE 要求（${impliedRoe.toFixed(1)}%）与期末近似 ROE（${actualRoePct?.toFixed(1)}%）基本匹配，定价接近中性均衡区间。`
      : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）在股权要求回报率 ${costOfEquityPct.toFixed(1)}% 与永续增速 ${perpetualGrowthPct.toFixed(1)}% 下，隐含长期可持续 ROE 约为 ${impliedRoe.toFixed(1)}%。`;

  return {
    actualPb,
    actualRoePct,
    impliedSustainableRoePct: impliedRoe,
    roeGapPct,
    costOfEquityPct,
    perpetualGrowthPct,
    roeBasisNote,
    interpretation,
  };
}

export function buildSensitivityMatrix(params: {
  baseLeveredFcf: number;
  dilutedShares: number;
  currentPrice: number | null;
  requiredEquityReturnPct: number;
  assumedCagrPct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
}): SensitivityMatrix {
  const rowDiscountRates = [
    round1(Math.max(5, params.requiredEquityReturnPct - 1.5)),
    round1(params.requiredEquityReturnPct),
    round1(params.requiredEquityReturnPct + 1.5),
  ];
  const colCagrRates = [
    round1(params.assumedCagrPct - 5),
    round1(params.assumedCagrPct),
    round1(params.assumedCagrPct + 5),
  ];

  const cells: SensitivityMatrixCell[][] = rowDiscountRates.map((re) =>
    colCagrRates.map((g) => {
      const pt = computeEquityDcfValuation({
        baseLeveredFcf: params.baseLeveredFcf,
        cagrPct: g,
        requiredEquityReturnPct: re,
        terminalMode: params.terminalMode,
        exitMultiple: params.exitMultiple,
        perpetualGrowthPct: params.perpetualGrowthPct,
        dilutedShares: params.dilutedShares,
        currentPrice: params.currentPrice,
        years: 5,
      });
      return {
        discountRatePct: re,
        cagrPct: g,
        impliedSharePrice: pt.impliedSharePrice,
        marginOfSafetyPct: pt.marginOfSafetyPct,
      };
    })
  );

  return { rowDiscountRates, colCagrRates, cells };
}

export function computeDerivedMetrics(
  inputs: ValuationRawInputs
): ValuationDerivedMetrics {
  const f = inputs.directFacts;
  const price = inputs.quote.price;

  const ttmStandardFcf =
    f.ttmOperatingCashFlow !== null && f.ttmCapex !== null
      ? f.ttmOperatingCashFlow - f.ttmCapex
      : null;

  const ttmOwnerFcfExSbc =
    ttmStandardFcf !== null && f.ttmSbc !== null
      ? ttmStandardFcf - f.ttmSbc
      : null;

  // Strictly avoid double-counting short-term investments if cashTag is already combined
  const cashResolved = resolveVerifiedCash({
    cashVal: f.cashAndEquivalents,
    cashTag: f.cashTag,
    shortTermInvestmentsVal: f.shortTermInvestments,
    shortTermInvestmentsTag: f.shortTermInvestmentsTag,
  });
  const totalCash = cashResolved.totalCash;

  const totalDebt =
    f.longTermDebt !== null || f.shortTermDebt !== null
      ? (f.longTermDebt ?? 0) + (f.shortTermDebt ?? 0)
      : null;

  const netDebt =
    totalDebt !== null && totalCash !== null ? totalDebt - totalCash : null;

  const marketCap =
    price !== null &&
    price > 0 &&
    f.dilutedShares !== null &&
    f.dilutedShares > 0
      ? price * f.dilutedShares
      : null;

  // Strict EV gate: ONLY compute EV when Market Cap, Total Cash, AND Total Debt are ALL verified!
  // NEVER silently fall back to Market Cap when netDebt is missing.
  const evAvailable = marketCap !== null && netDebt !== null;
  const enterpriseValue = evAvailable ? marketCap + netDebt : null;
  const evUnavailableReason = evAvailable
    ? null
    : marketCap === null
    ? "缺少有效市值，暂无法计算企业价值 EV。"
    : totalDebt === null
    ? "债务口径缺失，暂不估算 EV（绝不用市值静默冒充 EV）。"
    : "现金口径缺失，暂不估算 EV（绝不用市值静默冒充 EV）。";

  const peTtm =
    marketCap !== null && f.ttmNetIncome !== null && f.ttmNetIncome > 0
      ? round1(marketCap / f.ttmNetIncome)
      : null;

  const pbRatio =
    marketCap !== null &&
    f.stockholdersEquity !== null &&
    f.stockholdersEquity > 0
      ? round2(marketCap / f.stockholdersEquity)
      : null;

  const roeTtmPct =
    f.ttmNetIncome !== null &&
    f.stockholdersEquity !== null &&
    f.stockholdersEquity > 0
      ? round1((f.ttmNetIncome / f.stockholdersEquity) * 100)
      : null;

  const priceToFcf =
    marketCap !== null && ttmStandardFcf !== null && ttmStandardFcf > 0
      ? round1(marketCap / ttmStandardFcf)
      : null;

  const priceToOwnerFcf =
    marketCap !== null && ttmOwnerFcfExSbc !== null && ttmOwnerFcfExSbc > 0
      ? round1(marketCap / ttmOwnerFcfExSbc)
      : null;

  const fcfYieldPct =
    marketCap !== null && marketCap > 0 && ttmStandardFcf !== null
      ? round2((ttmStandardFcf / marketCap) * 100)
      : null;

  const ownerFcfYieldPct =
    marketCap !== null && marketCap > 0 && ttmOwnerFcfExSbc !== null
      ? round2((ttmOwnerFcfExSbc / marketCap) * 100)
      : null;

  const sbcPctOfFcf =
    f.ttmSbc !== null && ttmStandardFcf !== null && ttmStandardFcf > 0
      ? round1((f.ttmSbc / ttmStandardFcf) * 100)
      : null;

  return {
    ttmStandardFcf,
    ttmOwnerFcfExSbc,
    totalCash,
    totalDebt,
    netDebt,
    marketCap,
    enterpriseValue,
    evAvailable,
    evUnavailableReason,
    peTtm,
    pbRatio,
    roeTtmPct,
    priceToFcf,
    priceToOwnerFcf,
    fcfYieldPct,
    ownerFcfYieldPct,
    sbcPctOfFcf,
  };
}

/**
 * Master Gatekeeper + Deterministic Equity-Side Reverse Valuation Evaluator.
 */
export function evaluateValuation(
  inputs: ValuationRawInputs,
  assumptions: ReverseDcfAssumptions
): ValuationEvaluation {
  const derived = computeDerivedMetrics(inputs);
  const f = inputs.directFacts;
  const isBank = inputs.businessModel === "银行与金融";

  const sbcAdjustedAvailable =
    f.ttmSbc !== null && derived.ttmOwnerFcfExSbc !== null;
  const sbcUnavailableReason = sbcAdjustedAvailable
    ? null
    : "该标的未在 SEC XBRL 披露完整可核验的股权激励（SBC）口径，已禁用「扣 SBC 后」测算，绝不静默回退为标准 FCF。";

  // Gate 1: Currency match check
  if (
    inputs.quote.priceCurrency &&
    inputs.quote.priceCurrency !== inputs.currency
  ) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason: `报价币种（${inputs.quote.priceCurrency}）与 SEC 财报币种（${inputs.currency}）不一致，口径未核验前拒绝计算市值与估值。`,
      bankGateNote: null,
      derived,
      sbcAdjustedAvailable: false,
      sbcUnavailableReason,
      sbcAdjusted: null,
      activeBaseFcf: null,
      reverseStandardFcf: null,
      reverseOwnerFcfExSbc: null,
      sbcCagrJumpPct: null,
      activeReverse: null,
      singleVarPoint: null,
      sensitivityMatrix: null,
      bankPbRoe: null,
    };
  }

  // Gate 2: Diluted share count check
  if (!f.dilutedShares || f.dilutedShares <= 0) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason:
        "未在 SEC 官方 XBRL 中核验到最新稀释股本，无法可靠换算股权总市值。",
      bankGateNote: null,
      derived,
      sbcAdjustedAvailable: false,
      sbcUnavailableReason,
      sbcAdjusted: null,
      activeBaseFcf: null,
      reverseStandardFcf: null,
      reverseOwnerFcfExSbc: null,
      sbcCagrJumpPct: null,
      activeReverse: null,
      singleVarPoint: null,
      sensitivityMatrix: null,
      bankPbRoe: null,
    };
  }

  // Gate 3: Price availability check
  if (!inputs.quote.price || inputs.quote.price <= 0) {
    return {
      modelKind: isBank ? "bank_pb_roe" : "unverifiable",
      verifiable: false,
      unverifiableReason:
        "未能拉取到可核验的实时市场报价（Yahoo Finance 临时超时或不可用），你可以在下方输入“手动演练股价”继续课堂测算。",
      bankGateNote: isBank
        ? "银行股严禁套用工业企业自由现金流（FCF）反向 DCF，输入演练价后将自动切换为市净率（P/B）与期末近似 ROE 教学模型。"
        : null,
      derived,
      sbcAdjustedAvailable: false,
      sbcUnavailableReason,
      sbcAdjusted: null,
      activeBaseFcf: null,
      reverseStandardFcf: null,
      reverseOwnerFcfExSbc: null,
      sbcCagrJumpPct: null,
      activeReverse: null,
      singleVarPoint: null,
      sensitivityMatrix: null,
      bankPbRoe: null,
    };
  }

  // Gate 4: Bank / Financial institution strict gate -> P/B x ROE model ONLY
  if (isBank) {
    const bankPbRoe = computeBankPbRoeImplied({
      marketCap: derived.marketCap,
      stockholdersEquity: f.stockholdersEquity,
      ttmNetIncome: f.ttmNetIncome,
      costOfEquityPct: assumptions.discountRatePct,
      perpetualGrowthPct: assumptions.perpetualGrowthPct,
    });
    const verifiable =
      bankPbRoe.actualPb !== null &&
      bankPbRoe.impliedSustainableRoePct !== null &&
      f.flowPeriodValid;
    return {
      modelKind: "bank_pb_roe",
      verifiable,
      unverifiableReason: verifiable
        ? null
        : !f.flowPeriodValid
        ? f.flowFallbackNote || "缺少连续 4 季 TTM 或完整 10-K 年报利润口径。"
        : "缺少可核验的股东权益数据或要求回报率设置过低，暂无法完成银行 P/B × ROE 隐含反推。",
      bankGateNote:
        "银行的存款与贷款本身就是“经营库存与原材料”，经营现金流会随存取款与放贷规模剧烈摆动，因此严禁对银行股套用工业企业 FCF 反向 DCF。本实验室对银行股采用「市净率 P/B = (ROE − g) / (Ke − g)」反向推导（注：此处采用期末股东权益近似 ROE 作为教学参考；正式银行估值应采用归属普通股股东净利润 ÷ 期初期末平均普通股权益，剔除优先股）。",
      derived,
      sbcAdjustedAvailable: false,
      sbcUnavailableReason: "银行股采用 P/B × ROE 模型，不适用 FCF − SBC 口径。",
      sbcAdjusted: null,
      activeBaseFcf: null,
      reverseStandardFcf: null,
      reverseOwnerFcfExSbc: null,
      sbcCagrJumpPct: null,
      activeReverse: null,
      singleVarPoint: null,
      sensitivityMatrix: null,
      bankPbRoe,
    };
  }

  // Gate 5: Strict flow period validity (consecutive 4Q TTM or verified 10-K FY)
  if (!f.flowPeriodValid || derived.marketCap === null) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason:
        f.flowFallbackNote ||
        "最近 4 条单季数据不连续且未核验到最新完整 10-K 年报，拒绝拼凑 TTM 强算反向 DCF。",
      bankGateNote: null,
      derived,
      sbcAdjustedAvailable: false,
      sbcUnavailableReason,
      sbcAdjusted: null,
      activeBaseFcf: null,
      reverseStandardFcf: null,
      reverseOwnerFcfExSbc: null,
      sbcCagrJumpPct: null,
      activeReverse: null,
      singleVarPoint: null,
      sensitivityMatrix: null,
      bankPbRoe: null,
    };
  }

  // Equity-side Reverse DCF: match Levered FCF strictly against Market Cap with Required Return on Equity (r_e)
  const targetMarketCap = derived.marketCap;

  const reverseStandardFcf =
    derived.ttmStandardFcf !== null
      ? solveImpliedFiveYearCagr({
          targetMarketCap,
          baseLeveredFcf: derived.ttmStandardFcf,
          requiredEquityReturnPct: assumptions.discountRatePct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  // NEVER compute or fabricate sbcAdjusted when SBC is missing!
  const reverseOwnerFcfExSbc = sbcAdjustedAvailable
    ? solveImpliedFiveYearCagr({
        targetMarketCap,
        baseLeveredFcf: derived.ttmOwnerFcfExSbc!,
        requiredEquityReturnPct: assumptions.discountRatePct,
        terminalMode: assumptions.terminalMode,
        exitMultiple: assumptions.exitMultiple,
        perpetualGrowthPct: assumptions.perpetualGrowthPct,
        years: assumptions.projectionYears ?? 5,
      })
    : null;

  const sbcCagrJumpPct =
    sbcAdjustedAvailable &&
    reverseStandardFcf?.solved &&
    reverseOwnerFcfExSbc?.solved &&
    reverseStandardFcf.impliedCagrPct !== null &&
    reverseOwnerFcfExSbc.impliedCagrPct !== null
      ? round1(
          reverseOwnerFcfExSbc.impliedCagrPct -
            reverseStandardFcf.impliedCagrPct
        )
      : null;

  // NEVER silently fall back to standard_fcf when caller explicitly selected owner_fcf_ex_sbc but SBC is missing!
  const activeBaseFcf =
    assumptions.cashFlowBasis === "owner_fcf_ex_sbc"
      ? sbcAdjustedAvailable
        ? derived.ttmOwnerFcfExSbc
        : null
      : derived.ttmStandardFcf;

  const activeReverse =
    assumptions.cashFlowBasis === "owner_fcf_ex_sbc"
      ? sbcAdjustedAvailable
        ? reverseOwnerFcfExSbc
        : null
      : reverseStandardFcf;

  const singleVarPoint =
    activeBaseFcf !== null && activeBaseFcf > 0
      ? computeEquityDcfValuation({
          baseLeveredFcf: activeBaseFcf,
          cagrPct: assumptions.assumedCagrPct,
          requiredEquityReturnPct: assumptions.discountRatePct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
          dilutedShares: f.dilutedShares,
          currentPrice: inputs.quote.price,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  const sensitivityMatrix =
    activeBaseFcf !== null && activeBaseFcf > 0
      ? buildSensitivityMatrix({
          baseLeveredFcf: activeBaseFcf,
          dilutedShares: f.dilutedShares,
          currentPrice: inputs.quote.price,
          requiredEquityReturnPct: assumptions.discountRatePct,
          assumedCagrPct: assumptions.assumedCagrPct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
        })
      : null;

  return {
    modelKind: "fcf_reverse_dcf",
    verifiable: true,
    unverifiableReason: null,
    bankGateNote: null,
    derived,
    sbcAdjustedAvailable,
    sbcUnavailableReason,
    sbcAdjusted: reverseOwnerFcfExSbc,
    activeBaseFcf,
    reverseStandardFcf,
    reverseOwnerFcfExSbc,
    sbcCagrJumpPct,
    activeReverse,
    singleVarPoint,
    sensitivityMatrix,
    bankPbRoe: null,
  };
}
