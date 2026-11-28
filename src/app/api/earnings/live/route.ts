import { NextRequest, NextResponse } from "next/server";
import {
  SAMPLE_COMPANIES,
  fetchSecCompanySnapshot,
} from "@/lib/sec-edgar";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ticker = req.nextUrl.searchParams.get("ticker");
  if (!ticker) {
    return NextResponse.json(
      { companies: SAMPLE_COMPANIES },
      { headers: { "Cache-Control": "public, s-maxage=3600" } }
    );
  }

  const snapshot = await fetchSecCompanySnapshot(ticker);
  if (!snapshot) {
    return NextResponse.json(
      { error: `未能从 SEC EDGAR 拉取 ${ticker} 的官方财报数据` },
      { status: 404 }
    );
  }

  return NextResponse.json(snapshot, {
    headers: {
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
    },
  });
}
