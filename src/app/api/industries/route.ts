import { NextResponse } from "next/server";
import { listIndustryEvolutionDataset } from "@/lib/industry-atlas-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const dataset = await listIndustryEvolutionDataset();
  return NextResponse.json(dataset, {
    headers: { "Cache-Control": "no-store" },
  });
}
