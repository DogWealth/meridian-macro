import type { BusinessModelCategory } from "./types";

export type ValuationModelKind =
  | "fcf_reverse_dcf"
  | "bank_pb_roe"
  | "unverifiable";

export type CashFlowBasis = "standard_fcf" | "owner_fcf_ex_sbc";
export type TerminalValueMode = "exit_multiple" | "perpetuity";

export interface ShareCountProvenance {
  tag: string;
  end: string;
  filed: string;
  form: string;
}

export interface ValuationDirectFacts {
  latestPeriodEnd: string;
  latestFilingForm: string;
  latestFiledDate: string;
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
  shortTermInvestments: number | null;
  shortTermDebt: number | null;
  longTermDebt: number | null;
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
  peTtm: number | null;
  pbRatio: number | null;
  roeTtmPct: number | null;
  evToFcf: number | null;
  evToOwnerFcf: number | null;
  fcfYieldPct: number | null;
  ownerFcfYieldPct: number | null;
  sbcPctOfFcf: number | null;
}

export interface ReverseDcfAssumptions {
  cashFlowBasis: CashFlowBasis;
  discountRatePct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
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
  impliedEnterpriseValue: number | null;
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
  interpretation: string;
}

export interface ValuationEvaluation {
  modelKind: ValuationModelKind;
  verifiable: boolean;
  unverifiableReason: string | null;
  bankGateNote: string | null;
  derived: ValuationDerivedMetrics;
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
  AMZN: ["us_tech", "high_duration_rates", "usd_assets", "ai_capex_cycle", "consumer_cycle"],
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
  const companyFactors = COMPANY_RISK_MAP[ticker.toUpperCase()] ?? ["usd_assets"];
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

/**
 * Pure deterministic DCF Enterprise Value & Equity Value calculator.
 * Projects explicit FCF for N years (default 5) and applies either an Exit EV/FCF Multiple
 * or Gordon Growth Perpetuity at Year N.
 */
export function computeDcfValuation(params: {
  baseFcf: number;
  cagrPct: number;
  discountRatePct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
  netDebt: number;
  dilutedShares: number;
  currentPrice: number | null;
  years?: number;
}): DcfValuationPoint {
  const {
    baseFcf,
    cagrPct,
    discountRatePct,
    terminalMode,
    exitMultiple,
    perpetualGrowthPct,
    netDebt,
    dilutedShares,
    currentPrice,
    years = 5,
  } = params;

  if (!Number.isFinite(baseFcf) || baseFcf <= 0 || dilutedShares <= 0) {
    return {
      impliedEnterpriseValue: null,
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  const r = discountRatePct / 100;
  const g = cagrPct / 100;
  const gInf = perpetualGrowthPct / 100;

  if (r <= 0) {
    return {
      impliedEnterpriseValue: null,
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  if (terminalMode === "perpetuity" && r <= gInf + 0.005) {
    return {
      impliedEnterpriseValue: null,
      impliedEquityValue: null,
      impliedSharePrice: null,
      marginOfSafetyPct: null,
    };
  }

  let pvExplicit = 0;
  let fcfT = baseFcf;
  for (let t = 1; t <= years; t++) {
    fcfT = fcfT * (1 + g);
    pvExplicit += fcfT / Math.pow(1 + r, t);
  }

  const terminalValue =
    terminalMode === "exit_multiple"
      ? fcfT * exitMultiple
      : (fcfT * (1 + gInf)) / (r - gInf);

  const pvTerminal = terminalValue / Math.pow(1 + r, years);
  const impliedEnterpriseValue = pvExplicit + pvTerminal;
  const impliedEquityValue = impliedEnterpriseValue - netDebt;
  const impliedSharePrice =
    impliedEquityValue > 0 ? impliedEquityValue / dilutedShares : 0;

  const marginOfSafetyPct =
    currentPrice && currentPrice > 0
      ? round1(((impliedSharePrice - currentPrice) / currentPrice) * 100)
      : null;

  return {
    impliedEnterpriseValue,
    impliedEquityValue,
    impliedSharePrice: round2(impliedSharePrice),
    marginOfSafetyPct,
  };
}

/**
 * Pure deterministic bisection solver for Reverse DCF.
 * Given target EV and base TTM FCF, solves for the implied 5-year FCF CAGR (%)
 * that makes DCF EV equal target EV.
 */
export function solveImpliedFiveYearCagr(params: {
  targetEv: number;
  baseFcf: number;
  discountRatePct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
  years?: number;
}): ReverseDcfSolveResult {
  const {
    targetEv,
    baseFcf,
    discountRatePct,
    terminalMode,
    exitMultiple,
    perpetualGrowthPct,
    years = 5,
  } = params;

  if (!Number.isFinite(targetEv) || targetEv <= 0) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "目标企业价值（EV）无效，无法执行反向 DCF 求解。",
    };
  }
  if (!Number.isFinite(baseFcf) || baseFcf <= 0) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "所选口径的过去 12 个月自由现金流 ≤ 0，无法用正现金流复利模型反推增速（请切换标准 FCF 或先核查资本开支/亏损原因）。",
    };
  }
  if (
    terminalMode === "perpetuity" &&
    discountRatePct <= perpetualGrowthPct + 0.5
  ) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_discount",
      note: "永续增长模式下，要求回报率（折现率）必须至少高于永续增长率 0.5 个百分点。",
    };
  }

  const evalEv = (cagrPct: number): number => {
    const res = computeDcfValuation({
      baseFcf,
      cagrPct,
      discountRatePct,
      terminalMode,
      exitMultiple,
      perpetualGrowthPct,
      netDebt: 0,
      dilutedShares: 1,
      currentPrice: null,
      years,
    });
    return res.impliedEnterpriseValue ?? NaN;
  };

  const minCagr = -40;
  const maxCagr = 120;
  const evAtMin = evalEv(minCagr);
  const evAtMax = evalEv(maxCagr);

  if (!Number.isFinite(evAtMin) || !Number.isFinite(evAtMax)) {
    return {
      solved: false,
      impliedCagrPct: null,
      boundHit: "invalid_base",
      note: "参数超出可求解域，请调整折现率或终值参数。",
    };
  }

  if (targetEv < evAtMin) {
    return {
      solved: false,
      impliedCagrPct: minCagr,
      boundHit: "below_min",
      note: "当前估值极低，甚至隐含未来 5 年现金流年化下滑超过 -40%（低于求解下限）。",
    };
  }

  if (targetEv > evAtMax) {
    return {
      solved: false,
      impliedCagrPct: maxCagr,
      boundHit: "above_max",
      note: "当前价格隐含的 5 年自由现金流年化复合增速已超过 +120%（通常意味着当期 CapEx 激增压低了基期 FCF，或市场计入了极高远期预期）。",
    };
  }

  let lo = minCagr;
  let hi = maxCagr;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const evMid = evalEv(mid);
    if (evMid < targetEv) {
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
    note: `在要求回报率 ${discountRatePct.toFixed(1)}% 与${
      terminalMode === "exit_multiple"
        ? `第 5 年 ${exitMultiple.toFixed(0)}× 退出倍数`
        : `${perpetualGrowthPct.toFixed(1)}% 永续增长率`
    }假设下，当前价格隐含未来 5 年该口径现金流需维持年化 ${implied >= 0 ? "+" : ""}${implied.toFixed(1)}% 复合增速。`,
  };
}

