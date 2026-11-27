import { NextRequest, NextResponse } from "next/server";
import {
  deleteBriefing,
  getBriefingById,
  getLatestBriefing,
} from "@/lib/briefings-store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const briefing =
    decodedId === "latest"
      ? await getLatestBriefing()
      : await getBriefingById(decodedId);

  if (!briefing) {
    return NextResponse.json({ error: "未找到对应期数的研报" }, { status: 404 });
  }

  return NextResponse.json(
    { briefing },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET;
  if (secret) {
    const headerSecret =
      request.headers.get("x-briefing-secret") ||
      request.headers.get("x-webhook-secret") ||
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (headerSecret !== secret) {
      return NextResponse.json({ error: "无权删除研报" }, { status: 401 });
    }
  }

  const { id } = await context.params;
  const deleted = await deleteBriefing(decodeURIComponent(id));
  if (!deleted) {
    return NextResponse.json({ error: "未找到对应期数的研报" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
