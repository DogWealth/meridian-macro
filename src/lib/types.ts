export type NewsCategory =
  | "增长与通胀"
  | "货币与利率"
  | "财政与贸易"
  | "产业与企业"
  | "市场与资产"
  | "自定义";

export interface NewsSource {
  id: string;
  name: string;
  url: string;
  category: NewsCategory;
  region?: "US" | "CN" | "GLOBAL";
  description: string;
  enabled: boolean;
  isCustom?: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: string;
  sourceId: string;
  sourceName: string;
  category: NewsCategory;
  author?: string;
}

export interface SourceFetchStatus {
  sourceId: string;
  sourceName: string;
  ok: boolean;
  count: number;
  error?: string;
}

export type MessagePriority = "normal" | "important" | "urgent";

export interface InboxMessage {
  id: string;
  dedupeKey?: string;
  title: string;
  content: string;
  source: string;
  tag: string;
  url?: string;
  priority: MessagePriority;
  read: boolean;
  starred: boolean;
  createdAt: string;
  channel: "webhook" | "manual" | "system";
}

export type StorageMode = "upstash-redis" | "local-file" | "memory";

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface QuickLink {
  id: string;
  title: string;
  url: string;
  category: string;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export type NavTab =
  | "briefing"
  | "industries"
  | "primer"
  | "lab"
  | "track-record"
  | "earnings"
  | "technical"
  | "news"
  | "inbox"
  | "tools"
  | "settings";

export type EarningsViewMode =
  | "walkthrough"
  | "filing_library"
  | "daily_lesson"
  | "valuation";

export interface NavigationReturnContext {
  label: string;
  tab: NavTab;
  briefingId?: string;
  anchorId?: string;
  industryId?: IndustryId;
  articleId?: string;
  ticker?: string;
  sub?: string;
}

export interface CrossNavigationTarget {
  tab: NavTab;
  briefingId?: string;
  anchorId?: string;
  industryId?: IndustryId;
  articleId?: string;
  ticker?: string;
  earningsView?: EarningsViewMode;
  earningsReportId?: string;
  sub?: string;
  returnTo?: NavigationReturnContext;
}

// --- Dual-AI Finance Briefing Types ---

export type BriefingStatus =
  | "dual_model"
  | "single_model"
  | "facts_only"
  | "delayed";

export type RegionTag = "US" | "CN" | "GLOBAL";

export interface BriefingEvidence {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  region: RegionTag;
  kind: "official_release" | "media_report" | "market_data";
  period?: string;
  excerpt: string;
}

export type VerifiedFactKind =
  | "actual"
  | "consensus"
  | "market_move"
  | "policy_signal"
  | "media_observation";

export interface StructuredMetricSpec {
  value: string;
  label: string;
  scope: string;
  period?: string;
  nature?: string; // e.g. "官方实际值" | "一致预期" | "盘面表现" | "政策表态"
}

export interface VerifiedFact {
  id: string;
  text: string;
  metric?: string;
  metricSpec?: StructuredMetricSpec;
  kind?: VerifiedFactKind;
  verificationStatus?: "verified" | "needs_verification";
  evidenceIds: string[];
}

export interface TransmissionStep {
  id?: string;
  actor: string;
  action: string;
  variable: string;
  assetImpact: string;
  condition: string;
  weakestLink?: string;
  evidenceIds?: string[];
  primerSectionId?: string;
  primerHint?: string;
}

export interface ModelView {
  modelId: "gemini" | "gpt";
  modelLabel: string;
  role: string;
  headlineThesis: string;
  reasoning: string[];
  crossMarketImpact: {
    usStocks: string;
    aShares: string;
    hkStocks?: string;
    ratesAndFx: string;
  };
  technicalLens?: string;
  alternativeHypothesis: string;
  falsificationSignal: string;
  evidenceIds: string[];
}

export type DivergenceVerdict =
  | "lean_gemini"
  | "lean_gpt"
  | "insufficient_evidence"
  | "awaiting_window_data";

export interface DivergencePoint {
  id?: string;
  dimension: string;
  geminiPosition: string;
  gptPosition: string;
  keyAssumption: string;
  decidingSignal: string;
  checkBy: string;
  verdict?: DivergenceVerdict;
  verdictLabel?: string;
  verdictSummary?: string;
  watchIds?: string[];
  primerSectionId?: string;
  primerHint?: string;
}

export interface BriefFlashItem {
  title: string;
  region: RegionTag;
  topic: NewsCategory;
  summary: string;
  mechanismNote: string;
  evidenceId?: string;
  url?: string;
}

export interface ConceptCard {
  id: string;
  term: string;
  englishTerm?: string;
  oneLiner: string;
  mechanism: string;
  todayExample: string;
  commonTrap: string;
}

export interface DrillQuestion {
  question: string;
  hint: string;
  referenceAnswer: string;
  keyTakeaway: string;
}

export type WatchStatus =
  | "pending"
  | "confirmed"
  | "falsified"
  | "insufficient_evidence";

export interface WatchItem {
  id: string;
  indicator: string;
  triggerCondition: string;
  implication: string;
  dueDate: string;
  status: WatchStatus;
  dataSource?: string;
  hypothesisId?: string;
  reviewNote?: string;
}

// --- Section 1: Economics Primer (Legacy cards + Textbook Chapter v1) ---

export type LessonDifficulty = "零基础" | "入门" | "进阶衔接";

export interface EconomicsLesson {
  id: string;
  term: string;
  englishTerm?: string;
  level: LessonDifficulty;
  whyInTodayBriefing: string;
  plainDefinition: string;
  lifeAnalogy: string;
  threeSteps: string[];
  beginnerTrap: string;
}

export type PrimerTopicId =
  | "inflation-policy"
  | "rates-valuation"
  | "growth-credit"
  | "fx-crossborder"
  | "industry-earnings"
  | "market-microstructure";

export type PrimerReviewStatus = "verified" | "pending_review" | "single_model";

export interface PrimerInlineTerm {
  id: string;
  term: string;
  englishTerm?: string;
  aliases?: string[];
  shortDefinition: string;
  intuitionNote?: string;
}

export interface PrimerFormulaBlock {
  title: string;
  formula: string;
  variableNotes: Array<{ symbol: string; meaning: string }>;
  boundaryNote?: string;
}

export interface PrimerWorkedExample {
  title: string;
  setup: string;
  rows: Array<{
    scenario: string;
    inputs: string;
    result: string;
    takeaway: string;
  }>;
  conclusion: string;
}

export interface PrimerComparisonTable {
  title: string;
  columns: [string, string, string];
  rows: Array<[string, string, string]>;
}

export interface PrimerSectionBlock {
  id: string;
  numberLabel: string;
  title: string;
  summaryLine?: string;
  paragraphs: string[];
  formulaBlock?: PrimerFormulaBlock;
  workedExample?: PrimerWorkedExample;
  comparisonTable?: PrimerComparisonTable;
  keyTakeaway?: string;
  plainAnalogy?: { title: string; story: string; bridgeToFormal: string };
}

export interface PrimerAdvancedBox {
  id: string;
  title: string;
  subtitle?: string;
  paragraphs: string[];
  pitfallWarning?: string;
}

export interface PrimerBridgeQuestion {
  id: string;
  question: string;
  whyItMatters: string;
  targetAnchor: string;
  targetLabel: string;
}

export interface PrimerChapterReview {
  status: PrimerReviewStatus;
  reviewerLabel?: string;
  reviewedAt?: string;
  checkedItems?: string[];
  errataNote?: string;
}

export interface PrimerChapter {
  version: 1;
  id: string;
  chapterKey: string;
  chapterNumber?: string;
  topicId: PrimerTopicId;
  topicLabel: string;
  reuseMode: "original" | "updated_case";
  prerequisiteChapterKeys?: string[];
  title: string;
  subtitle?: string;
  readingMinutes: number;
  puzzleLead: string;
  learningGoals: string[];
  prerequisiteBlocks?: Array<{ title: string; plainExplanation: string; lifeExample: string }>;
  sections: PrimerSectionBlock[];
  caseStudy?: {
    title: string;
    paragraphs: string[];
    missingEvidenceNote?: string;
  };
  advancedBox?: PrimerAdvancedBox;
  readingQuestions: PrimerBridgeQuestion[];
  terms: PrimerInlineTerm[];
  review: PrimerChapterReview;
}

// --- New Section 2: Multi-School Technical Analysis (盘面技析) ---

export type TechnicalSchoolId =
  | "price_action"
  | "ict"
  | "orderflow"
  | "moving_average"
  | "wyckoff_volume"
  | "momentum";

export type TechnicalBias = "bullish" | "neutral" | "bearish";

export type TimeframeKey = "1W" | "1D" | "1H" | "15m";

export interface OhlcBar {
  time: number; // Unix seconds
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ema20?: number | null;
}

export type StructureEventKind =
  | "SWING_HIGH"
  | "SWING_LOW"
  | "EQH"
  | "EQL"
  | "SWEEP_HIGH"
  | "SWEEP_LOW"
  | "BOS_UP"
  | "BOS_DOWN"
  | "MSS_UP"
  | "MSS_DOWN"
  | "FVG_BULL"
  | "FVG_BEAR"
  | "OB_BULL"
  | "OB_BEAR";

export interface StructureEvent {
  id: string;
  kind: StructureEventKind;
  timeframe: TimeframeKey;
  direction: TechnicalBias;
  occurredIdx: number;
  occurredTime: number;
  confirmedIdx: number;
  confirmedTime: number;
  price: number;
  zoneLow?: number;
  zoneHigh?: number;
  mitigatedIdx?: number | null;
  shortLabel: string;
  title: string;
  essenceSummary: string;
  paView: string;
  ictView: string;
  orderflowView: string;
  invalidation: string;
}

export interface TimeframeAnalysis {
  timeframe: TimeframeKey;
  roleTitle: string;
  roleDesc: string;
  bars: OhlcBar[];
  events: StructureEvent[];
  rangeHigh: number;
  rangeLow: number;
  equilibrium: number;
  zoneStatus: "premium" | "equilibrium" | "discount";
  trendBias: TechnicalBias;
  atr14: number | null;
  summary: string;
  dataCoverageNote: string;
}

export interface ReplayQuizCase {
  id: string;
  symbol: string;
  timeframe: TimeframeKey;
  freezeIdx: number;
  revealEndIdx: number;
  targetEventId: string;
  keyLevelPrice: number;
  keyLevelLabel: string;
  promptQuestion: string;
  bullishCondition: string;
  bearishCondition: string;
  invalidationRule: string;
  expectedOutcome: "continuation" | "rejection" | "range";
  outcomeSummary: string;
  threeSchoolBreakdown: {
    essence: string;
    pa: string;
    ict: string;
    orderflow: string;
  };
}

export interface UnifiedStudyLesson {
  headline: string;
  underlyingEssence: string;
  paLens: string;
  ictLens: string;
  orderflowLens: string;
  commonPitfall: string;
  keyLevels: string;
  invalidation: string;
}

export interface MultiTimeframeMarketStudy {
  symbol: string;
  name: string;
  market: "美股" | "A股" | "港股" | "加密永续";
  asOf: string;
  price: number;
  change1dPct: number | null;
  hasOrderflowData: boolean;
  orderflowSourceNote: string;
  timeframes: Partial<Record<TimeframeKey, TimeframeAnalysis>>;
  featuredEvent: StructureEvent | null;
  unifiedLesson: UnifiedStudyLesson;
  replayCase: ReplayQuizCase | null;
}

export interface TechnicalCandle {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma20?: number | null;
  ma50?: number | null;
}

export interface TechnicalIndicators {
  ma20: number | null;
  ma50: number | null;
  rsi14: number | null;
  macdDif: number | null;
  macdDea: number | null;
  macdHist: number | null;
  atr14: number | null;
  volumeRatio20: number | null;
  high20d: number | null;
  low20d: number | null;
  change1dPct: number | null;
  change5dPct: number | null;
  change20dPct: number | null;
}

export interface TechnicalSchoolView {
  schoolId: TechnicalSchoolId;
  schoolName: string;
  bias: TechnicalBias;
  signalLabel: string;
  analysis: string;
  keyLevels: string;
  invalidation: string;
}

export interface MarketTechnicalSnapshot {
  symbol: string;
  name: string;
  market: "美股" | "A股" | "港股" | "宏观";
  asOfDate: string;
  close: number;
  change1dPct: number | null;
  change5dPct: number | null;
  indicators: TechnicalIndicators;
  candles: TechnicalCandle[];
  schools: TechnicalSchoolView[];
  synthesis: string;
  disciplineNote: string;
}

export interface DailyTechnicalSpotlight {
  editionDate: string;
  symbol: string;
  name: string;
  market: "美股" | "A股" | "港股" | "加密永续";
  timeframe: TimeframeKey;
  asOf: string;
  headline: string;
  htfContext: string;
  triggerLabel: string;
  triggerPrice: number;
  geminiAnalysis: {
    thesis: string;
    locationToTrigger: string;
    continuationCondition: string;
    rejectionCondition: string;
    invalidation: string;
  };
  gptReview: {
    alternativeThesis: string;
    strongestCounterEvidence: string;
    missingEvidence: string;
    invalidation: string;
  };
  keyDivergence: {
    question: string;
    geminiSide: string;
    gptSide: string;
    decidingBarCondition: string;
  };
  orderflowRealityNote: string;
}

// --- New Section 3: Daily Earnings Analysis Teaching Module (每日财报课) ---

export type BusinessModelCategory =
  | "芯片半导体"
  | "SaaS 订阅软件"
  | "消费与零售"
  | "银行与金融"
  | "互联网平台"
  | "高端制造"
  | "医药与生物"
  | "能源与电力"
  | "资源与基建";

export interface EarningsQuarterMetric {
  periodLabel: string; // e.g. "FY26 Q3" or "2026-09-30"
  periodEnd: string;
  form: string; // "10-Q" | "10-K" | "中报" | "年报"
  filedDate: string;
  accessionNumber?: string;
  revenue: number | null; // Raw currency units
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  operatingCashFlow: number | null;
  capex: number | null;
  freeCashFlow: number | null;
  sbc: number | null;
  epsDiluted: number | null;
  grossMarginPct: number | null;
  operatingMarginPct: number | null;
  netMarginPct: number | null;
  fcfMarginPct: number | null;
  fcfToNetIncomePct: number | null;
  revenueYoYPct: number | null;
  isDerivedQuarter?: boolean; // True when Q4 or Q2/Q3 was de-cumulated from YTD/FY
  sourceNote?: string;
}

export interface EarningsBalanceHighlight {
  asOfDate: string;
  cashAndEquivalents: number | null;
  longTermDebt: number | null;
  accountsReceivable: number | null;
  inventory: number | null;
  stockholdersEquity: number | null;
}

export interface EarningsBeginnerLesson {
  openingQuestion: string;
  threeNumbers: Array<{
    label: string;
    value: string;
    plainHint: string;
  }>;
  threeStatementsMap: {
    incomeStatement: string;
    balanceSheet: string;
    cashFlowStatement: string;
  };
  coreConcepts: Array<{
    term: string;
    englishTerm: string;
    plainDefinition: string;
    lifeAnalogy: string;
    beginnerTrap: string;
  }>;
  quickQuiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface EarningsRedFlag {
  title: string;
  metricCheck: string;
  whyItMatters: string;
  verdict: "需警惕" | "中性跟踪" | "表现健康";
}

export interface EarningsModelDebate {
  modelId: "gemini" | "gpt";
  modelLabel: string;
  role: string;
  mainVerdict: string;
  keyArguments: string[];
  strongestCounterEvidence: string;
  nextQuarterCheck: string;
}

export interface DailyEarningsReport {
  schemaVersion: 1;
  id: string; // e.g. "earnings:2026-11-28:MSFT"
  editionDate: string;
  publishedAt: string;
  status: BriefingStatus;
  ticker: string;
  companyName: string;
  englishName: string;
  cik?: string;
  market: "美股" | "A股" | "港股";
  currency: "USD" | "CNY" | "HKD";
  businessModel: BusinessModelCategory;
  fiscalPeriod: string; // e.g. "FY2027 Q1 (截至 2026-09-30)"
  filingForm: string;
  filedDate: string;
  secSourceUrl?: string;
  headline: string;
  subtitle: string;
  quarters: EarningsQuarterMetric[];
  balanceSheet?: EarningsBalanceHighlight;
  beginnerLayer: EarningsBeginnerLesson;
  deepDive: {
    businessEngine: string;
    profitVsCashFlow: string;
    sbcAndCapitalAllocation: string;
    guidanceAndExpectation: string;
    redFlags: EarningsRedFlag[];
    postEarningsPriceNote: string;
  };
  debate: EarningsModelDebate[];
  coreDivergence: {
    topic: string;
    geminiPosition: string;
    gptPosition: string;
    decidingMetricNextQuarter: string;
  };
}

export interface BriefingBottomLine {
  verdictHeadline: string;
  baseCaseLabel: string;
  hardDataProof: string[];
  flipCondition: string;
  reusablePlaybook: {
    title: string;
    rule: string;
    howToUseNextTime: string;
  };
}

export type IndustryId =
  | "energy-power"
  | "semiconductors-ai"
  | "internet-software-cloud"
  | "banking-financials"
  | "property-infra-commodities"
  | "consumer-retail"
  | "manufacturing-auto-export"
  | "healthcare-utilities";

export const INDUSTRY_IDS = [
  "energy-power",
  "semiconductors-ai",
  "internet-software-cloud",
  "banking-financials",
  "property-infra-commodities",
  "consumer-retail",
  "manufacturing-auto-export",
  "healthcare-utilities",
] as const satisfies readonly IndustryId[];

export interface IndustryFeatureArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  formulaBlock?: PrimerFormulaBlock;
  comparisonTable?: PrimerComparisonTable;
  lifeAnalogy?: string;
}

export interface IndustryFeatureArticle {
  id: string;
  industryId: IndustryId;
  publishedAt: string;
  editionDate: string;
  title: string;
  subtitle: string;
  readingMinutes: number;
  everydayHook: string;
  sections: IndustryFeatureArticleSection[];
  howToWatchInLife: Array<{
    signal: string;
    whatItMeans: string;
    whereToSee: string;
  }>;
  bridgeToBriefing: {
    briefingId: string;
    editionDate: string;
    note: string;
  };
  relatedIndustryIds?: IndustryId[];
  terms: PrimerInlineTerm[];
  source: "builtin" | "scheduled" | "manual";
}

export interface BriefingIndustryRipple {
  id: string;
  triggerIndustryId: IndustryId;
  triggerLabel: string;
  physicalMechanism: string;
  affectedIndustryIds: IndustryId[];
  affectedSummary: string;
  financialReadout: string;
  evidenceIds?: string[];
}

export interface BriefingIndustryDeepNote {
  industryId: IndustryId;
  headline: string;
  physicalSignal: string;
  deepMechanism: string;
  crossIndustryImpact: string;
  dataSnapshot?: string;
  evidenceIds?: string[];
}

export interface BriefingULoopAnchor {
  label: string;
  value: string;
  note?: string;
  evidenceId?: string;
}

export interface BriefingULoopCompany {
  ticker: string;
  name: string;
  whyItMoves: string;
}

export interface BriefingULoop {
  step1Move: {
    summary: string;
    anchors: BriefingULoopAnchor[];
  };
  step2CompanyIndustry: {
    summary: string;
    industryId?: IndustryId;
    industryLabel?: string;
    companies: BriefingULoopCompany[];
  };
  step3WorldCause: {
    summary: string;
    mechanismLabel: string;
    chapterKey?: string;
  };
  step4NextCause: {
    horizon: string;
    summary: string;
    geminiPath?: string;
    gptPath?: string;
  };
  step5ForwardImpact: {
    industry: string;
    company: string;
    market: string;
  };
  step6CheckChain: {
    summary: string;
    watchIds?: string[];
  };
}

export interface DailyBriefing {
  schemaVersion: 1;
  id: string;
  editionDate: string;
  timeZone: string;
  cutoffAt: string;
  revision: number;
  status: BriefingStatus;
  headline: string;
  subtitle: string;
  uLoop?: BriefingULoop;
  bottomLine?: BriefingBottomLine;
  topic: NewsCategory;
  regions: RegionTag[];
  assets: string[];
  readingMinutes: number;
  evidence: BriefingEvidence[];
  verifiedFacts: VerifiedFact[];
  transmissionChain: TransmissionStep[];
  views: ModelView[];
  consensus: string[];
  divergences: DivergencePoint[];
  flashes: BriefFlashItem[];
  concept?: ConceptCard;
  drill: DrillQuestion;
  watchList: WatchItem[];
  editorialOpenQuestion?: string;
  primerChapter?: PrimerChapter;
  economicsPrimer?: EconomicsLesson[];
  technicalAnalysis?: MarketTechnicalSnapshot[];
  technicalSpotlight?: DailyTechnicalSpotlight;
  industryRipples?: BriefingIndustryRipple[];
  industryDeepNotes?: BriefingIndustryDeepNote[];
  publishedAt: string;
}

export interface DrillUserAttempt {
  briefingId: string;
  userAnswer: string;
  submittedAnswer?: string;
  watchNote: string;
  nextReviewDate?: string;
  revealed: boolean;
  completedAt?: string;
}
