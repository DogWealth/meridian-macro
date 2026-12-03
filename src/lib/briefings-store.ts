import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { INDUSTRY_IDS } from "./types";
import type {
  BriefingBottomLine,
  BriefingIndustryDeepNote,
  BriefingIndustryRipple,
  BriefingULoop,
  DailyBriefing,
  IndustryId,
  PrimerChapter,
  StorageMode,
  WatchStatus,
} from "./types";
import { getStorageMode } from "./inbox-store";

const REDIS_KEY = "dailydesk:briefings:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "briefings.json");
const MAX_BRIEFINGS = 120;

const globalStore = globalThis as unknown as {
  __dailyDeskBriefings?: DailyBriefing[];
  __dailyDeskBriefingWriteChain?: Promise<void>;
};

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const base = globalStore.__dailyDeskBriefingWriteChain ?? Promise.resolve();
  const next = base.then(task, task);
  globalStore.__dailyDeskBriefingWriteChain = next.then(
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

function sortBriefings(items: DailyBriefing[]): DailyBriefing[] {
  return [...items].sort((a, b) => {
    const dateDiff = b.editionDate.localeCompare(a.editionDate);
    if (dateDiff !== 0) return dateDiff;
    return (
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  });
}

async function readBriefings(): Promise<DailyBriefing[]> {
  const mode: StorageMode = getStorageMode();

  if (mode === "upstash-redis") {
    try {
      const raw = await redisRequest(["GET", REDIS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return sortBriefings(JSON.parse(raw) as DailyBriefing[]);
      }
      return [];
    } catch {
      return sortBriefings(globalStore.__dailyDeskBriefings ?? []);
    }
  }

  if (mode === "local-file") {
    try {
      const content = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
      return sortBriefings(JSON.parse(content) as DailyBriefing[]);
    } catch {
      return [];
    }
  }

  return sortBriefings(globalStore.__dailyDeskBriefings ?? []);
}

async function writeBriefings(items: DailyBriefing[]): Promise<void> {
  const sorted = sortBriefings(items).slice(0, MAX_BRIEFINGS);
  const mode: StorageMode = getStorageMode();

  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(sorted)]);
    return;
  }

  if (mode === "local-file") {
    await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
    await fs.writeFile(
      LOCAL_FILE_PATH,
      JSON.stringify(sorted, null, 2),
      "utf-8"
    );
    return;
  }

  globalStore.__dailyDeskBriefings = sorted;
}

export async function listBriefings(): Promise<DailyBriefing[]> {
  return readBriefings();
}

export async function getLatestBriefing(): Promise<DailyBriefing | null> {
  const items = await readBriefings();
  return items[0] ?? null;
}

export async function getBriefingById(
  id: string
): Promise<DailyBriefing | null> {
  const items = await readBriefings();
  return items.find((b) => b.id === id) ?? null;
}

export async function updateBriefingWatchItemStatus(input: {
  briefingId: string;
  watchId: string;
  status: WatchStatus;
  reviewNote?: string;
}): Promise<boolean> {
  return enqueueWrite(async () => {
    const briefings = await readBriefings();
    const index = briefings.findIndex((briefing) => briefing.id === input.briefingId);
    const briefing = briefings[index];
    const watchIndex = briefing?.watchList?.findIndex((watch) => watch.id === input.watchId) ?? -1;
    if (watchIndex === -1) return false;

    const watchList = [...briefing.watchList];
    watchList[watchIndex] = { ...watchList[watchIndex], status: input.status };
    if (input.reviewNote !== undefined) {
      watchList[watchIndex].reviewNote = input.reviewNote;
    }
    briefings[index] = { ...briefing, watchList };
    await writeBriefings(briefings);
    return true;
  });
}

const industryIds = new Set<unknown>(INDUSTRY_IDS);

function isIndustryId(value: unknown): value is IndustryId {
  return industryIds.has(value);
}

function trimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeEvidenceIds(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.map(trimmedString).filter(Boolean) : undefined;
}

