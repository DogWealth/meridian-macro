import { NextRequest, NextResponse } from "next/server";
import { addInboxMessage, getStorageMode } from "@/lib/inbox-store";
import type { MessagePriority } from "@/lib/types";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return true;

  const headerSecret =
    request.headers.get("x-webhook-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const querySecret = new URL(request.url).searchParams.get("secret");

  return headerSecret === secret || querySecret === secret;
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    description: "DailyDesk Webhook 接收接口，向此地址发送 POST JSON 即可推送消息到收件箱。",
    storageMode: getStorageMode(),
    secretRequired: Boolean(process.env.WEBHOOK_SECRET),
    examplePayload: {
      title: "每日 AI 简报",
      content: "今天共有 3 条值得关注的行业更新...",
      source: "自动化助手",
      tag: "每日简报",
      priority: "normal",
      url: "https://example.com",
    },
  });
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Webhook 密钥校验失败，请检查 x-webhook-secret 请求头或 secret 参数" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawTitle = String(body.title ?? body.subject ?? "").trim();
    const rawContent = String(
      body.content ?? body.message ?? body.text ?? body.body ?? ""
    ).trim();

    if (!rawTitle && !rawContent) {
      return NextResponse.json(
        { error: "请提供 title 或 content（也支持 message/text/body 字段）" },
        { status: 400 }
      );
    }

    const rawPriority = String(body.priority ?? "normal").toLowerCase();
    const priority: MessagePriority =
      rawPriority === "urgent" || rawPriority === "high"
        ? "urgent"
        : rawPriority === "important" || rawPriority === "medium"
          ? "important"
          : "normal";

    const message = await addInboxMessage({
      title: rawTitle || rawContent.slice(0, 40),
      content: rawContent || rawTitle,
      source: String(body.source ?? body.sender ?? "Webhook 推送"),
      tag: String(body.tag ?? body.category ?? "推送"),
      url: typeof (body.url ?? body.link) === "string" ? String(body.url ?? body.link) : undefined,
      priority,
      channel: "webhook",
    });

    return NextResponse.json({ ok: true, message }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "请发送有效的 JSON 请求体" },
      { status: 400 }
    );
  }
}
