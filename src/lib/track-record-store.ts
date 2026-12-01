import fs from "fs/promises";
import path from "path";
import type { DailyBriefing, DailyEarningsReport, StorageMode, WatchStatus } from "./types";
import { listBriefings, updateBriefingWatchItemStatus } from "./briefings-store";
import { listEarningsReports } from "./earnings-store";
import { addInboxMessage, getStorageMode } from "./inbox-store";
import {
  buildManualVerificationResult,
  isValidIsoDate,
  validateCpiDfii10Window,
  verifyUsCpiVsDfii10Live,
  type MacroVerificationSnapshot,
  type ManualVerificationInput,
  type TrackRecordVerdict,
  type VerificationEvidenceNumber,
} from "./macro-verifier";

export type TrackRecordCategory = "macro" | "technical" | "earnings";

export type TrackRecordOrigin =
  | "builtin_demo"
  | "briefing_watch"
  | "briefing_bottomline"
  | "technical_spotlight"
  | "earnings_check"
  | "user_manual";

export type TrackRecordVerifierKind =
  | "fred_us_cpi_dfii10"
  | "cn_nbs_cpi_manual"
  | "manual_rule";

export type MistakeCategory =
  | ""
  | "基数效应误判"
  | "忽略预期差"
  | "混淆名义与实际利率"
  | "忽略政策反应函数"
  | "口径或周期错配"
  | "判断成立值得复用";

export interface TrackRecordItem {
  id: string;
  origin: TrackRecordOrigin;
  category?: TrackRecordCategory;
  sourceTab?: "briefing" | "technical" | "earnings";
  sourceAnchorId?: string;
  earningsReportId?: string;
  ticker?: string;
  stances?: {
    question?: string;
    gemini?: string;
    gpt?: string;
  };
  briefingId?: string;
  editionDate?: string;
  watchId?: string;
  chapterKey?: string;
  title: string;
  lockedAt: string;
  dueDate: string;
  lockedStatement: {
    hypothesis: string;
    premise: string;
    criterion: string;
    falsificationRule: string;
  };
  verifier: {
    kind: TrackRecordVerifierKind;
    expectedDirection?: "down" | "up";
    targetMonth?: string;
    eventDate?: string;
    dataSourceLabel: string;
    officialLinks?: Array<{ label: string; url: string }>;
  };
  status: TrackRecordVerdict;
  verification?: MacroVerificationSnapshot;
  verificationHistory?: MacroVerificationSnapshot[];
  userReflection: {
    mistakeCategory: MistakeCategory;
    lessonLearned: string;
    updatedAt?: string;
  };
}

export interface TrackRecordDataset {
  records: TrackRecordItem[];
  stats: {
    total: number;
    pending: number;
    confirmed: number;
    falsified: number;
    premiseUntriggered: number;
    insufficientEvidence: number;
    byCategory: {
      macro: number;
      technical: number;
      earnings: number;
    };
    aiScoreboard: {
      geminiWins: number;
      gptWins: number;
      bothWins: number;
      neitherWins: number;
      totalScored: number;
    };
  };
  storageMode: StorageMode;
}

export type TrackRecordManualVerificationInput = ManualVerificationInput & {
  numbers?: Array<VerificationEvidenceNumber & { date?: string }>;
};

const WATCH_STATUS: Record<TrackRecordVerdict, WatchStatus> = {
  pending: "pending",
  confirmed: "confirmed",
  falsified: "falsified",
  premise_untriggered: "insufficient_evidence",
  insufficient_evidence: "insufficient_evidence",
};

const VERDICT_LABEL: Record<Exclude<TrackRecordVerdict, "pending">, string> = {
  confirmed: "已证实",
  falsified: "已证伪",
  premise_untriggered: "前提未触发",
  insufficient_evidence: "证据不足",
};

const SHANGHAI_DATE = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

function truncateText(text: string, limit: number): string {
  const characters = Array.from(text.replace(/\s+/g, " ").trim());
  return characters.length > limit
    ? `${characters.slice(0, limit - 1).join("").trimEnd()}…`
    : characters.join("");
}

