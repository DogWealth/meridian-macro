import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_NEWS_SOURCES } from "@/lib/default-sources";
import { fetchAllFeeds } from "@/lib/rss";
import type { NewsSource } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await fetchAllFeeds(DEFAULT_NEWS_SOURCES);
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sources?: NewsSource[];
      maxPerSource?: number;
    };
    const sources =
      Array.isArray(body.sources) && body.sources.length > 0
        ? body.sources
        : DEFAULT_NEWS_SOURCES;
    const maxPerSource =
      typeof body.maxPerSource === "number"
        ? Math.min(Math.max(body.maxPerSource, 3), 25)
        : 12;

    const data = await fetchAllFeeds(sources, maxPerSource);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "无法解析新闻源请求参数" },
      { status: 400 }
    );
  }
}
