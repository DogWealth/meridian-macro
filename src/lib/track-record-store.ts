import fs from "fs/promises";
import path from "path";
import type { DailyBriefing, StorageMode } from "./types";
import { listBriefings } from "./briefings-store";
import { getStorageMode } from "./inbox-store";
import {
  buildManualVerificationResult,
  verifyUsCpiVsDfii10Live,
  type MacroVerificationSnapshot,
  type ManualVerificationInput,
  type TrackRecordVerdict,
} from "./macro-verifier";

export type TrackRecordOrigin =
  | "builtin_demo"
  | "briefing_watch"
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
  };
  status: TrackRecordVerdict;
  verification?: MacroVerificationSnapshot;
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
  };
  storageMode: StorageMode;
}

const BUILTIN_DEMO_RECORD: TrackRecordItem = {
  id: "tr:demo:us-cpi-dfii10",
  origin: "builtin_demo",
  chapterKey: "inflation-slowdown-real-rates",
  title: "美国 CPI 同比放缓后，10Y 实际利率（DFII10）是否必然下行？",
  lockedAt: "2026-11-28T09:00:00+08:00",
  dueDate: "随时可一键拉取 FRED 最新月度 CPIAUCNS + 日度 DFII10 核验",
  lockedStatement: {
    hypothesis:
      "检验市场常见朴素假设：当美国 CPI 同比相对上月放缓时，10 年期 TIPS 实际利率（DFII10）在最近观测窗口内会同步下行。",
    premise:
      "FRED 未季调指数 CPIAUCNS 复算的最新月度 CPI 同比增速低于前一个月（同比变动 < -0.02 个百分点）。",
    criterion:
      "在观测窗口内，FRED 10 年期实际利率 DFII10 相对前一有效交易日下行（变动 ≤ -1 bp）。",
    falsificationRule:
      "若 CPI 同比放缓前提成立，但 DFII10 反而上行或走平（受基数效应、预期差偏鹰、名义利率滞后或国债供给约束），则该朴素推论被证伪。",
  },
  verifier: {
    kind: "fred_us_cpi_dfii10",
    expectedDirection: "down",
    dataSourceLabel: "FRED 官方免费 CSV（CPIAUCNS 月度 + DFII10 日度）",
  },
  status: "pending",
  userReflection: {
    mistakeCategory: "",
    lessonLearned: "",
  },
};

const REDIS_KEY = "dailydesk:track-record:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "track-record.json");

const globalTrackRecord = globalThis as unknown as {
  __dailyDeskTrackRecord?: TrackRecordItem[];
};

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
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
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

function convertBriefingWatchItems(briefing: DailyBriefing): TrackRecordItem[] {
  return (briefing.watchList ?? []).map((w) => {
    const id = `tr:briefing:${briefing.id}:${w.id}`;
    const isCnCpi = /中国.*CPI|国家统计局/i.test(
      `${w.indicator} ${w.dataSource ?? ""}`
    );
    return {
      id,
      origin: "briefing_watch",
      briefingId: briefing.id,
      editionDate: briefing.editionDate,
      watchId: w.id,
      chapterKey: briefing.primerChapter?.chapterKey,
      title: `${briefing.editionDate} · ${w.indicator}`,
      lockedAt: briefing.publishedAt || `${briefing.editionDate}T09:00:00+08:00`,
      dueDate: w.dueDate,
      lockedStatement: {
        hypothesis: `源自《${briefing.editionDate}》研报：${briefing.headline}`,
        premise: w.triggerCondition,
        criterion: w.implication,
        falsificationRule:
          "按原定复查窗口核对同口径指标，若触发反方向情景或前提未发生，严格按原话修正判断而非事后改口。",
      },
      verifier: {
        kind: isCnCpi ? "cn_nbs_cpi_manual" : "manual_rule",
        dataSourceLabel:
          w.dataSource ||
          (isCnCpi
            ? "中国国家统计局月度 CPI 官方公告（结构化人工核对）"
            : "研报指定跨市场官方/行情数据源（结构化人工核对）"),
      },
      status: w.status as TrackRecordVerdict,
      userReflection: {
        mistakeCategory: "",
        lessonLearned: w.reviewNote || "",
      },
    };
  });
}

function mergeRecords(
  stored: TrackRecordItem[],
  briefings: DailyBriefing[]
): { merged: TrackRecordItem[]; changed: boolean } {
  const byId = new Map<string, TrackRecordItem>();

  // 1. Seed existing persisted records first so verified states & user reflections are never overwritten
  for (const r of stored) {
    byId.set(r.id, r);
  }

  // 2. Ensure built-in FRED verifiable demo record exists
  if (!byId.has(BUILTIN_DEMO_RECORD.id)) {
    byId.set(BUILTIN_DEMO_RECORD.id, BUILTIN_DEMO_RECORD);
  }

  // 3. Auto-collect every watchList item from briefings
  for (const b of briefings) {
    for (const item of convertBriefingWatchItems(b)) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) => {
    // Keep builtin live FRED demo at top for immediate verification, then newest lockedAt
    if (a.origin === "builtin_demo" && b.origin !== "builtin_demo") return -1;
    if (b.origin === "builtin_demo" && a.origin !== "builtin_demo") return 1;
    return b.lockedAt.localeCompare(a.lockedAt);
  });

  const changed = JSON.stringify(stored) !== JSON.stringify(merged);
  return { merged, changed };
}