const BUILTIN_US_DEMO_RECORD: TrackRecordItem = {
  id: "tr:demo:us-cpi-dfii10",
  origin: "builtin_demo",
  category: "macro",
  chapterKey: "inflation-slowdown-real-rates",
  title:
    "【美国线】2026-07 美国 CPI 同比放缓（2026-08-12 发布）时，10Y 实际利率 DFII10 是否下行？",
  lockedAt: "2026-08-11T21:00:00+08:00",
  dueDate: "2026-08-12（2026-07 美国 CPI 官方发布日）",
  lockedStatement: {
    hypothesis:
      "锁窗检验教材 M2.1 命题：若 2026-07 美国 CPI 同比相对 2026-06 放缓，则在对应官方发布日（2026-08-12）10 年期 TIPS 实际利率 DFII10 会相对前一有效交易日下行。",
    premise:
      "FRED 未季调指数 CPIAUCNS 复算的 2026-07 CPI 同比增速低于 2026-06（同比变动 < -0.02 个百分点）。",
    criterion:
      "在锁定发布日 2026-08-12，FRED 10 年期实际利率 DFII10 相对前一有效交易日下行（变动 ≤ -1 bp）。",
    falsificationRule:
      "若 2026-07 CPI 同比放缓前提成立，但发布日 2026-08-12 的 DFII10 反而上行或走平（受基数效应、预期差偏鹰或发债供给制约），则该朴素推论被证伪。",
  },
  verifier: {
    kind: "fred_us_cpi_dfii10",
    expectedDirection: "down",
    targetMonth: "2026-07",
    eventDate: "2026-08-12",
    dataSourceLabel:
      "FRED 官方免费 CSV（锁窗：2026-07 CPIAUCNS ↔ 2026-08-12 DFII10）",
    officialLinks: [
      {
        label: "FRED CPIAUCNS 官方 CSV",
        url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCNS",
      },
      {
        label: "FRED DFII10 官方 CSV",
        url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII10",
      },
    ],
  },
  status: "pending",
  verificationHistory: [],
  userReflection: {
    mistakeCategory: "",
    lessonLearned: "",
  },
};

const BUILTIN_CN_DEMO_RECORD: TrackRecordItem = {
  id: "tr:demo:cn-cpi-m1-m2",
  origin: "builtin_demo",
  category: "macro",
  chapterKey: "reserves-credit-creation",
  title:
    "【中国线】中国 CPI 与社融 / M1-M2 核验：银行放贷回暖后，钱真的开始流动和花出去了吗？",
  lockedAt: "2026-11-28T09:00:00+08:00",
  dueDate: "每月 9–15 日（统计局月度 CPI 与央行月度金融统计发布窗）",
  lockedStatement: {
    hypothesis:
      "检验 M3.1 核心判断：央行保持宽松且社融企稳后，只有企业和居民开始把定期存款转成活期拿出来花（M1 相对 M2 的增速差收窄），同时核心物价温和回升，才算资金真正流进了实体经济。",
    premise:
      "人民银行月度金融统计报告显示，社会融资规模存量同比企稳或回升。",
    criterion:
      "当月或滞后 1 个月内，M1 与 M2 同比增速的负剪刀差明显收窄（说明企业账上准备花出去的活钱变多了），且国家统计局核心 CPI 同比走出低位徘徊。",
    falsificationRule:
      "若社融增长主要靠政府发债撑着，私人企业中长期贷款依然低迷、M1 增速仍明显落后于 M2、核心 CPI 继续贴近零轴，就说明钱还停在金融体系和定期存款里，尚未传导到实体消费与投资。",
  },
  verifier: {
    kind: "cn_nbs_cpi_manual",
    dataSourceLabel:
      "国家统计局（月度 CPI 公告）+ 中国人民银行调查统计司（月度金融统计数据报告：社融 / M1 / M2）",
    officialLinks: [
      {
        label: "国家统计局最新发布（CPI）",
        url: "https://www.stats.gov.cn/sj/zxfb/",
      },
      {
        label: "人民银行调查统计司（社融/M1/M2）",
        url: "http://www.pbc.gov.cn/diaochatongjisi/116219/index.html",
      },
    ],
  },
  status: "pending",
  verificationHistory: [],
  userReflection: {
    mistakeCategory: "",
    lessonLearned: "",
  },
};

const BUILTIN_DEMO_RECORDS: TrackRecordItem[] = [
  BUILTIN_US_DEMO_RECORD,
  BUILTIN_CN_DEMO_RECORD,
];

const REDIS_KEY = "dailydesk:track-record:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "track-record.json");

