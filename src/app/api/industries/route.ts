import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { addInboxMessage } from "@/lib/inbox-store";
import {
  listIndustryEvolutionDataset,
  upsertIndustryFeatureArticle,
  validateIndustryArticlePayload,
} from "@/lib/industry-atlas-store";

export const dynamic = "force-dynamic";

function isBriefingVerificationAuthorized(request: NextRequest): boolean {
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET;
  const headerSecret = request.headers.get("x-briefing-secret");
  if (!secret || !headerSecret) return false;

  const expected = Buffer.from(secret, "utf8");
  const provided = Buffer.from(headerSecret, "utf8");
  return (
    expected.length === provided.length && crypto.timingSafeEqual(expected, provided)
  );
}

export async function GET() {
  const dataset = await listIndustryEvolutionDataset();
  return NextResponse.json(dataset, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  if (!isBriefingVerificationAuthorized(request)) {
    return NextResponse.json({ error: "行业长文发布密钥校验失败" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "请发送合法的 JSON 行业长文数据" }, { status: 400 });
  }

  const validated = validateIndustryArticlePayload(payload);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  try {
    const { action, article } = await upsertIndustryFeatureArticle(validated.article);
    if (action === "created") {
      await addInboxMessage({
        dedupeKey: `pub:industry-article:${article.id}`,
        title: article.title,
        content: article.subtitle,
        tag: "行业长文",
        source: "行业深度专栏",
        channel: "webhook",
      }).catch(() => {});
    }
    return NextResponse.json({ ok: true, action, article }, {
      status: action === "created" ? 201 : 200,
    });
  } catch {
    return NextResponse.json({ error: "行业长文保存失败" }, { status: 500 });
  }
}