function computeStats(records: TrackRecordItem[]): TrackRecordDataset["stats"] {
  let pending = 0;
  let confirmed = 0;
  let falsified = 0;
  let premiseUntriggered = 0;
  let insufficientEvidence = 0;

  for (const r of records) {
    if (r.status === "pending") pending++;
    else if (r.status === "confirmed") confirmed++;
    else if (r.status === "falsified") falsified++;
    else if (r.status === "premise_untriggered") premiseUntriggered++;
    else if (r.status === "insufficient_evidence") insufficientEvidence++;
  }

  return {
    total: records.length,
    pending,
    confirmed,
    falsified,
    premiseUntriggered,
    insufficientEvidence,
  };
}

export async function listTrackRecords(): Promise<TrackRecordDataset> {
  const [stored, briefings] = await Promise.all([
    readStoredRecords(),
    listBriefings(),
  ]);

  const { merged, changed } = mergeRecords(stored, briefings);
  if (changed) {
    await writeStoredRecords(merged).catch(() => {});
  }

  return {
    records: merged,
    stats: computeStats(merged),
    storageMode: getStorageMode(),
  };
}

export async function syncBriefingWatchItemsToTrackRecord(
  briefing: DailyBriefing
): Promise<void> {
  if (!briefing.watchList || briefing.watchList.length === 0) return;
  const stored = await readStoredRecords();
  const { merged, changed } = mergeRecords(stored, [briefing]);
  if (changed) {
    await writeStoredRecords(merged);
  }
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
  const dataset = await listTrackRecords();
  const nowIso = new Date().toISOString();
  const kind: TrackRecordVerifierKind = input.verifierKind ?? "manual_rule";

  const item: TrackRecordItem = {
    id: `tr:user:${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    origin: "user_manual",
    chapterKey: input.chapterKey?.trim() || undefined,
    title: input.title.trim(),
    lockedAt: nowIso,
    dueDate: input.dueDate.trim() || "待定复查窗口",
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
      targetMonth: input.targetMonth?.trim() || undefined,
      eventDate: input.eventDate?.trim() || undefined,
      dataSourceLabel:
        input.dataSourceLabel?.trim() ||
        (kind === "fred_us_cpi_dfii10"
          ? "FRED 官方免费 CSV（CPIAUCNS + DFII10）"
          : kind === "cn_nbs_cpi_manual"
            ? "中国国家统计局（NBS）月度 CPI 公告"
            : "官方统计或公开市场数据（人工核对）"),
    },
    status: "pending",
    userReflection: {
      mistakeCategory: "",
      lessonLearned: "",
    },
  };

  const next = [item, ...dataset.records];
  await writeStoredRecords(next);
  return item;
}

export async function runRecordVerification(opts: {
  id: string;
  forceRefresh?: boolean;
  targetMonth?: string;
  eventDate?: string;
  manualInput?: ManualVerificationInput;
}): Promise<TrackRecordItem | null> {
  const dataset = await listTrackRecords();
  const idx = dataset.records.findIndex((r) => r.id === opts.id);
  if (idx === -1) return null;

  const target = dataset.records[idx];
  let result;

  if (opts.manualInput) {
    result = buildManualVerificationResult(opts.manualInput);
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
          "该条目未绑定自动 FRED 序列（如中国国家统计局 CPI 或跨市场综合条件），请使用下方「录入官方实测核对」表单填写原件数据。",
        revisionNote: "严禁自动估算或补全非官方直连数据。",
        unverifiableReason: "该指标需结构化人工核对录入",
      },
    };
  }

  // Strictly keep lockedStatement immutable!
  const updated: TrackRecordItem = {
    ...target,
    status: result.status,
    verification: result.snapshot,
  };

  const next = [...dataset.records];
  next[idx] = updated;
  await writeStoredRecords(next);
  return updated;
}

export async function patchTrackRecord(opts: {
  id: string;
  mistakeCategory?: MistakeCategory;
  lessonLearned?: string;
  manualVerification?: ManualVerificationInput;
}): Promise<TrackRecordItem | null> {
  const dataset = await listTrackRecords();
  const idx = dataset.records.findIndex((r) => r.id === opts.id);
  if (idx === -1) return null;

  const current = dataset.records[idx];
  let status = current.status;
  let verification = current.verification;

  if (opts.manualVerification) {
    const built = buildManualVerificationResult(opts.manualVerification);
    status = built.status;
    verification = built.snapshot;
  }

  const updated: TrackRecordItem = {
    ...current,
    status,
    verification,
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

  const next = [...dataset.records];
  next[idx] = updated;
  await writeStoredRecords(next);
  return updated;
}
