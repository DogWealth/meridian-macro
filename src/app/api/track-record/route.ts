import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  isPersonalWriteAuthorized,
  UNAUTHORIZED_WRITE_MESSAGE,
} from "@/lib/personal-auth";
import {
  createUserTrackRecord,
  deleteTrackRecord,
  listTrackRecords,
  patchTrackRecord,
  runRecordVerification,
  type CreateTrackRecordInput,
  type MistakeCategory,
  type TrackRecordManualVerificationInput,
} from "@/lib/track-record-store";
import type { ManualVerificationInput } from "@/lib/macro-verifier";

export const dynamic = "force-dynamic";

function isBriefingVerificationAuthorized(request: NextRequest): boolean {
  const secret = process.env.BRIEFING_SECRET;
  const headerSecret = request.headers.get("x-briefing-secret");
  if (!secret || !headerSecret) return false;

  const expected = Buffer.from(secret, "utf8");
  const provided = Buffer.from(headerSecret, "utf8");
  return (
    expected.length === provided.length && crypto.timingSafeEqual(expected, provided)
  );
}

function validateManualVerificationPayload(
  input: TrackRecordManualVerificationInput
): string | null {
  if (!["pending", "confirmed", "falsified", "premise_untriggered", "insufficient_evidence"].includes(input.status)) {
    return "核对裁决状态无效";
  }
  if (input.winner !== undefined && !["gemini", "gpt", "both", "neither"].includes(input.winner)) {
    return "预测胜方无效";
  }
  if (input.takeaway !== undefined && typeof input.takeaway !== "string") {
    return "预测复盘要点应为文本";
  }
  if (!input.premiseObserved?.trim() || !input.outcomeObserved?.trim()) {
    return "人工核对必须填写前提观测事实与实际结果观测";
  }
  if (input.numbers !== undefined && (
    !Array.isArray(input.numbers) || input.numbers.some((number) =>
      typeof number?.label !== "string" || !number.label.trim() ||
      typeof number.value !== "string" || !number.value.trim() ||
      (number.date !== undefined && typeof number.date !== "string") ||
      (number.note !== undefined && typeof number.note !== "string")
    )
  )) {
    return "实测读数必须包含名称与数值，日期和备注应为文本";
  }
  if (input.status === "confirmed" || input.status === "falsified") {
    const hasValidUrl = Boolean(
      input.sourceUrl && /^https?:\/\/\S+/i.test(input.sourceUrl.trim())
    );
    const hasDetailedSummary = Boolean(
      input.verdictExplanation && input.verdictExplanation.trim().length >= 8
    );
    if (!hasValidUrl && !hasDetailedSummary) {
      return "选择「已证实」或「已证伪」时，必须填写有效的官方原件链接（http/https）或不少于 8 字的核对裁决摘要";
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const dataset = await listTrackRecords();
    if (request.nextUrl.searchParams.get("mode") === "summary") {
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format();
      const due = dataset.records.flatMap((record) => {
        if (record.status !== "pending") return [];
        const date = record.dueDate.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? record.verifier.eventDate;
        return date && date <= today ? [{ record, date }] : [];
      }).sort((a, b) =>
        Number(a.record.origin === "builtin_demo") - Number(b.record.origin === "builtin_demo") ||
        a.date.localeCompare(b.date)
      )[0]?.record;
      return NextResponse.json(
        { stats: dataset.stats, dueRecord: due ? { id: due.id, title: due.title } : null },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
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
  const personalAuthorized = isPersonalWriteAuthorized(request);
  if (!personalAuthorized && !isBriefingVerificationAuthorized(request)) {
    return NextResponse.json(
      { error: UNAUTHORIZED_WRITE_MESSAGE },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (body?.action === "verify") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ error: "缺少待核验条目 id" }, { status: 400 });
      }
      const manualInput =
        body.manualInput && typeof body.manualInput === "object"
          ? (body.manualInput as TrackRecordManualVerificationInput)
          : undefined;
      if (manualInput) {
        const errMsg = validateManualVerificationPayload(manualInput);
        if (errMsg) {
          return NextResponse.json({ error: errMsg }, { status: 400 });
        }
      }

      const record = await runRecordVerification({
        id,
        forceRefresh: Boolean(body.forceRefresh),
        notifyInbox: Boolean(body.notifyInbox),
        targetMonth:
          typeof body.targetMonth === "string" ? body.targetMonth : undefined,
        eventDate:
          typeof body.eventDate === "string" ? body.eventDate : undefined,
        manualInput,
      });

      if (!record) {
        return NextResponse.json({ error: "未找到对应回访条目" }, { status: 404 });
      }

      const dataset = await listTrackRecords();
      return NextResponse.json({ ok: true, record, stats: dataset.stats });
    }

    if (!personalAuthorized) {
      return NextResponse.json({ error: UNAUTHORIZED_WRITE_MESSAGE }, { status: 401 });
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
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "请求体必须是合法 JSON",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!isPersonalWriteAuthorized(request)) {
    return NextResponse.json(
      { error: UNAUTHORIZED_WRITE_MESSAGE },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "缺少条目 id" }, { status: 400 });
    }

    const manualVerification =
      body.manualVerification && typeof body.manualVerification === "object"
        ? (body.manualVerification as ManualVerificationInput)
        : undefined;

    if (manualVerification) {
      const errMsg = validateManualVerificationPayload(manualVerification);
      if (errMsg) {
        return NextResponse.json({ error: errMsg }, { status: 400 });
      }
    }

    const updated = await patchTrackRecord({
      id,
      mistakeCategory:
        typeof body.mistakeCategory === "string"
          ? (body.mistakeCategory as MistakeCategory)
          : undefined,
      lessonLearned:
        typeof body.lessonLearned === "string" ? body.lessonLearned : undefined,
      manualVerification,
    });

    if (!updated) {
      return NextResponse.json({ error: "未找到对应回访条目" }, { status: 404 });
    }

    const dataset = await listTrackRecords();
    return NextResponse.json({ ok: true, record: updated, stats: dataset.stats });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "请求体必须是合法 JSON",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!isPersonalWriteAuthorized(request)) {
    return NextResponse.json(
      { error: UNAUTHORIZED_WRITE_MESSAGE },
      { status: 401 }
    );
  }

  try {
    let id = new URL(request.url).searchParams.get("id")?.trim() || "";
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = typeof body.id === "string" ? body.id.trim() : "";
    }
    if (!id) {
      return NextResponse.json({ error: "缺少待删除条目 id" }, { status: 400 });
    }

    const deleted = await deleteTrackRecord(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "未找到对应条目或示范条目不可删除" },
        { status: 404 }
      );
    }

    const dataset = await listTrackRecords();
    return NextResponse.json({ ok: true, stats: dataset.stats });
  } catch {
    return NextResponse.json({ error: "删除失败" }, { status: 400 });
  }
}
