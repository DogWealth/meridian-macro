import { NextRequest, NextResponse } from "next/server";
import { fetchSecFullFiling } from "@/lib/sec-filings";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ticker = req.nextUrl.searchParams.get("ticker") || "NVDA";
  const formParam = req.nextUrl.searchParams.get("form");
  const accession = req.nextUrl.searchParams.get("accession") || undefined;

  const form =
    formParam === "10-K" || formParam === "10-Q" ? formParam : undefined;

  try {
    const snapshot = await fetchSecFullFiling({ ticker, form, accession });
    if (!snapshot) {
      return NextResponse.json(
        { error: `暂时未能从 SEC EDGAR 获取 ${ticker} 的官方完整报表` },
        { status: 404 }
      );
    }

    return NextResponse.json(snapshot, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch {
    return NextResponse.json(
      { error: `解析 ${ticker} 官方 SEC 报表时出现网络或格式异常` },
      { status: 502 }
    );
  }
}