const globalTrackRecord = globalThis as unknown as {
  __dailyDeskTrackRecord?: TrackRecordItem[];
  __dailyDeskTrackRecordWriteChain?: Promise<void>;
};

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const base =
    globalTrackRecord.__dailyDeskTrackRecordWriteChain ?? Promise.resolve();
  const next = base.then(task, task);
  globalTrackRecord.__dailyDeskTrackRecordWriteChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function redisRequest(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result: unknown };
  return data.result;
}

async function atomicWriteJson(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tmpPath, filePath);
}

async function readStoredRecords(): Promise<TrackRecordItem[]> {
  const mode: StorageMode = getStorageMode();

  if (mode === "upstash-redis") {
    try {
      const raw = await redisRequest(["GET", REDIS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return JSON.parse(raw) as TrackRecordItem[];
      }
      return [];
    } catch {
      return globalTrackRecord.__dailyDeskTrackRecord ?? [];
    }
  }

  if (mode === "local-file") {
    try {
      const raw = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TrackRecordItem[]) : [];
    } catch {
      return [];
    }
  }

  return globalTrackRecord.__dailyDeskTrackRecord ?? [];
}

async function writeStoredRecords(records: TrackRecordItem[]): Promise<void> {
  const mode: StorageMode = getStorageMode();
  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(records)]);
    return;
  }
  if (mode === "local-file") {
    await atomicWriteJson(LOCAL_FILE_PATH, records);
    return;
  }
  globalTrackRecord.__dailyDeskTrackRecord = records;
}

function extractMatchedFredWindow(text: string): {
  targetMonth?: string;
  eventDate?: string;
} {
  const dateMatches = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const monthMatches = text.match(/\b\d{4}-\d{2}\b/g) ?? [];

  for (const m of monthMatches) {
    for (const d of dateMatches) {
      if (validateCpiDfii10Window(m, d).ok) {
        return { targetMonth: m, eventDate: d };
      }
    }
  }
  return {};
}

function convertBriefingWatchItems(briefing: DailyBriefing): TrackRecordItem[] {
  return (briefing.watchList ?? []).map((w) => {
    const id = `tr:briefing:${briefing.id}:${w.id}`;
    const combined = `${w.indicator} ${w.dataSource ?? ""} ${w.triggerCondition} ${w.dueDate}`;
    const isCnCpi = /中国.*CPI|国家统计局/i.test(combined);
    const mentionsFredCpiDfii =
      /CPIAUCNS/i.test(combined) && /DFII10/i.test(combined);
    const extractedWindow = mentionsFredCpiDfii
      ? extractMatchedFredWindow(combined)
      : {};
    const isAutoFred = Boolean(
      mentionsFredCpiDfii &&
        extractedWindow.targetMonth &&
        extractedWindow.eventDate
    );

    const expectedDirection: "down" | "up" | undefined = isAutoFred
      ? /上行|走高|升/.test(w.implication)
        ? "up"
        : "down"
      : undefined;

    return {
      id,
      origin: "briefing_watch",
      category: "macro",
      sourceTab: "briefing",
      sourceAnchorId: `watch-${w.id}`,
      briefingId: briefing.id,
      editionDate: briefing.editionDate,
      watchId: w.id,
      chapterKey: briefing.primerChapter?.chapterKey,
      title: `${briefing.editionDate} · ${w.indicator}`,
      lockedAt:
        briefing.publishedAt || `${briefing.editionDate}T09:00:00+08:00`,
      dueDate: w.dueDate,
      lockedStatement: {
        hypothesis: `指标「${w.indicator}」判断：${w.implication}`,
        premise: w.triggerCondition,
        criterion: `${w.triggerCondition} → ${w.implication}`,
        falsificationRule: `在「${w.dueDate}」复查窗口内按同口径实测检验，若触发反方向条件或前提未发生，严格按原话修正判断（关联期：${briefing.editionDate}）。`,
      },
      verifier: {
        kind: isAutoFred
          ? "fred_us_cpi_dfii10"
          : isCnCpi
            ? "cn_nbs_cpi_manual"
            : "manual_rule",
        expectedDirection,
        targetMonth: extractedWindow.targetMonth,
        eventDate: extractedWindow.eventDate,
        dataSourceLabel:
          w.dataSource ||
          (isAutoFred
            ? `FRED 官方免费 CSV（锁窗：${extractedWindow.targetMonth} CPIAUCNS ↔ ${extractedWindow.eventDate} DFII10）`
            : isCnCpi
              ? "中国国家统计局月度 CPI 官方公告（结构化人工核对）"
              : "研报指定跨市场官方/行情数据源（结构化人工核对）"),
      },
      status: w.status as TrackRecordVerdict,
      verificationHistory: [],
      userReflection: {
        mistakeCategory: "",
        lessonLearned: w.reviewNote || "",
      },
    };
  });
}

