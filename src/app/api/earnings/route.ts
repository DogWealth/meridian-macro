import { NextRequest, NextResponse } from "next/server";
import {
  listEarningsReports,
  upsertEarningsReport,
  validateEarningsPayload,
} from "@/lib/earnings-store";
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
  const reports = await listEarningsReports();
  return NextResponse.json(
    {
      reports,
      latest: reports[0] ?? null,
      storageMode: getStorageMode(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "财报课发布密钥校验失败，请检查 x-briefing-secret" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as unknown;
    const validated = validateEarningsPayload(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const result = await upsertEarningsReport(validated.report);
    const r = result.report;

    // Idempotent inbox delivery for daily earnings lesson
    await addInboxMessage({
      dedupeKey: `pub:earnings:${r.id}`,
      title: `[每日财报课] ${r.companyName}（${r.ticker}）· ${r.headline}`,
      content: `报告期：${r.fiscalPeriod}（${r.filingForm}）\n\n新手 3 分钟先思考：${r.beginnerLayer.openingQuestion}\n\n进入「财报」板块查看三张表扫盲图解、四季度财务三联图与 Gemini × GPT 独立审辩。`,
      source: "双 AI 每日财报教学",
      tag: r.businessModel,
      priority: "important",
      channel: "webhook",
    }).catch(() => {});

    return NextResponse.json(
      {
        ok: true,
        action: result.action,
        report: r,
      },
      { status: result.action === "created" ? 201 : 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "请发送合法的 JSON 财报教学数据" },
      { status: 400 }
    );
  }
}