export function normalizeIndustryRipples(
  value: unknown
): BriefingIndustryRipple[] | undefined {
  if (!Array.isArray(value)) return undefined;

  return value.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Record<string, unknown>;
    const { triggerIndustryId } = raw;
    const id = trimmedString(raw.id);
    const triggerLabel = trimmedString(raw.triggerLabel);
    const physicalMechanism = trimmedString(raw.physicalMechanism);
    const affectedSummary = trimmedString(raw.affectedSummary);
    const financialReadout = trimmedString(raw.financialReadout);
    if (
      !isIndustryId(triggerIndustryId) || !id || !triggerLabel ||
      !physicalMechanism || !affectedSummary || !financialReadout
    ) {
      return [];
    }

    return [{
      id,
      triggerIndustryId,
      triggerLabel,
      physicalMechanism,
      affectedIndustryIds: Array.isArray(raw.affectedIndustryIds)
        ? [...new Set(raw.affectedIndustryIds.filter(isIndustryId))]
        : [],
      affectedSummary,
      financialReadout,
      evidenceIds: normalizeEvidenceIds(raw.evidenceIds),
    }];
  });
}

export function normalizeIndustryDeepNotes(
  value: unknown
): BriefingIndustryDeepNote[] | undefined {
  if (!Array.isArray(value)) return undefined;

  return value.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Record<string, unknown>;
    const { industryId } = raw;
    const headline = trimmedString(raw.headline);
    const physicalSignal = trimmedString(raw.physicalSignal);
    const deepMechanism = trimmedString(raw.deepMechanism);
    const crossIndustryImpact = trimmedString(raw.crossIndustryImpact);
    if (
      !isIndustryId(industryId) || !headline || !physicalSignal ||
      !deepMechanism || !crossIndustryImpact
    ) {
      return [];
    }

    return [{
      industryId,
      headline,
      physicalSignal,
      deepMechanism,
      crossIndustryImpact,
      dataSnapshot: trimmedString(raw.dataSnapshot) || undefined,
      evidenceIds: normalizeEvidenceIds(raw.evidenceIds),
    }];
  });
}

