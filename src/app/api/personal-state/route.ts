import { NextRequest, NextResponse } from "next/server";
import {
  isPersonalWriteAuthorized,
  UNAUTHORIZED_WRITE_MESSAGE,
} from "@/lib/personal-auth";
import {
  readPersonalState,
  savePersonalState,
  type PersonalLearningState,
} from "@/lib/personal-state-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isPersonalWriteAuthorized(request)) {
    return NextResponse.json(
      { state: null, unlocked: false },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
  const state = await readPersonalState();
  return NextResponse.json(
    { state, unlocked: true },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: NextRequest) {
  if (!isPersonalWriteAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: UNAUTHORIZED_WRITE_MESSAGE },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as Partial<
      Omit<PersonalLearningState, "version" | "updatedAt">
    >;
    const saved = await savePersonalState(body);
    return NextResponse.json(
      { ok: true, state: saved },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "个人学习状态格式错误，无法保存。" },
      { status: 400 }
    );
  }
}
