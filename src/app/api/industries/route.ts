import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getBriefingById } from "@/lib/briefings-store";
import { addInboxMessage } from "@/lib/inbox-store";
import {
  deleteIndustryFeatureArticle,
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
    const bridge = validated.article.bridgeToBriefing;
    const briefing = await getBriefingById(bridge.briefingId);
    if (!briefing || briefing.editionDate !== bridge.editionDate) {
      return NextResponse.json({ error: "bridgeToBriefing must match an existing briefing ID and edition date" }, {
        status: 400,
      });
    }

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

export async function DELETE(request: NextRequest) {
  if (!isBriefingVerificationAuthorized(request)) {
    return NextResponse.json({ error: "行业长文删除密钥校验失败" }, { status: 401 });
  }

  let articleId: unknown = request.nextUrl.searchParams.get("articleId");
  if (articleId === null) {
    const body = await request.json().catch(() => null) as { articleId?: unknown } | null;
    articleId = body?.articleId;
  }
  if (typeof articleId !== "string" || !articleId.trim()) {
    return NextResponse.json({ error: "articleId must be a non-empty string" }, { status: 400 });
  }

  try {
    const result = await deleteIndustryFeatureArticle(articleId);
    if (!result.deleted) {
      return NextResponse.json({ error: "未找到对应的行业长文" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ error: "行业长文删除失败" }, { status: 500 });
  }
}
