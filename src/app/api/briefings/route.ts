import { NextRequest, NextResponse } from "next/server";
import {
  listBriefings,
  upsertBriefing,
  validateBriefingPayload,
} from "@/lib/briefings-store";
import { syncBriefingChapterToCurriculum } from "@/lib/curriculum-store";
import { addInboxMessage, getStorageMode } from "@/lib/inbox-store";
import { syncBriefingIndustryInsights } from "@/lib/industry-atlas-store";
import { syncBriefingWatchItemsToTrackRecord } from "@/lib/track-record-store";
import type { DailyBriefing } from "@/lib/types";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET;
  if (!secret) return true;

  const headerSecret =
    request.headers.get("x-briefing-secret") ||
    request.headers.get("x-webhook-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const querySecret = new URL(request.url).searchParams.get("secret");

  return headerSecret === secret || querySecret === secret;
}

function summarizeBriefing(b: DailyBriefing) {
  return {
    schemaVersion: b.schemaVersion,
    id: b.id,
    editionDate: b.editionDate,
    timeZone: b.timeZone,
    cutoffAt: b.cutoffAt,
    revision: b.revision,
    status: b.status,
    headline: b.headline,
    subtitle: b.subtitle,
    topic: b.topic,
    regions: b.regions,
    assets: b.assets,
    readingMinutes: b.readingMinutes,
    editorialOpenQuestion: b.editorialOpenQuestion,
    primerChapterKey: b.primerChapter?.chapterKey,
    primerChapterTitle: b.primerChapter?.title,
    evidenceCount: b.evidence.length,
    evidence: b.evidence.map((ev) => ({
      id: ev.id,
      title: ev.title,
      source: ev.source,
      url: ev.url,
      publishedAt: ev.publishedAt,
      region: ev.region,
      kind: ev.kind,
      period: ev.period,
      excerpt: ev.excerpt.slice(0, 120),
    })),
    verifiedFacts: b.verifiedFacts,
    viewsSummary: b.views.map((v) => ({
      modelId: v.modelId,
      modelLabel: v.modelLabel,
      role: v.role,
      headlineThesis: v.headlineThesis,
    })),
    divergenceCount: b.divergences.length,
    leadDivergence: b.divergences[0]
      ? {
          id: b.divergences[0].id,
          dimension: b.divergences[0].dimension,
          verdict: b.divergences[0].verdict,
          verdictLabel: b.divergences[0].verdictLabel,
          checkBy: b.divergences[0].checkBy,
        }
      : null,
    watchListCount: b.watchList.length,
    primerChapterSummary: b.primerChapter
      ? {
          id: b.primerChapter.id,
          chapterKey: b.primerChapter.chapterKey,
          chapterNumber: b.primerChapter.chapterNumber,
          topicId: b.primerChapter.topicId,
          topicLabel: b.primerChapter.topicLabel,
          reuseMode: b.primerChapter.reuseMode,
          title: b.primerChapter.title,
          subtitle: b.primerChapter.subtitle,
          readingMinutes: b.primerChapter.readingMinutes,
          sectionCount: b.primerChapter.sections.length,
          termCount: b.primerChapter.terms.length,
          review: b.primerChapter.review,
        }
      : null,
    legacyPrimerCount: b.economicsPrimer?.length ?? 0,
    technicalSummary: (b.technicalAnalysis ?? []).map((t) => ({
      symbol: t.symbol,
      name: t.name,
      market: t.market,
      asOfDate: t.asOfDate,
      close: t.close,
      change1dPct: t.change1dPct,
      change5dPct: t.change5dPct,
    })),
    hasTechnicalSpotlight: Boolean(b.technicalSpotlight),
    publishedAt: b.publishedAt,
  };
}

export async function GET(request: NextRequest) {
  const briefings = await listBriefings();
  const mode = new URL(request.url).searchParams.get("mode");

  if (mode === "summary") {
    const summaries = briefings.map(summarizeBriefing);
    return NextResponse.json(
      {
        mode: "summary",
        briefings: summaries,
        latestId: summaries[0]?.id ?? null,
        storageMode: getStorageMode(),
        secretRequired: Boolean(
          process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET
        ),
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  return NextResponse.json(
    {
      briefings,
      latest: briefings[0] ?? null,
      storageMode: getStorageMode(),
      secretRequired: Boolean(
        process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET
      ),
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "研报发布密钥校验失败，请检查 x-briefing-secret 或 x-webhook-secret" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as unknown;
    const validated = validateBriefingPayload(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const result = await upsertBriefing(validated.briefing);

    const b = result.briefing;
    const modelSummary = b.views.map((v) => v.modelLabel).join(" + ") || "事实版";

    const syncWarnings: string[] = [];
    const standingSyncs = Promise.allSettled([
      syncBriefingChapterToCurriculum(b),
      syncBriefingWatchItemsToTrackRecord(b),
    ]);
    try {
      await syncBriefingIndustryInsights(result.briefing);
    } catch (err) {
      syncWarnings.push(
        `产业图谱同步失败：${err instanceof Error ? err.message : String(err)}`
      );
    }
    const [curriculumRes, trackRes] = await standingSyncs;
    if (curriculumRes.status === "rejected") {
      syncWarnings.push(
        `常设课程章同步失败：${curriculumRes.reason instanceof Error ? curriculumRes.reason.message : String(curriculumRes.reason)}`
      );
    }
    if (trackRes.status === "rejected") {
      syncWarnings.push(
        `回访观察清单同步失败：${trackRes.reason instanceof Error ? trackRes.reason.message : String(trackRes.reason)}`
      );
    }

    // Idempotent inbox delivery: never duplicates on retry, never misses if first write failed
    try {
      await addInboxMessage({
        dedupeKey: `pub:briefing:${b.id}`,
        title: `[晨报上线] ${b.editionDate} · ${b.headline}`,
        content: `${b.subtitle || b.headline}\n\n本期由 ${modelSummary} 联合拆解，含 ${b.verifiedFacts.length} 条可溯源事实、${b.divergences.length} 处核心分歧与 1 道进阶思考题。`,
        source: "双 AI 财经研报引擎",
        tag: b.topic,
        priority: "important",
        channel: "webhook",
      });
    } catch (err) {
      syncWarnings.push(
        `收件箱晨报通知写入失败：${err instanceof Error ? err.message : String(err)}`
      );
    }

    if (b.technicalSpotlight) {
      const sp = b.technicalSpotlight;
      try {
        await addInboxMessage({
          dedupeKey: `pub:techspot:${b.id}:${sp.symbol}:${sp.timeframe}`,
          title: `[盘面盲测邀请] ${sp.name}（${sp.timeframe}）· ${sp.triggerLabel}`,
          content: `今日双 AI 盘面复盘特写已就绪：${sp.name}（${sp.symbol}）在 ${sp.timeframe} 周期触发「${sp.triggerLabel} @ ${sp.triggerPrice}」。\n\n为防剧透，这里不提前公布结论——请进入「技析」板块先看高周期背景并完成逐根盲测，再对照 Gemini 与 GPT 的关键分歧！`,
          source: "双 AI 盘面复盘引擎",
          tag: "盘面复盘",
          priority: "important",
          channel: "webhook",
        });
      } catch (err) {
        syncWarnings.push(
          `收件箱盘面通知写入失败：${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return NextResponse.json(
      {
        ok: true,
        action: result.action,
        briefing: result.briefing,
        syncWarnings,
      },
      { status: result.action === "created" ? 201 : 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "请发送合法的 JSON 研报数据" },
      { status: 400 }
    );
  }
}
