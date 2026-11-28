import { NextRequest, NextResponse } from "next/server";
import {
  createUserTrackRecord,
  listTrackRecords,
  patchTrackRecord,
  runRecordVerification,
  type CreateTrackRecordInput,
  type MistakeCategory,
} from "@/lib/track-record-store";
import type { ManualVerificationInput } from "@/lib/macro-verifier";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const dataset = await listTrackRecords();
    return NextResponse.json(dataset, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "加载观点回访与错题账本失败",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (body?.action === "verify") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ error: "缺少待核验条目 id" }, { status: 400 });
      }
      const record = await runRecordVerification({
        id,
        forceRefresh: Boolean(body.forceRefresh),
        targetMonth:
          typeof body.targetMonth === "string" ? body.targetMonth : undefined,
        eventDate:
          typeof body.eventDate === "string" ? body.eventDate : undefined,
        manualInput:
          body.manualInput && typeof body.manualInput === "object"
            ? (body.manualInput as ManualVerificationInput)
            : undefined,
      });

      if (!record) {
        return NextResponse.json({ error: "未找到对应回访条目" }, { status: 404 });
      }

      const dataset = await listTrackRecords();
      return NextResponse.json({ ok: true, record, stats: dataset.stats });
    }

    // Create new locked user hypothesis
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const hypothesis =
      typeof body?.hypothesis === "string" ? body.hypothesis.trim() : "";
    const premise = typeof body?.premise === "string" ? body.premise.trim() : "";
    const criterion =
      typeof body?.criterion === "string" ? body.criterion.trim() : "";
    const dueDate = typeof body?.dueDate === "string" ? body.dueDate.trim() : "";

    if (!title || !hypothesis || !premise || !criterion) {
      return NextResponse.json(
        { error: "请填写完整的标题、核心假设、触发前提与判据" },
        { status: 400 }
      );
    }

    const created = await createUserTrackRecord({
      title,
      hypothesis,
      premise,
      criterion,
      falsificationRule:
        typeof body.falsificationRule === "string"
          ? body.falsificationRule
          : undefined,
      dueDate: dueDate || "待定复查窗口",
      verifierKind:
        body.verifierKind === "fred_us_cpi_dfii10" ||
        body.verifierKind === "cn_nbs_cpi_manual" ||
        body.verifierKind === "manual_rule"
          ? body.verifierKind
          : "manual_rule",
      expectedDirection:
        body.expectedDirection === "up" || body.expectedDirection === "down"
          ? body.expectedDirection
          : undefined,
      targetMonth:
        typeof body.targetMonth === "string" ? body.targetMonth : undefined,
      eventDate: typeof body.eventDate === "string" ? body.eventDate : undefined,
      dataSourceLabel:
        typeof body.dataSourceLabel === "string"
          ? body.dataSourceLabel
          : undefined,
      chapterKey:
        typeof body.chapterKey === "string" ? body.chapterKey : undefined,
    } satisfies CreateTrackRecordInput);

    const dataset = await listTrackRecords();
    return NextResponse.json(
      { ok: true, record: created, stats: dataset.stats },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "请求体必须是合法 JSON" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "缺少条目 id" }, { status: 400 });
    }

    const updated = await patchTrackRecord({
      id,
      mistakeCategory:
        typeof body.mistakeCategory === "string"
          ? (body.mistakeCategory as MistakeCategory)
          : undefined,
      lessonLearned:
        typeof body.lessonLearned === "string" ? body.lessonLearned : undefined,
      manualVerification:
        body.manualVerification && typeof body.manualVerification === "object"
          ? (body.manualVerification as ManualVerificationInput)
          : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "未找到对应回访条目" }, { status: 404 });
    }

    const dataset = await listTrackRecords();
    return NextResponse.json({ ok: true, record: updated, stats: dataset.stats });
  } catch {
    return NextResponse.json(
      { error: "请求体必须是合法 JSON" },
      { status: 400 }
    );
  }
}
