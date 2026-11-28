import { NextRequest, NextResponse } from "next/server";
import { fetchSecNoteDetail } from "@/lib/sec-filings";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ticker = req.nextUrl.searchParams.get("ticker") || "";
  const accession = req.nextUrl.searchParams.get("accession") || "";
  const file = req.nextUrl.searchParams.get("file") || "";

  if (!ticker || !accession || !file) {
    return NextResponse.json(
      { error: "缺少必填参数 ticker / accession / file" },
      { status: 400 }
    );
  }

  try {
    const detail = await fetchSecNoteDetail({
      ticker,
      accession,
      htmlFile: file,
    });
    if (!detail) {
      return NextResponse.json(
        { error: `未能加载官方附注文件 ${file}` },
        { status: 404 }
      );
    }
    return NextResponse.json(detail, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "读取 SEC 官方附注时出错，请直接点击原件链接查阅" },
      { status: 502 }
    );
  }
}