function addCalendarDays(editionDate: string, days: number): string {
  if (!isValidIsoDate(editionDate)) return "待定复查窗口";
  const date = new Date(`${editionDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function extractTechnicalDueDate(condition: string, editionDate: string): string | undefined {
  const [editionYear, editionMonth] = editionDate.split("-").map(Number);
  const pattern = /(?<!\d)(\d{4}-\d{2}-\d{2})(?!\d)|(?<!\d)(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*(?:[日号]?\s*[-–—－~～至到]\s*(\d{1,2})\s*[日号]|[日号])/g;
  let lastDate: string | undefined;

  for (const [, isoDate, explicitYear, month, startDay, endDay] of condition.matchAll(pattern)) {
    // A yearless date near New Year belongs to the year closest to the edition month.
    const monthOffset = Number(month) - editionMonth;
    const year = explicitYear ?? String(editionYear - Number(monthOffset > 6) + Number(monthOffset < -6));
    const date = isoDate ?? `${year}-${month.padStart(2, "0")}-${(endDay ?? startDay).padStart(2, "0")}`;
    if (isValidIsoDate(date)) lastDate = date;
  }

  return lastDate;
}

function convertBriefingPredictions(briefing: DailyBriefing): TrackRecordItem[] {
  const items = convertBriefingWatchItems(briefing);
  const { id, editionDate, bottomLine, technicalSpotlight: spot } = briefing;
  const lockedAt = briefing.publishedAt || `${editionDate}T09:00:00+08:00`;

  if (bottomLine) {
    const watchDates = items.flatMap(({ dueDate }) =>
      (dueDate?.match(/(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g) ?? []).filter(isValidIsoDate)
    ).sort();
    items.push({
      id: `tr:bottomline:${id}`,
      origin: "briefing_bottomline",
      category: "macro",
      sourceTab: "briefing",
      sourceAnchorId: "hero",
      briefingId: id,
      editionDate,
      chapterKey: briefing.primerChapter?.chapterKey,
      title: `${editionDate} · 本期研报主判：${bottomLine.verdictHeadline}`,
      lockedAt,
      dueDate: watchDates[0] ?? addCalendarDays(editionDate, 4),
      lockedStatement: {
        hypothesis: bottomLine.verdictHeadline,
        premise: bottomLine.hardDataProof.join("；"),
        criterion: bottomLine.baseCaseLabel,
        falsificationRule: bottomLine.flipCondition,
      },
      stances: {
        question: briefing.headline,
        gemini: briefing.views?.[0]?.headlineThesis,
        gpt: briefing.views?.[1]?.headlineThesis,
      },
      verifier: { kind: "manual_rule", dataSourceLabel: "同源收盘行情 + FRED 官方宏观序列" },
      status: "pending",
      verificationHistory: [],
      userReflection: { mistakeCategory: "", lessonLearned: "" },
    });
  }

  if (spot?.keyDivergence && spot.geminiAnalysis) {
    const { question, geminiSide, gptSide, decidingBarCondition } = spot.keyDivergence;
    const locationSummary = "locationSummary" in spot && typeof spot.locationSummary === "string"
      ? spot.locationSummary
      : spot.geminiAnalysis.locationToTrigger;
    items.push({
      id: `tr:tech:${id}`,
      origin: "technical_spotlight",
      category: "technical",
      sourceTab: "technical",
      briefingId: id,
      editionDate,
      ticker: spot.symbol,
      title: `${editionDate} · ${spot.name}（${spot.symbol}）关键位攻防`,
      lockedAt,
      dueDate: extractTechnicalDueDate(decidingBarCondition ?? "", editionDate) ?? addCalendarDays(editionDate, 5),
      lockedStatement: {
        hypothesis: question,
        premise: `${spot.triggerLabel}：${spot.triggerPrice}（${locationSummary}）`,
        criterion: decidingBarCondition,
        falsificationRule: spot.geminiAnalysis.invalidation,
      },
      stances: { question, gemini: geminiSide, gpt: gptSide },
      verifier: { kind: "manual_rule", dataSourceLabel: `Yahoo Finance ${spot.symbol} 日线 OHLCV` },
      status: "pending",
      verificationHistory: [],
      userReflection: { mistakeCategory: "", lessonLearned: "" },
    });
  }

  return items;
}

function convertEarningsPredictions(report: DailyEarningsReport): TrackRecordItem[] {
  const { coreDivergence, debate, editionDate, companyName, ticker } = report;
  if (!coreDivergence && !debate?.length) return [];
  const question = coreDivergence && "question" in coreDivergence && typeof coreDivergence.question === "string"
    ? coreDivergence.question
    : undefined;
  const decidingSignal = coreDivergence && "decidingSignal" in coreDivergence && typeof coreDivergence.decidingSignal === "string"
    ? coreDivergence.decidingSignal
    : undefined;

  return [{
    id: `tr:earnings:${report.id}`,
    origin: "earnings_check",
    category: "earnings",
    sourceTab: "earnings",
    earningsReportId: report.id,
    editionDate,
    ticker,
    title: `${editionDate} · ${companyName}（${ticker}）财报分歧验证`,
    lockedAt: report.publishedAt || `${editionDate}T09:00:00+08:00`,
    dueDate: "下一季财报披露窗",
    lockedStatement: {
      hypothesis: question || report.headline,
      premise: decidingSignal || report.subtitle,
      criterion: debate?.map((d) => d.nextQuarterCheck).filter(Boolean).join("；") || "下一季官方财报兑现检验",
      falsificationRule: debate?.[1]?.strongestCounterEvidence || "若下季现金流或指引背离则修正判断",
    },
    stances: {
      question,
      gemini: debate?.[0]?.mainVerdict,
      gpt: debate?.[1]?.mainVerdict,
    },
    verifier: { kind: "manual_rule", dataSourceLabel: `${companyName} SEC / 官方季度财报` },
    status: "pending",
    verificationHistory: [],
    userReflection: { mistakeCategory: "", lessonLearned: "" },
  }];
}

const SOURCE_TABS: Partial<Record<TrackRecordOrigin, TrackRecordItem["sourceTab"]>> = {
  briefing_watch: "briefing",
  briefing_bottomline: "briefing",
  technical_spotlight: "technical",
  earnings_check: "earnings",
};

function normalizeStoredRecord(record: TrackRecordItem): TrackRecordItem {
  const originTab = SOURCE_TABS[record.origin];
  const category = originTab === "technical" || originTab === "earnings" ? originTab : "macro";
  return {
    ...record,
    category: record.category ?? category,
    sourceTab: record.sourceTab ?? originTab,
    sourceAnchorId: record.sourceAnchorId ?? (
      record.origin === "briefing_watch" && record.watchId ? `watch-${record.watchId}` :
        record.origin === "briefing_bottomline" ? "hero" : undefined
    ),
  };
}

function mergeRecords(
  stored: TrackRecordItem[],
  briefings: DailyBriefing[],
  earningsReports: DailyEarningsReport[]
): { merged: TrackRecordItem[]; changed: boolean } {
  const byId = new Map<string, TrackRecordItem>();

  // 1. Seed existing persisted records first so verified states, history & reflections are preserved
  for (const r of stored.map(normalizeStoredRecord)) {
    // Upgrade the legacy US demo window only before any verification has been saved.
    if (
      r.id === BUILTIN_US_DEMO_RECORD.id &&
      r.status === "pending" &&
      !r.verification &&
      !r.verificationHistory?.length &&
      (!r.verifier.targetMonth || !r.verifier.eventDate)
    ) {
      byId.set(r.id, {
        ...BUILTIN_US_DEMO_RECORD,
        category: r.category,
        userReflection: r.userReflection,
      });
      continue;
    }
    const matchingBuiltin = BUILTIN_DEMO_RECORDS.find((b) => b.id === r.id);
    if (matchingBuiltin && !r.verifier.officialLinks && matchingBuiltin.verifier.officialLinks) {
      byId.set(r.id, {
        ...r,
        verifier: {
          ...r.verifier,
          officialLinks: matchingBuiltin.verifier.officialLinks,
        },
      });
      continue;
    }
    byId.set(r.id, r);
  }

  // 2. Ensure all built-in US + CN benchmark records exist
  for (const demo of BUILTIN_DEMO_RECORDS) {
    if (!byId.has(demo.id)) {
      byId.set(demo.id, demo);
    }
  }

  // 3. Insert newly published predictions without overwriting saved records.
  const predictions = [
    ...briefings.flatMap(convertBriefingPredictions),
    ...earningsReports.flatMap(convertEarningsPredictions),
  ];
  for (const item of predictions) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    if (a.origin === "builtin_demo" && b.origin !== "builtin_demo") return -1;
    if (b.origin === "builtin_demo" && a.origin !== "builtin_demo") return 1;
    return b.lockedAt.localeCompare(a.lockedAt);
  });

  const changed = JSON.stringify(stored) !== JSON.stringify(merged);
  return { merged, changed };
}

async function readMergedRecords() {
  const [stored, briefings, earningsReports] = await Promise.all([
    readStoredRecords(),
    listBriefings(),
    listEarningsReports(),
  ]);
  return mergeRecords(stored, briefings, earningsReports);
}

function computeStats(records: TrackRecordItem[]): TrackRecordDataset["stats"] {
  let pending = 0;
  let confirmed = 0;
  let falsified = 0;
  let premiseUntriggered = 0;
  let insufficientEvidence = 0;
  const byCategory = { macro: 0, technical: 0, earnings: 0 };
  const wins = { gemini: 0, gpt: 0, both: 0, neither: 0 };
  let totalScored = 0;

  for (const r of records) {
    if (r.status === "pending") pending++;
    else if (r.status === "confirmed") confirmed++;
    else if (r.status === "falsified") falsified++;
    else if (r.status === "premise_untriggered") premiseUntriggered++;
    else if (r.status === "insufficient_evidence") insufficientEvidence++;

    byCategory[r.category ?? "macro"]++;
    const winner = r.verification?.winner;
    if (r.status !== "pending" && winner && Object.hasOwn(wins, winner)) {
      wins[winner]++;
      totalScored++;
    }
  }

  return {
    total: records.length,
    pending,
    confirmed,
    falsified,
    premiseUntriggered,
    insufficientEvidence,
    byCategory,
    aiScoreboard: {
      geminiWins: wins.gemini,
      gptWins: wins.gpt,
      bothWins: wins.both,
      neitherWins: wins.neither,
      totalScored,
    },
  };
}

function appendVerificationSnapshot(
  current: TrackRecordItem,
  incoming: MacroVerificationSnapshot
): {
  latest: MacroVerificationSnapshot;
  history: MacroVerificationSnapshot[];
} {
  const existingHistory: MacroVerificationSnapshot[] =
    current.verificationHistory && current.verificationHistory.length > 0
      ? [...current.verificationHistory]
      : current.verification
        ? [current.verification]
        : [];

  const prevLatest = existingHistory[existingHistory.length - 1];
  let annotatedIncoming = incoming;

  if (prevLatest && prevLatest.numbers.length > 0 && incoming.numbers.length > 0) {
    const diffs: string[] = [];
    for (const num of incoming.numbers) {
      const match = prevLatest.numbers.find((p) => p.label === num.label);
      if (match && match.value !== num.value) {
        diffs.push(`${num.label}：${match.value} → ${num.value}`);
      }
    }
    if (diffs.length > 0) {
      annotatedIncoming = {
        ...incoming,
        revisionNote: `${incoming.revisionNote} 【较上次核验数据修订】${diffs.join("；")}`,
      };
    }
  }

  return {
    latest: annotatedIncoming,
    history: [...existingHistory, annotatedIncoming],
  };
}

export async function listTrackRecords(): Promise<TrackRecordDataset> {
  return enqueueWrite(async () => {
    const { merged, changed } = await readMergedRecords();
    if (changed) {
      await writeStoredRecords(merged).catch(() => {});
    }

    return {
      records: merged,
      stats: computeStats(merged),
      storageMode: getStorageMode(),
    };
  });
}

export async function syncBriefingWatchItemsToTrackRecord(
  briefing: DailyBriefing
): Promise<void> {
  if (!briefing.watchList?.length && !briefing.bottomLine && !briefing.technicalSpotlight) return;
  await enqueueWrite(async () => {
    const stored = await readStoredRecords();
    const { merged, changed } = mergeRecords(stored, [briefing], []);
    if (changed) {
      await writeStoredRecords(merged);
    }
  });
}

export interface CreateTrackRecordInput {
  title: string;
  hypothesis: string;
  premise: string;
  criterion: string;
  falsificationRule?: string;
  dueDate: string;
  verifierKind?: TrackRecordVerifierKind;
  expectedDirection?: "down" | "up";
  targetMonth?: string;
  eventDate?: string;
  dataSourceLabel?: string;
  chapterKey?: string;
}

export async function createUserTrackRecord(
  input: CreateTrackRecordInput
): Promise<TrackRecordItem> {
  return enqueueWrite(async () => {
    const { merged } = await readMergedRecords();
    const nowIso = new Date().toISOString();
    const kind: TrackRecordVerifierKind = input.verifierKind ?? "manual_rule";

    const targetMonth = input.targetMonth?.trim() || undefined;
    const eventDate = input.eventDate?.trim() || undefined;

    if (kind === "fred_us_cpi_dfii10") {
      const check = validateCpiDfii10Window(targetMonth, eventDate);
      if (!check.ok) {
        throw new Error(check.reason || "FRED 自动核验必须填写合法的 CPI 月份与对应发布日");
      }
    }

    const item: TrackRecordItem = {
      id: `tr:user:${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      origin: "user_manual",
      category: "macro",
      chapterKey: input.chapterKey?.trim() || undefined,
      title: input.title.trim(),
      lockedAt: nowIso,
      dueDate: input.dueDate.trim() || eventDate || "待定复查窗口",
      lockedStatement: {
        hypothesis: input.hypothesis.trim(),
        premise: input.premise.trim(),
        criterion: input.criterion.trim(),
        falsificationRule:
          input.falsificationRule?.trim() ||
          "若实测结果偏离核心判据，按原话记录证伪原因与改进规则。",
      },
      verifier: {
        kind,
        expectedDirection:
          kind === "fred_us_cpi_dfii10"
            ? input.expectedDirection ?? "down"
            : undefined,
        targetMonth,
        eventDate,
        dataSourceLabel:
          input.dataSourceLabel?.trim() ||
          (kind === "fred_us_cpi_dfii10"
            ? `FRED 官方免费 CSV（锁窗：${targetMonth} CPIAUCNS ↔ ${eventDate} DFII10）`
            : kind === "cn_nbs_cpi_manual"
              ? "中国国家统计局（NBS）月度 CPI 公告"
              : "官方统计或公开市场数据（人工核对）"),
      },
      status: "pending",
      verificationHistory: [],
      userReflection: {
        mistakeCategory: "",
        lessonLearned: "",
      },
    };

    const next = [item, ...merged];
    await writeStoredRecords(next);
    return item;
  });
}

