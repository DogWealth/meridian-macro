import { NextRequest, NextResponse } from "next/server";
import { getMacroPulseSnapshot } from "@/lib/macro-pulse";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const refreshParam = searchParams.get("refresh");
  const forceRefresh = refreshParam === "1" || refreshParam === "true";

  try {
    const snapshot = await getMacroPulseSnapshot({ forceRefresh });
    return NextResponse.json(
      {
        snapshot,
        fetchedAt: snapshot.fetchedAt,
      },
      {
        headers: {
          "Cache-Control": forceRefresh
            ? "no-store"
            : "public, s-maxage=1800, stale-while-revalidate=3600",
        },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "宏观慢变量快照加载失败";
    return NextResponse.json(
      {
        error: message,
        snapshot: null,
        fetchedAt: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