/**
 * Bank Valuation Gate: P/B vs Sustainable ROE identity.
 * Gordon Growth for financials: P/B = (ROE - g) / (ke - g)
 * => Implied ROE = g + (P/B) * (ke - g)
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
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含市场要求该行长期维持约 ${impliedRoe.toFixed(1)}% 的 ROE，高于其过去 12 个月实际 ROE（${actualRoePct?.toFixed(1)}%）约 +${roeGapPct.toFixed(1)} 个百分点，说明当前价格计入了较高的盈利韧性或资本回报溢价。`
        : roeGapPct < -1
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期 ROE 要求约 ${impliedRoe.toFixed(1)}%，低于其过去 12 个月实际 ROE（${actualRoePct?.toFixed(1)}%），说明市场正在对未来净息差回落或信贷周期拨备上升计入折价。`
        : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期 ROE 要求（${impliedRoe.toFixed(1)}%）与过去 12 个月实际 ROE（${actualRoePct?.toFixed(1)}%）基本匹配，定价接近中性均衡区间。`
      : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）在股权成本 ${costOfEquityPct.toFixed(1)}% 与永续增速 ${perpetualGrowthPct.toFixed(1)}% 下，隐含长期可持续 ROE 约为 ${impliedRoe.toFixed(1)}%。`;

  return {
    actualPb,
    actualRoePct,
    impliedSustainableRoePct: impliedRoe,
    roeGapPct,
    costOfEquityPct,
    perpetualGrowthPct,
    interpretation,
  };
}

export function buildSensitivityMatrix(params: {
  baseFcf: number;
  netDebt: number;
  dilutedShares: number;
  currentPrice: number | null;
  discountRatePct: number;
  assumedCagrPct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
}): SensitivityMatrix {
  const rowDiscountRates = [
    round1(Math.max(5, params.discountRatePct - 1.5)),
    round1(params.discountRatePct),
    round1(params.discountRatePct + 1.5),
  ];
  const colCagrRates = [
    round1(params.assumedCagrPct - 5),
    round1(params.assumedCagrPct),
    round1(params.assumedCagrPct + 5),
  ];

  const cells: SensitivityMatrixCell[][] = rowDiscountRates.map((r) =>
    colCagrRates.map((g) => {
      const pt = computeDcfValuation({
        baseFcf: params.baseFcf,
        cagrPct: g,
        discountRatePct: r,
        terminalMode: params.terminalMode,
        exitMultiple: params.exitMultiple,
        perpetualGrowthPct: params.perpetualGrowthPct,
        netDebt: params.netDebt,
        dilutedShares: params.dilutedShares,
        currentPrice: params.currentPrice,
        years: 5,
      });
      return {
        discountRatePct: r,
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

  const totalCash =
    f.cashAndEquivalents !== null
      ? f.cashAndEquivalents + (f.shortTermInvestments ?? 0)
      : null;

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

  const enterpriseValue =
    marketCap !== null && netDebt !== null ? marketCap + netDebt : marketCap;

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

  const evToFcf =
    enterpriseValue !== null && ttmStandardFcf !== null && ttmStandardFcf > 0
      ? round1(enterpriseValue / ttmStandardFcf)
      : null;

  const evToOwnerFcf =
    enterpriseValue !== null &&
    ttmOwnerFcfExSbc !== null &&
    ttmOwnerFcfExSbc > 0
      ? round1(enterpriseValue / ttmOwnerFcfExSbc)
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
    peTtm,
    pbRatio,
    roeTtmPct,
    evToFcf,
    evToOwnerFcf,
    fcfYieldPct,
    ownerFcfYieldPct,
    sbcPctOfFcf,
  };
}

/**
 * Master Gatekeeper + Deterministic Reverse Valuation Evaluator.
 */