export async function runRecordVerification(opts: {
  id: string;
  forceRefresh?: boolean;
  targetMonth?: string;
  eventDate?: string;
  manualInput?: TrackRecordManualVerificationInput;
  notifyInbox?: boolean;
}): Promise<TrackRecordItem | null> {
  return enqueueWrite(async () => {
    const { merged } = await readMergedRecords();
    const idx = merged.findIndex((r) => r.id === opts.id);
    if (idx === -1) return null;

    const target = merged[idx];
    let result;

    if (opts.manualInput) {
      result = buildManualVerificationResult(opts.manualInput);
      if (opts.manualInput.numbers?.length) {
        result.snapshot.numbers = opts.manualInput.numbers.map(({ label, value, date, note }) => ({
          label,
          value,
          note: [date, note].filter(Boolean).join(" · ") || undefined,
        }));
      }
    } else if (target.verifier.kind === "fred_us_cpi_dfii10") {
      result = await verifyUsCpiVsDfii10Live({
        targetMonth: opts.targetMonth ?? target.verifier.targetMonth,
        eventDate: opts.eventDate ?? target.verifier.eventDate,
        expectedDirection: target.verifier.expectedDirection ?? "down",
        forceRefresh: opts.forceRefresh,
      });
    } else {
      result = {
        status: "insufficient_evidence" as TrackRecordVerdict,
        snapshot: {
          verifiedAt: new Date().toISOString(),
          source: target.verifier.dataSourceLabel,
          sourceUrls: [],
          frequencyAndUnit: "需按官方公告手工录入同口径实测值",
          asOfDate: new Date().toISOString().slice(0, 10),
          cacheMode: "manual" as const,
          premiseObserved: "尚未录入官方实测读数",
          outcomeObserved: "尚未录入资产/指标表现",
          numbers: [],
          verdictExplanation:
            "该条目未绑定可锁窗自动核验的 FRED 序列，请使用「官方人工核对」表单填写原件数据。",
          revisionNote: "严禁自动估算或补全非官方直连数据。",
          unverifiableReason: "该指标需结构化人工核对录入",
        },
      };
    }

    const { latest, history } = appendVerificationSnapshot(
      target,
      result.snapshot
    );

    // Strictly keep lockedStatement immutable & append verificationHistory!
    const updated: TrackRecordItem = {
      ...target,
      status: result.status,
      verification: latest,
      verificationHistory: history,
    };

    const next = [...merged];
    next[idx] = updated;
    await writeStoredRecords(next);

    const checkedDate = SHANGHAI_DATE.format(new Date(latest.verifiedAt));
    if (updated.briefingId && updated.watchId) {
      const prefix = updated.status === "premise_untriggered" ? "前提未触发：" : "";
      const reviewNote = truncateText(`[自动复查 ${checkedDate}] ${prefix}${latest.verdictExplanation}`, 200);
      try {
        await updateBriefingWatchItemStatus({
          briefingId: updated.briefingId,
          watchId: updated.watchId,
          status: WATCH_STATUS[updated.status],
          reviewNote,
        });
      } catch (err) {
        console.warn(`回访条目 ${updated.id} 的研报状态回写失败`, err);
      }
    }

    if (opts.notifyInbox && updated.status !== "pending") {
      try {
        await addInboxMessage({
          dedupeKey: `verify:${updated.id}:${checkedDate}:${updated.status}`,
          title: `[${VERDICT_LABEL[updated.status]}] ${updated.title}`,
          content: truncateText(latest.verdictExplanation, 400),
          source: "自动核验引擎",
          tag: "回访复核",
          priority: updated.status === "falsified" ? "important" : "normal",
          channel: "system",
        });
      } catch (err) {
        console.warn(`回访条目 ${updated.id} 的收件箱通知写入失败`, err);
      }
    }

    return updated;
  });
}

