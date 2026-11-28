import type { BusinessModelCategory } from "./types";
import type { SavedHouseholdProfile } from "./portfolio-context";

export type ValuationModelKind =
  | "fcf_reverse_dcf"
  | "bank_pb_roe"
  | "unverifiable";

export type CashFlowBasis = "standard_fcf" | "owner_fcf_ex_sbc";
export type TerminalValueMode = "exit_multiple" | "perpetuity";
export type FlowPeriodKind = "ttm_4q" | "annual_10k_fy" | "annual_report_fy" | "invalid";
export type CurrencyCode = "USD" | "CNY" | "HKD";

export interface ShareCountProvenance {
  tag: string;
  end: string;
  filed: string;
  form: string;
}

export interface FilingReferenceInfo {
  announcementTitle: string;
  reportPeriod: string;
  filingDate: string;
  disclosureExchange: string;
  searchUrl: string;
  documentUrl?: string;
  sections?: Array<{
    label: string;
    location: string;
    pdfPage: number;
    documentUrl?: string;
  }>;
}

export interface CurrencyConversionAudit {
  reportingCurrency: CurrencyCode;
  quoteCurrency: CurrencyCode;
  /** Reporting-currency units per unit of quote currency. */
  fxRate: number | null;
  fxPairLabel: string;
  fxSource:
    | "yahoo-live"
    | "yahoo-cache"
    | "manual-override"
    | "identity"
    | "unavailable";
  fxAsOfDate: string | null;
  filingReference?: FilingReferenceInfo;
  note: string;
}

export interface ShareStructureInfo {
  aShares: number;
  hShares: number;
  totalOrdinaryShares: number;
  companionTicker?: string;
  note: string;
}

export interface AhPriceComparison {
  aQuote: ValuationQuoteSnapshot;
  hQuote: ValuationQuoteSnapshot;
  hkdToCny: CurrencyConversionAudit;
  asOfDate: string | null;
  premiumPct: number | null;
}

export interface BankOrdinaryBasis {
  totalShareholdersEquity: number;
  beginningShareholdersEquity: number;
  preferenceEquity: number;
  beginningPerpetualEquity: number;
  endingPerpetualEquity: number;
  beginningOrdinaryEquity: number;
  endingOrdinaryEquity: number;
  averageOrdinaryEquity: number;
  netProfitToBankShareholders: number;
  preferenceDividends: number;
  perpetualInterest: number;
  netProfitToOrdinaryShareholders: number;
  officialReportedRoaePct?: number | null;
  bvpsOrdinaryEnding?: number | null;
  excludesPreferenceAndPerpetual: boolean;
  basisNote: string;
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
  annualCashFlowDetails?: {
    managementFcf: number;
    cashAssetPurchases: number;
    leasePrincipalPaid: number;
    interestPaid: number;
  };
  dilutedShares: number | null;
  dilutedSharesSource: ShareCountProvenance | null;
  ordinarySharesAtPeriodEnd?: {
    issuedShares: number;
    repurchasedPendingCancellation: number;
    heldForShareAwards: number;
    outstandingShares: number;
  };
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
  market?: "美股" | "港股" | "A股";
  businessModel: BusinessModelCategory;
  accountingStandard?: string;
  /** Reporting currency of financial statements (e.g. CNY for Tencent/CMB, USD for US SEC stocks) */
  currency: CurrencyCode;
  secUrl: string;
  filingReference?: FilingReferenceInfo;
  currencyConversion?: CurrencyConversionAudit;
  shareStructure?: ShareStructureInfo;
  ahPriceComparison?: AhPriceComparison;
  bankOrdinaryBasis?: BankOrdinaryBasis;
  quote: ValuationQuoteSnapshot;
  directFacts: ValuationDirectFacts;
  fetchedAt: string;
}