export function validateBriefingPayload(
  raw: unknown
): { ok: true; briefing: DailyBriefing } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "请求体必须是 JSON 对象" };
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const editionDate =
    typeof obj.editionDate === "string" ? obj.editionDate.trim() : "";
  const headline = typeof obj.headline === "string" ? obj.headline.trim() : "";

  if (!id || !editionDate || !headline) {
    return { ok: false, error: "缺少必填字段：id、editionDate 或 headline" };
  }

  const evidence = Array.isArray(obj.evidence) ? obj.evidence : [];
  const evidenceIds = new Set(
    evidence
      .map((e) =>
        e && typeof e === "object" && "id" in e ? String((e as { id: unknown }).id) : ""
      )
      .filter(Boolean)
  );

  const verifiedFacts = Array.isArray(obj.verifiedFacts)
    ? obj.verifiedFacts
    : [];
  for (const fact of verifiedFacts) {
    if (fact && typeof fact === "object" && Array.isArray((fact as { evidenceIds?: unknown[] }).evidenceIds)) {
      for (const eid of (fact as { evidenceIds: string[] }).evidenceIds) {
        if (evidenceIds.size > 0 && !evidenceIds.has(eid)) {
          return {
            ok: false,
            error: `verifiedFacts 引用了不存在的证据 ID：${eid}`,
          };
        }
      }
    }
  }

  const rawPrimerChapter =
    obj.primerChapter && typeof obj.primerChapter === "object"
      ? (obj.primerChapter as Record<string, unknown>)
      : null;

  let primerChapter: PrimerChapter | undefined;
  if (rawPrimerChapter) {
    const chId =
      typeof rawPrimerChapter.id === "string" ? rawPrimerChapter.id.trim() : "";
    const chTitle =
      typeof rawPrimerChapter.title === "string"
        ? rawPrimerChapter.title.trim()
        : "";
    const chSections = Array.isArray(rawPrimerChapter.sections)
      ? rawPrimerChapter.sections
      : [];
    if (!chId || !chTitle || chSections.length === 0) {
      return {
        ok: false,
        error: "primerChapter 缺少必填字段：id、title 或非空 sections",
      };
    }
    primerChapter = rawPrimerChapter as unknown as PrimerChapter;
  }

  let uLoop: BriefingULoop | undefined;
  if (obj.uLoop && typeof obj.uLoop === "object") {
    const rawU = obj.uLoop as Record<string, unknown>;
    const asRec = (v: unknown): Record<string, unknown> | null =>
      v && typeof v === "object" ? (v as Record<string, unknown>) : null;
    const asStr = (v: unknown): string =>
      typeof v === "string" ? v.trim() : "";

    const s1 = asRec(rawU.step1Move);
    const s2 = asRec(rawU.step2CompanyIndustry);
    const s3 = asRec(rawU.step3WorldCause);
    const s4 = asRec(rawU.step4NextCause);
    const s5 = asRec(rawU.step5ForwardImpact);
    const s6 = asRec(rawU.step6CheckChain);

    if (s1 && s2 && s3 && s4 && s5 && s6) {
      const step1Summary = asStr(s1.summary);
      const step2Summary = asStr(s2.summary);
      const step3Summary = asStr(s3.summary);
      const step4Summary = asStr(s4.summary);
      const step5Industry = asStr(s5.industry);
      const step5Company = asStr(s5.company);
      const step5Market = asStr(s5.market);
      const step6Summary = asStr(s6.summary);

      if (step1Summary && step2Summary && step3Summary && step4Summary) {
        const rawIndustryId = asStr(s2.industryId);
        const validIndustryId = INDUSTRY_IDS.includes(rawIndustryId as IndustryId)
          ? (rawIndustryId as IndustryId)
          : undefined;

        uLoop = {
          step1Move: {
            summary: step1Summary,
            anchors: Array.isArray(s1.anchors)
              ? s1.anchors
                  .map((a) => {
                    const rec = asRec(a);
                    if (!rec) return null;
                    const label = asStr(rec.label);
                    const value = asStr(rec.value);
                    if (!label || !value) return null;
                    return {
                      label,
                      value,
                      note: asStr(rec.note) || undefined,
                      evidenceId: asStr(rec.evidenceId) || undefined,
                    };
                  })
                  .filter((x): x is NonNullable<typeof x> => x !== null)
                  .slice(0, 4)
              : [],
          },
          step2CompanyIndustry: {
            summary: step2Summary,
            industryId: validIndustryId,
            industryLabel: asStr(s2.industryLabel) || undefined,
            companies: Array.isArray(s2.companies)
              ? s2.companies
                  .map((c) => {
                    const rec = asRec(c);
                    if (!rec) return null;
                    const ticker = asStr(rec.ticker).toUpperCase();
                    const name = asStr(rec.name);
                    const whyItMoves = asStr(rec.whyItMoves);
                    if (!ticker || !name) return null;
                    return { ticker, name, whyItMoves };
                  })
                  .filter((x): x is NonNullable<typeof x> => x !== null)
                  .slice(0, 4)
              : [],
          },
          step3WorldCause: {
            summary: step3Summary,
            mechanismLabel: asStr(s3.mechanismLabel) || "世界底层传导规律",
            chapterKey: asStr(s3.chapterKey) || undefined,
          },
          step4NextCause: {
            horizon: asStr(s4.horizon) || "未来 1–6 个月",
            summary: step4Summary,
            geminiPath: asStr(s4.geminiPath) || undefined,
            gptPath: asStr(s4.gptPath) || undefined,
          },
          step5ForwardImpact: {
            industry: step5Industry,
            company: step5Company,
            market: step5Market,
          },
          step6CheckChain: {
            summary: step6Summary || "等待后续数据与季报揭晓结果。",
            watchIds: Array.isArray(s6.watchIds)
              ? s6.watchIds.map((w) => asStr(w)).filter(Boolean)
              : undefined,
          },
        };
      }
    }
  }

  let bottomLine: BriefingBottomLine | undefined;
  if (obj.bottomLine && typeof obj.bottomLine === "object") {
    const rawBl = obj.bottomLine as Record<string, unknown>;
    const verdictHeadline =
      typeof rawBl.verdictHeadline === "string" ? rawBl.verdictHeadline.trim() : "";
    const baseCaseLabel =
      typeof rawBl.baseCaseLabel === "string" ? rawBl.baseCaseLabel.trim() : "";
    const hardDataProof = Array.isArray(rawBl.hardDataProof)
      ? rawBl.hardDataProof
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
      : [];
    const flipCondition =
      typeof rawBl.flipCondition === "string" ? rawBl.flipCondition.trim() : "";
    const rawPlaybook =
      rawBl.reusablePlaybook && typeof rawBl.reusablePlaybook === "object"
        ? (rawBl.reusablePlaybook as Record<string, unknown>)
        : null;
    const pbTitle =
      rawPlaybook && typeof rawPlaybook.title === "string" ? rawPlaybook.title.trim() : "";
    const pbRule =
      rawPlaybook && typeof rawPlaybook.rule === "string" ? rawPlaybook.rule.trim() : "";
    const pbNext =
      rawPlaybook && typeof rawPlaybook.howToUseNextTime === "string"
        ? rawPlaybook.howToUseNextTime.trim()
        : "";
    if (verdictHeadline && baseCaseLabel && hardDataProof.length > 0 && flipCondition && pbTitle && pbRule) {
      bottomLine = {
        verdictHeadline,
        baseCaseLabel,
        hardDataProof,
        flipCondition,
        reusablePlaybook: {
          title: pbTitle,
          rule: pbRule,
          howToUseNextTime: pbNext,
        },
      };
    }
  }

  const nowIso = new Date().toISOString();
  const briefing: DailyBriefing = {
    schemaVersion: 1,
    id,
    editionDate,
    timeZone:
      typeof obj.timeZone === "string" && obj.timeZone.trim()
        ? obj.timeZone.trim()
        : "Asia/Shanghai",
    cutoffAt:
      typeof obj.cutoffAt === "string" && obj.cutoffAt.trim()
        ? obj.cutoffAt.trim()
        : nowIso,
    revision:
      typeof obj.revision === "number" && Number.isFinite(obj.revision) && obj.revision >= 1
        ? Math.floor(obj.revision)
        : 1,
    status:
      obj.status === "dual_model" ||
      obj.status === "single_model" ||
      obj.status === "facts_only" ||
      obj.status === "delayed"
        ? obj.status
        : "dual_model",
    headline,
    subtitle: typeof obj.subtitle === "string" ? obj.subtitle.trim() : "",
    topic:
      obj.topic === "增长与通胀" ||
      obj.topic === "货币与利率" ||
      obj.topic === "财政与贸易" ||
      obj.topic === "产业与企业" ||
      obj.topic === "市场与资产" ||
      obj.topic === "自定义"
        ? obj.topic
        : "市场与资产",
    regions: Array.isArray(obj.regions) && obj.regions.length > 0
      ? (obj.regions as DailyBriefing["regions"])
      : ["US", "CN"],
    assets: Array.isArray(obj.assets)
      ? obj.assets.map((a) => String(a))
      : [],
    readingMinutes:
      typeof obj.readingMinutes === "number" && obj.readingMinutes > 0
        ? obj.readingMinutes
        : 10,
    evidence: evidence as DailyBriefing["evidence"],
    verifiedFacts: verifiedFacts as DailyBriefing["verifiedFacts"],
    transmissionChain: Array.isArray(obj.transmissionChain)
      ? (obj.transmissionChain as Array<Record<string, unknown>>).map((item, idx) => {
          const title = typeof item?.title === "string" ? item.title.trim() : "";
          const mechanism = typeof item?.mechanism === "string" ? item.mechanism.trim() : "";
          const actor =
            typeof item?.actor === "string" && item.actor.trim()
              ? item.actor.trim()
              : title || `传导路径 ${idx + 1}`;
          const action =
            typeof item?.action === "string" && item.action.trim()
              ? item.action.trim()
              : title || mechanism;
          const variable =
            typeof item?.variable === "string" && item.variable.trim()
              ? item.variable.trim()
              : mechanism || title;
          return {
            ...(item as unknown as DailyBriefing["transmissionChain"][number]),
            actor,
            action,
            variable,
            assetImpact: typeof item?.assetImpact === "string" ? item.assetImpact.trim() : "",
            condition: typeof item?.condition === "string" ? item.condition.trim() : "",
          };
        })
      : [],
    views: Array.isArray(obj.views)
      ? (obj.views as DailyBriefing["views"])
      : [],
    consensus: Array.isArray(obj.consensus)
      ? obj.consensus.map((c) => String(c))
      : [],
    divergences: Array.isArray(obj.divergences)
      ? (obj.divergences as DailyBriefing["divergences"])
      : [],
    flashes: Array.isArray(obj.flashes)
      ? (obj.flashes as DailyBriefing["flashes"]).slice(0, 4)
      : [],
    concept:
      obj.concept && typeof obj.concept === "object"
        ? (obj.concept as DailyBriefing["concept"])
        : primerChapter
          ? undefined
          : {
              id: `concept-${editionDate}`,
              term: "宏观传导机制",
              oneLiner: "核心宏观变量变化如何通过预期与现金流传导至资产定价。",
              mechanism: "",
              todayExample: "",
              commonTrap: "",
            },
    drill:
      obj.drill && typeof obj.drill === "object"
        ? (obj.drill as DailyBriefing["drill"])
        : {
            question: "结合本期数据，哪一个假设如果被证伪，会最先改变市场定价方向？",
            hint: "关注预期差与边际变化。",
            referenceAnswer: "",
            keyTakeaway: "",
          },
    watchList: Array.isArray(obj.watchList)
      ? (obj.watchList as DailyBriefing["watchList"])
      : [],
    editorialOpenQuestion:
      typeof obj.editorialOpenQuestion === "string" &&
      obj.editorialOpenQuestion.trim()
        ? obj.editorialOpenQuestion.trim()
        : undefined,
    uLoop,
    bottomLine,
    primerChapter,
    economicsPrimer: Array.isArray(obj.economicsPrimer)
      ? (obj.economicsPrimer as DailyBriefing["economicsPrimer"])
      : undefined,
    technicalAnalysis: Array.isArray(obj.technicalAnalysis)
      ? (obj.technicalAnalysis as DailyBriefing["technicalAnalysis"])
      : undefined,
    technicalSpotlight:
      obj.technicalSpotlight && typeof obj.technicalSpotlight === "object"
        ? (obj.technicalSpotlight as DailyBriefing["technicalSpotlight"])
        : undefined,
    industryRipples: normalizeIndustryRipples(obj.industryRipples),
    industryDeepNotes: normalizeIndustryDeepNotes(obj.industryDeepNotes),
    publishedAt:
      typeof obj.publishedAt === "string" && obj.publishedAt.trim()
        ? obj.publishedAt.trim()
        : nowIso,
  };

  return { ok: true, briefing };
}

