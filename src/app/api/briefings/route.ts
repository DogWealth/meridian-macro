import { NextRequest, NextResponse } from "next/server";
import {
  listBriefings,
  upsertBriefing,
  validateBriefingPayload,
} from "@/lib/briefings-store";
import { addInboxMessage, getStorageMode } from "@/lib/inbox-store";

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

export async function GET() {
  const briefings = await listBriefings();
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

    // Idempotent inbox delivery: never duplicates on retry, never misses if first write failed
    await addInboxMessage({
      dedupeKey: `pub:briefing:${b.id}`,
      title: `[晨报上线] ${b.editionDate} · ${b.headline}`,
      content: `${b.subtitle || b.headline}\n\n本期由 ${modelSummary} 联合拆解，含 ${b.verifiedFacts.length} 条可溯源事实、${b.divergences.length} 处核心分歧与 1 道进阶思考题。`,
      source: "双 AI 财经研报引擎",
      tag: b.topic,
      priority: "important",
      channel: "webhook",
    }).catch(() => {});

    if (b.technicalSpotlight) {
      const sp = b.technicalSpotlight;
      await addInboxMessage({
        dedupeKey: `pub:techspot:${b.id}:${sp.symbol}:${sp.timeframe}`,
        title: `[盘面盲测邀请] ${sp.name}（${sp.timeframe}）· ${sp.triggerLabel}`,
        content: `今日双 AI 盘面复盘特写已就绪：${sp.name}（${sp.symbol}）在 ${sp.timeframe} 周期触发「${sp.triggerLabel} @ ${sp.triggerPrice}」。\n\n为防剧透，这里不提前公布结论——请进入「技析」板块先看高周期背景并完成逐根盲测，再对照 Gemini 与 GPT 的关键分歧！`,
        source: "双 AI 盘面复盘引擎",
        tag: "盘面复盘",
        priority: "important",
        channel: "webhook",
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        ok: true,
        action: result.action,
        briefing: result.briefing,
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