export async function patchTrackRecord(opts: {
  id: string;
  mistakeCategory?: MistakeCategory;
  lessonLearned?: string;
  manualVerification?: ManualVerificationInput;
}): Promise<TrackRecordItem | null> {
  return enqueueWrite(async () => {
    const { merged } = await readMergedRecords();
    const idx = merged.findIndex((r) => r.id === opts.id);
    if (idx === -1) return null;

    const current = merged[idx];
    let status = current.status;
    let verification = current.verification;
    let verificationHistory = current.verificationHistory;

    if (opts.manualVerification) {
      const built = buildManualVerificationResult(opts.manualVerification);
      const appended = appendVerificationSnapshot(current, built.snapshot);
      status = built.status;
      verification = appended.latest;
      verificationHistory = appended.history;
    }

    const updated: TrackRecordItem = {
      ...current,
      status,
      verification,
      verificationHistory,
      userReflection: {
        mistakeCategory:
          opts.mistakeCategory !== undefined
            ? opts.mistakeCategory
            : current.userReflection.mistakeCategory,
        lessonLearned:
          opts.lessonLearned !== undefined
            ? opts.lessonLearned
            : current.userReflection.lessonLearned,
        updatedAt:
          opts.mistakeCategory !== undefined || opts.lessonLearned !== undefined
            ? new Date().toISOString()
            : current.userReflection.updatedAt,
      },
    };

    const next = [...merged];
    next[idx] = updated;
    await writeStoredRecords(next);
    return updated;
  });
}

export async function deleteTrackRecord(id: string): Promise<boolean> {
  return enqueueWrite(async () => {
    const stored = await readStoredRecords();
    const target = stored.find((r) => r.id === id);
    if (!target || target.origin === "builtin_demo") {
      return false;
    }
    const next = stored.filter((r) => r.id !== id);
    await writeStoredRecords(next);
    return true;
  });
}