function computeBriefingDigest(b: DailyBriefing): string {
  const { publishedAt: _p, revision: _r, ...content } = b;
  void _p;
  void _r;
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(content))
    .digest("hex");
}

export async function upsertBriefing(
  incoming: DailyBriefing
): Promise<{ briefing: DailyBriefing; action: "created" | "updated" | "unchanged" }> {
  return enqueueWrite(async () => {
    const existing = await readBriefings();
    const idx = existing.findIndex((b) => b.id === incoming.id);

    if (idx === -1) {
      await writeBriefings([incoming, ...existing]);
      return { briefing: incoming, action: "created" };
    }

    const current = existing[idx];
    const currentDigest = computeBriefingDigest(current);
    const incomingDigest = computeBriefingDigest(incoming);

    if (currentDigest === incomingDigest && current.revision === incoming.revision) {
      return { briefing: current, action: "unchanged" };
    }

    const nextRevision =
      currentDigest !== incomingDigest
        ? Math.max(incoming.revision, current.revision + 1)
        : Math.max(incoming.revision, current.revision);

    const next = [...existing];
    next[idx] = {
      ...incoming,
      revision: nextRevision,
    };
    await writeBriefings(next);
    return { briefing: next[idx], action: "updated" };
  });
}

export async function deleteBriefing(id: string): Promise<boolean> {
  return enqueueWrite(async () => {
    const existing = await readBriefings();
    const next = existing.filter((b) => b.id !== id);
    if (next.length === existing.length) return false;
    await writeBriefings(next);
    return true;
  });
}