export interface ValuationDerivedMetrics {
  /** Quote price converted strictly into reporting currency */
  priceInReportingCurrency: number | null;
  ttmStandardFcf: number | null;
  ttmOwnerFcfExSbc: number | null;
  totalCash: number | null;
  totalDebt: number | null;
  netDebt: number | null;
  /** Market Cap strictly expressed in reportingCurrency */
  marketCap: number | null;
  /** Market Cap expressed in native quoteCurrency (helpful for HKD stocks) */
  marketCapInQuoteCurrency: number | null;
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
  /** Implied share price in native quoteCurrency for direct comparison with market quote */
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
  officialReportedRoaePct: number | null;
  usesExactOrdinaryEquity: boolean;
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

export interface SavedValuationSnapshot {
  id: string;
  savedAt: string;
  ticker: string;
  companyName: string;
  market: "美股" | "港股" | "A股";
  modelKind: ValuationModelKind;
  quotePrice: number | null;
  quoteCurrency: CurrencyCode;
  reportingCurrency: CurrencyCode;
  fxRate: number | null;
  reportPeriodLabel: string;
  cashFlowBasis: CashFlowBasis;
  terminalMode: TerminalValueMode;
  discountRatePct: number;
  exitMultiple: number;
  perpetualGrowthPct: number;
  assumedCagrPct: number;
  impliedFiveYearCagrPct: number | null;
  impliedBankRoePct: number | null;
  userPriceThesis: string;
  nextReviewDate: string;
  inputs?: ValuationRawInputs;
  evaluation?: ValuationEvaluation;
}

export type RiskFactorId =
  | "us_tech"
  | "high_duration_rates"
  | "usd_assets"
  | "hkd_assets"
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
    label: "美元 / 港币联汇外币敞口",
    desc: "主要资产已以美元或与美元挂钩的港币计价",
  },
  {
    id: "ai_capex_cycle",
    label: "AI 算力与数据中心资本开支周期",
    desc: "盈利高度绑定云巨头 AI 基础设施投入节奏",
  },
  {
    id: "consumer_cycle",
    label: "居民消费与互联网广告景气",
    desc: "依赖终端消费支出、游戏/广告或零售客流",
  },
  {
    id: "hkd_assets",
    label: "港币资产",
    desc: "持仓包含港币计价资产，结算汇率受港币联系汇率影响",
  },
  {
    id: "credit_rate_cycle",
    label: "银行利差与信用违约周期",
    desc: "对收益率曲线形态、净息差与实体信贷质量高度敏感",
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
  "0700.HK": ["hkd_assets", "consumer_cycle", "ai_capex_cycle"],
  "600036.SS": ["credit_rate_cycle", "consumer_cycle"],
  "3968.HK": ["hkd_assets", "credit_rate_cycle", "consumer_cycle"],
};

export interface PortfolioOverlapAssessment {
  companyFactors: RiskFactorId[];
  overlappingFactors: RiskFactorId[];
  level: "high" | "medium" | "low";
  label: string;
  guidance: string;
}

