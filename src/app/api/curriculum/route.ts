import { NextRequest, NextResponse } from "next/server";
import {
  listCurriculumData,
  upsertStandingChapter,
  type StandingCurriculumChapter,
} from "@/lib/curriculum-store";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET;
  if (!secret) return true;
  const headerSecret =
    request.headers.get("x-briefing-secret") ||
    request.headers.get("x-webhook-secret") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return headerSecret === secret;
}

export async function GET() {
  try {
    const dataset = await listCurriculumData();
    return NextResponse.json(dataset, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "加载常设经济学课程树失败",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "课程写入密钥校验失败" },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Partial<StandingCurriculumChapter>;
    if (
      !body ||
      typeof body.chapterKey !== "string" ||
      !body.chapterKey.trim() ||
      typeof body.title !== "string" ||
      !body.title.trim() ||
      !Array.isArray(body.sections) ||
      body.sections.length === 0
    ) {
      return NextResponse.json(
        { error: "缺少必填字段：chapterKey、title 或非空 sections" },
        { status: 400 }
      );
    }

    const saved = await upsertStandingChapter(body as StandingCurriculumChapter);
    return NextResponse.json({ ok: true, chapter: saved }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "请求体必须是合法 JSON" },
      { status: 400 }
    );
  }
}
