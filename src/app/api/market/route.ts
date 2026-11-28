import { NextResponse } from "next/server";
import { fetchAllTrackedMarkets } from "@/lib/market-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const markets = await fetchAllTrackedMarkets();
  return NextResponse.json(
    {
      markets,
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      },
    }
  );
}