export function evaluateValuation(
  inputs: ValuationRawInputs,
  assumptions: ReverseDcfAssumptions
): ValuationEvaluation {
  const derived = computeDerivedMetrics(inputs);
  const f = inputs.directFacts;
  const isBank = inputs.businessModel === "银行与金融";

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
        "未在 SEC 官方 XBRL 中核验到最新稀释股本，无法可靠换算总市值与企业价值（EV）。",
      bankGateNote: null,
      derived,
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
        ? "银行股严禁套用工业企业自由现金流（FCF）反向 DCF，输入演练价后将自动切换为市净率（P/B）与 ROE 隐含关系模型。"
        : null,
      derived,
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
    const verifiable = bankPbRoe.actualPb !== null && bankPbRoe.impliedSustainableRoePct !== null;
    return {
      modelKind: "bank_pb_roe",
      verifiable,
      unverifiableReason: verifiable
        ? null
        : "缺少可核验的股东权益数据或要求回报率设置过低，暂无法完成银行 P/B × ROE 隐含反推。",
      bankGateNote:
        "银行的存款与贷款本身就是“经营库存与原材料”，经营现金流会随客户存取款与放贷规模剧烈摆动，因此**严禁对银行股套用工业企业的自由现金流（FCF）反向 DCF**。本实验室对金融股自动切换为「市净率 P/B = (ROE − g) / (Ke − g)」反向推导：直接看当前市净率隐含了多高的长期可持续 ROE。",
      derived,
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

  // Gate 5: Require 4 quarters for valid TTM FCF
  if (f.ttmQuarterCount < 4 || derived.enterpriseValue === null) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason: `当前仅拉取到 ${f.ttmQuarterCount} 个完整单季流量数据（需满 4 季构成 TTM 年化口径），拒绝用残缺季度强算反向 DCF。`,
      bankGateNote: null,
      derived,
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

  const targetEv = derived.enterpriseValue;
  const reverseStandardFcf =
    derived.ttmStandardFcf !== null
      ? solveImpliedFiveYearCagr({
          targetEv,
          baseFcf: derived.ttmStandardFcf,
          discountRatePct: assumptions.discountRatePct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  const reverseOwnerFcfExSbc =
    derived.ttmOwnerFcfExSbc !== null
      ? solveImpliedFiveYearCagr({
          targetEv,
          baseFcf: derived.ttmOwnerFcfExSbc,
          discountRatePct: assumptions.discountRatePct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  const sbcCagrJumpPct =
    reverseStandardFcf?.solved &&
    reverseOwnerFcfExSbc?.solved &&
    reverseStandardFcf.impliedCagrPct !== null &&
    reverseOwnerFcfExSbc.impliedCagrPct !== null
      ? round1(
          reverseOwnerFcfExSbc.impliedCagrPct -
            reverseStandardFcf.impliedCagrPct
        )
      : null;

  const activeBaseFcf =
    assumptions.cashFlowBasis === "owner_fcf_ex_sbc" &&
    derived.ttmOwnerFcfExSbc !== null
      ? derived.ttmOwnerFcfExSbc
      : derived.ttmStandardFcf;

  const activeReverse =
    assumptions.cashFlowBasis === "owner_fcf_ex_sbc" &&
    reverseOwnerFcfExSbc !== null
      ? reverseOwnerFcfExSbc
      : reverseStandardFcf;

  const singleVarPoint =
    activeBaseFcf !== null && activeBaseFcf > 0
      ? computeDcfValuation({
          baseFcf: activeBaseFcf,
          cagrPct: assumptions.assumedCagrPct,
          discountRatePct: assumptions.discountRatePct,
          terminalMode: assumptions.terminalMode,
          exitMultiple: assumptions.exitMultiple,
          perpetualGrowthPct: assumptions.perpetualGrowthPct,
          netDebt: derived.netDebt ?? 0,
          dilutedShares: f.dilutedShares,
          currentPrice: inputs.quote.price,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  const sensitivityMatrix =
    activeBaseFcf !== null && activeBaseFcf > 0
      ? buildSensitivityMatrix({
          baseFcf: activeBaseFcf,
          netDebt: derived.netDebt ?? 0,
          dilutedShares: f.dilutedShares,
          currentPrice: inputs.quote.price,
          discountRatePct: assumptions.discountRatePct,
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