export interface HouseholdExposureDiagnosis {
  level: "high" | "medium" | "low";
  badge: string;
  headline: string;
  details: string[];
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
        "存在多条共同风险因子（如美元/联汇资产或利率久期），若加仓建议同步审视总组合在极端加息/行业回撤下的最大回撤承受度。",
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

export function evaluateHouseholdPortfolioExposure(params: {
  ticker: string;
  companyName: string;
  market: "美股" | "港股" | "A股";
  businessModel: BusinessModelCategory;
  profile: SavedHouseholdProfile;
}): HouseholdExposureDiagnosis {
  const { ticker, companyName, market, businessModel, profile } = params;
  const isUs = market === "美股";
  const marketWeight = isUs ? profile.usEquityPct : profile.cnHkEquityPct;
  const marketLabel = isUs ? "美股" : "A股和港股";
  const quoteCurrency = isUs ? "USD" : market === "港股" ? "HKD" : "CNY";
  const hasFxExposure = quoteCurrency !== profile.baseCurrency;
  const details = [
    `家庭沙盘中的${marketLabel}权益占 ${marketWeight}%。这只股票会计入这组资产的敞口。`,
  ];

  if (isUs && COMPANY_RISK_MAP[ticker]?.includes("high_duration_rates")) {
    details.push("如果美股持仓包含同类成长股或科技指数，加仓会叠加科技股对远期增长和利率变化的敏感度。");
  }
  if (market === "港股" && businessModel === "互联网平台") {
    details.push("腾讯会增加中国互联网业务与港股流动性的敞口。");
  }
  if (!isUs && businessModel === "银行与金融") {
    details.push("招行 A 股和 H 股对应同一家银行，净息差变化和贷款信用风险会传导到两类股份。");
  }
  if (hasFxExposure) {
    details.push(
      `本位币为 ${profile.baseCurrency}，沙盘外币敞口为 ${profile.fxExposurePct}%。以 ${quoteCurrency} 买入会增加这一结算币种相对本位币的汇率敞口。`
    );
  }
  if (quoteCurrency === "HKD") {
    details.push("港币结算受港币联系汇率影响，财报以人民币计量。");
  }

  const high = marketWeight >= 40 && hasFxExposure && profile.fxExposurePct >= 50;
  const medium = marketWeight >= 25 || (hasFxExposure && profile.fxExposurePct >= 30);
  return {
    level: high ? "high" : medium ? "medium" : "low",
    badge: high ? "市场与汇率敞口同时偏高" : medium ? "已有相关敞口" : "现有同类权重较低",
    headline: `增持 ${companyName}（${ticker}）对家庭配置的影响`,
    details,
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
      cashBasisNote: "未核验到最新现金科目。",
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

  const isPureCashTag = cashTag === "CashAndCashEquivalentsAtCarryingValue" ||
    cashTag === "IFRS:CashAndCashEquivalents";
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
      cashBasisNote: `采用纯现金科目 ${cashTag} + 同日短期投资 ${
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
    cashBasisNote: `仅采用纯现金科目 ${
      cashTag || "CashAndCashEquivalentsAtCarryingValue"
    }（同报表日未检出可叠加短期投资标签）。`,
  };
}

/**
 * Pure deterministic Equity-Side (Levered FCF) DCF Calculator.
 * Operates strictly in reportingCurrency; converts implied share price back to
 * quoteCurrency via `quoteToReportingFxRate` (1 quote = fxRate reporting) when needed.
 */
export function computeEquityDcfValuation(params: {
  baseLeveredFcf: number;
  cagrPct: number;
  requiredEquityReturnPct: number;
  terminalMode: TerminalValueMode;
  exitMultiple: number;
  perpetualGrowthPct: number;
  dilutedShares: number;
  currentPrice: number | null;
  quoteToReportingFxRate?: number;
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
    quoteToReportingFxRate = 1,
    years = 5,
  } = params;

  if (
    !Number.isFinite(baseLeveredFcf) ||
    baseLeveredFcf <= 0 ||
    dilutedShares <= 0 ||
    !Number.isFinite(quoteToReportingFxRate) ||
    quoteToReportingFxRate <= 0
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
  const impliedPriceReporting =
    impliedEquityValue > 0 ? impliedEquityValue / dilutedShares : 0;
  const impliedSharePrice = impliedPriceReporting / quoteToReportingFxRate;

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
 * Matches Levered FCF directly against Market Cap (both in reportingCurrency)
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
      quoteToReportingFxRate: 1,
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
 * Uses EXACT ordinary equity & average ordinary equity (excluding preference shares & perpetual bonds)
 * whenever `bankOrdinaryBasis` is provided (e.g. China Merchants Bank), and explicitly labels
 * ending-equity approximation otherwise (e.g. JPM SEC CompanyFacts).
 */
export function computeBankPbRoeImplied(params: {
  marketCap: number | null;
  stockholdersEquity: number | null;
  ttmNetIncome: number | null;
  bankOrdinaryBasis?: BankOrdinaryBasis;
  costOfEquityPct: number;
  perpetualGrowthPct: number;
}): BankPbRoeResult {
  const {
    marketCap,
    stockholdersEquity,
    ttmNetIncome,
    bankOrdinaryBasis,
    costOfEquityPct,
    perpetualGrowthPct,
  } = params;

  const ordinaryBasis = bankOrdinaryBasis?.excludesPreferenceAndPerpetual
    ? bankOrdinaryBasis
    : undefined;
  const usesExactOrdinaryEquity = Boolean(ordinaryBasis);
  const pbDenominator = ordinaryBasis?.endingOrdinaryEquity ?? stockholdersEquity;
  const pb = marketCap && pbDenominator && pbDenominator > 0
    ? marketCap / pbDenominator
    : null;
  const actualPb = pb !== null && !ordinaryBasis ? round2(pb) : pb;

  const actualRoePct = ordinaryBasis
    ? ordinaryBasis.averageOrdinaryEquity > 0
      ? (ordinaryBasis.netProfitToOrdinaryShareholders / ordinaryBasis.averageOrdinaryEquity) * 100
      : null
    : ttmNetIncome !== null && stockholdersEquity && stockholdersEquity > 0
    ? round1((ttmNetIncome / stockholdersEquity) * 100)
    : null;

  const roeBasisNote = ordinaryBasis?.basisNote ??
    "教学近似值采用净利润 ÷ 期末股东权益。普通股口径应使用归属于普通股股东的净利润和期内平均普通股权益。";

  if (actualPb === null || costOfEquityPct <= perpetualGrowthPct + 0.5) {
    return {
      actualPb,
      actualRoePct,
      officialReportedRoaePct:
        bankOrdinaryBasis?.officialReportedRoaePct ?? null,
      usesExactOrdinaryEquity,
      impliedSustainableRoePct: null,
      roeGapPct: null,
      costOfEquityPct,
      perpetualGrowthPct,
      roeBasisNote,
      interpretation:
        "缺少核验后的普通股权益或股权要求回报率不高于永续增速，暂无法计算 P/B 隐含 ROE。",
    };
  }

  const impliedRoeUnrounded =
    perpetualGrowthPct + actualPb * (costOfEquityPct - perpetualGrowthPct);
  const impliedRoe = ordinaryBasis ? impliedRoeUnrounded : round1(impliedRoeUnrounded);
  const roeGapPct =
    actualRoePct !== null ? round1(impliedRoe - actualRoePct) : null;

  const roeLabel = usesExactOrdinaryEquity
    ? "期初期末平均普通股 ROE"
    : "期末近似 ROE";

  const interpretation =
    roeGapPct !== null
      ? roeGapPct > 1
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含市场要求该行长期维持约 ${impliedRoe.toFixed(1)}% 的可持续 ROE，高于${roeLabel}（${actualRoePct?.toFixed(1)}%）约 +${roeGapPct.toFixed(1)} 个百分点，说明价格计入了较高的盈利韧性或资本回报溢价。`
        : roeGapPct < -1
        ? `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期可持续 ROE 要求约 ${impliedRoe.toFixed(1)}%，低于${roeLabel}（${actualRoePct?.toFixed(1)}%），说明市场正在对未来净息差承压或信贷周期拨备上升计入折价。`
        : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）隐含的长期 ROE 要求（${impliedRoe.toFixed(1)}%）与${roeLabel}（${actualRoePct?.toFixed(1)}%）基本匹配，定价接近中性均衡区间。`
      : `当前 ${actualPb.toFixed(2)}× 市净率（P/B）在股权要求回报率 ${costOfEquityPct.toFixed(1)}% 与永续增速 ${perpetualGrowthPct.toFixed(1)}% 下，隐含长期可持续 ROE 约为 ${impliedRoe.toFixed(1)}%。`;

  return {
    actualPb,
    actualRoePct,
    officialReportedRoaePct: bankOrdinaryBasis?.officialReportedRoaePct ?? null,
    usesExactOrdinaryEquity,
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
  quoteToReportingFxRate?: number;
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
        quoteToReportingFxRate: params.quoteToReportingFxRate ?? 1,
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

/**
 * Resolves the verified quoteCurrency -> reportingCurrency FX rate.
 * Returns null if quoteCurrency !== reportingCurrency and no valid FX rate exists.
 */
function resolveQuoteToReportingFx(inputs: ValuationRawInputs): {
  fxRate: number | null;
  mismatchBlocked: boolean;
  reason: string | null;
} {
  const conv = inputs.currencyConversion;
  const quoteCcy = inputs.quote.priceCurrency ?? conv?.quoteCurrency ?? inputs.currency;
  const currenciesMatch = !conv ||
    (conv.reportingCurrency === inputs.currency && conv.quoteCurrency === quoteCcy);
  if (currenciesMatch && quoteCcy === inputs.currency) {
    return { fxRate: 1, mismatchBlocked: false, reason: null };
  }

  if (
    conv &&
    currenciesMatch &&
    conv.fxSource !== "identity" &&
    conv.fxSource !== "unavailable" &&
    conv.fxRate !== null &&
    Number.isFinite(conv.fxRate) &&
    conv.fxRate > 0
  ) {
    return { fxRate: conv.fxRate, mismatchBlocked: false, reason: null };
  }

  return {
    fxRate: null,
    mismatchBlocked: true,
    reason: `请核对报价与财报币种，并补齐从 ${conv?.quoteCurrency ?? quoteCcy} 到 ${inputs.currency} 的汇率。可以在上方输入人工演练汇率。`,
  };
}

function valuationShareCount(inputs: ValuationRawInputs): number | null {
  return inputs.shareStructure?.totalOrdinaryShares ??
    inputs.directFacts.ordinarySharesAtPeriodEnd?.outstandingShares ??
    inputs.directFacts.dilutedShares;
}

export function computeDerivedMetrics(
  inputs: ValuationRawInputs
): ValuationDerivedMetrics {
  const f = inputs.directFacts;
  const price = inputs.quote.price;
  const validPrice = price !== null && Number.isFinite(price) && price > 0;
  const fx = resolveQuoteToReportingFx(inputs);

  const priceInReportingCurrency =
    validPrice && fx.fxRate !== null
      ? price * fx.fxRate
      : null;

  const annualCashFlow = f.annualCashFlowDetails;
  const ttmStandardFcf =
    f.ttmOperatingCashFlow === null
      ? null
      : annualCashFlow
      ? f.ttmOperatingCashFlow -
        annualCashFlow.cashAssetPurchases -
        annualCashFlow.leasePrincipalPaid -
        annualCashFlow.interestPaid
      : f.ttmCapex !== null
      ? f.ttmOperatingCashFlow - f.ttmCapex
      : null;

  const ttmOwnerFcfExSbc =
    ttmStandardFcf !== null && f.ttmSbc !== null
      ? ttmStandardFcf - f.ttmSbc
      : null;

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

  const shares = valuationShareCount(inputs);
  const validShares = shares !== null && Number.isFinite(shares) && shares > 0;

  const marketCap =
    priceInReportingCurrency !== null && validShares
      ? priceInReportingCurrency * shares
      : null;

  const marketCapInQuoteCurrency =
    validPrice && validShares
      ? price * shares
      : null;

  const evAvailable = marketCap !== null && netDebt !== null;
  const enterpriseValue = evAvailable ? marketCap + netDebt : null;
  const evUnavailableReason = evAvailable
    ? null
    : marketCap === null
    ? "缺少有效同币种市值，暂无法计算企业价值 EV。"
    : totalDebt === null
    ? "债务口径缺失，暂不估算 EV（绝不用市值静默冒充 EV）。"
    : "现金口径缺失，暂不估算 EV（绝不用市值静默冒充 EV）。";

  const peTtm =
    marketCap !== null && f.ttmNetIncome !== null && f.ttmNetIncome > 0
      ? round1(marketCap / f.ttmNetIncome)
      : null;

  const equityForPb =
    inputs.bankOrdinaryBasis?.endingOrdinaryEquity ?? f.stockholdersEquity;

  const pbRatio =
    marketCap !== null && equityForPb !== null && equityForPb > 0
      ? round2(marketCap / equityForPb)
      : null;

  const roeTtmPct =
    inputs.bankOrdinaryBasis && inputs.bankOrdinaryBasis.averageOrdinaryEquity > 0
      ? (inputs.bankOrdinaryBasis.netProfitToOrdinaryShareholders /
          inputs.bankOrdinaryBasis.averageOrdinaryEquity) * 100
      : f.ttmNetIncome !== null &&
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
    priceInReportingCurrency,
    ttmStandardFcf,
    ttmOwnerFcfExSbc,
    totalCash,
    totalDebt,
    netDebt,
    marketCap,
    marketCapInQuoteCurrency,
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
 * Strictly enforces currency unification across USD / HKD / CNY markets.
 */
export function evaluateValuation(
  inputs: ValuationRawInputs,
  assumptions: ReverseDcfAssumptions
): ValuationEvaluation {
  const derived = computeDerivedMetrics(inputs);
  const f = inputs.directFacts;
  const isBank = inputs.businessModel === "银行与金融";
  const fx = resolveQuoteToReportingFx(inputs);
  const shares = valuationShareCount(inputs);

  const sbcAdjustedAvailable =
    f.ttmSbc !== null && derived.ttmOwnerFcfExSbc !== null;
  const sbcUnavailableReason = sbcAdjustedAvailable
    ? null
    : "该标的未披露完整可核验的股权激励（SBC）口径，已禁用「扣 SBC 后」测算，绝不静默回退为标准 FCF。";

  // Gate 1: Currency unification / FX verification check (NEVER mix HKD Market Cap with CNY FCF!)
  if (fx.mismatchBlocked || fx.fxRate === null) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason: fx.reason,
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

  // Gate 2: Diluted / ordinary share count check
  if (shares === null || !Number.isFinite(shares) || shares <= 0) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason:
        "未在官方财报中核验到最新股本，无法可靠换算股权总市值。",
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
  if (!inputs.quote.price || !Number.isFinite(inputs.quote.price) || inputs.quote.price <= 0) {
    return {
      modelKind: isBank ? "bank_pb_roe" : "unverifiable",
      verifiable: false,
      unverifiableReason:
        "未能拉取到可核验的实时市场报价（Yahoo Finance 临时超时或不可用），你可以在下方输入“手动演练股价”继续课堂测算。",
      bankGateNote: isBank
        ? "银行股严禁套用工业企业自由现金流（FCF）反向 DCF，输入演练价后将自动切换为市净率（P/B）与 ROE 隐含反推模型。"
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
      bankOrdinaryBasis: inputs.bankOrdinaryBasis,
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
        ? f.flowFallbackNote || "缺少连续 4 季 TTM 或完整年报利润口径。"
        : "缺少可核验的股东权益数据或要求回报率设置过低，暂无法完成银行 P/B × ROE 隐含反推。",
      bankGateNote: inputs.bankOrdinaryBasis?.excludesPreferenceAndPerpetual
        ? "银行的存款与贷款本身就是“经营库存与原材料”，严禁套用工业企业 FCF 反向 DCF。本标的已严格按年报合并 A+H 普通股总股本并剔除优先股与永续债，采用「归属普通股股东净利润 ÷ 期初期末平均普通股权益」核验真实 ROE，并按 P/B = (ROE − g) / (Ke − g) 反推隐含长期 ROE。"
        : "银行的存款与贷款本身就是“经营库存与原材料”，严禁对银行股套用工业企业 FCF 反向 DCF。本实验室对银行股采用「市净率 P/B = (ROE − g) / (Ke − g)」反向推导（注：此处采用期末股东权益近似 ROE 作为教学参考；正式银行估值应采用归属普通股股东净利润 ÷ 期初期末平均普通股权益，剔除优先股）。",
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

  // Gate 5: Strict flow period validity (consecutive 4Q TTM or verified full annual report)
  if (!f.flowPeriodValid || derived.marketCap === null) {
    return {
      modelKind: "unverifiable",
      verifiable: false,
      unverifiableReason:
        f.flowFallbackNote ||
        "最近 4 条单季数据不连续且未核验到最新完整年报，拒绝拼凑 TTM 强算反向 DCF。",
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

  // Equity-side Reverse DCF: strictly match Levered FCF to reporting-currency Market Cap with r_e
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
          dilutedShares: shares,
          currentPrice: inputs.quote.price,
          quoteToReportingFxRate: fx.fxRate,
          years: assumptions.projectionYears ?? 5,
        })
      : null;

  const sensitivityMatrix =
    activeBaseFcf !== null && activeBaseFcf > 0
      ? buildSensitivityMatrix({
          baseLeveredFcf: activeBaseFcf,
          dilutedShares: shares,
          currentPrice: inputs.quote.price,
          quoteToReportingFxRate: fx.fxRate,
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
