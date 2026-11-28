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
  | "primer"
  | "briefing"
  | "technical"
  | "news"
  | "inbox"
  | "tools"
  | "settings";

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

export interface VerifiedFact {
  id: string;
  text: string;
  metric?: string;
  evidenceIds: string[];
}

export interface TransmissionStep {
  actor: string;
  action: string;
  variable: string;
  assetImpact: string;
  condition: string;
  weakestLink?: string;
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
    ratesAndFx: string;
  };
  technicalLens?: string;
  alternativeHypothesis: string;
  falsificationSignal: string;
  evidenceIds: string[];
}

export interface DivergencePoint {
  dimension: string;
  geminiPosition: string;
  gptPosition: string;
  keyAssumption: string;
  decidingSignal: string;
  checkBy: string;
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

export interface WatchItem {
  id: string;
  indicator: string;
  triggerCondition: string;
  implication: string;
  dueDate: string;
  status: "pending" | "confirmed" | "falsified";
}

// --- New Section 1: Economics Primer (小白经济学前导课) ---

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
  concept: ConceptCard;
  drill: DrillQuestion;
  watchList: WatchItem[];
  economicsPrimer?: EconomicsLesson[];
  technicalAnalysis?: MarketTechnicalSnapshot[];
  publishedAt: string;
}

export interface DrillUserAttempt {
  briefingId: string;
  userAnswer: string;
  watchNote: string;
  revealed: boolean;
  completedAt?: string;
}
