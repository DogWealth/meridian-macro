import { NextRequest, NextResponse } from "next/server";
import { fetchAllMtfStudies } from "@/lib/mtf-market-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  const studies = await fetchAllMtfStudies(symbol);
  return NextResponse.json(
    {
      studies,
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
