import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookieHeader,
  createAuthCookieHeader,
  isAuthConfigured,
  isHttpsRequest,
  isPersonalWriteAuthorized,
  verifyPasscode,
} from "@/lib/personal-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json(
    {
      authRequired: isAuthConfigured(),
      unlocked: isPersonalWriteAuthorized(request),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      passcode?: string;
    };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";

    if (!verifyPasscode(passcode)) {
      return NextResponse.json(
        { ok: false, error: "个人口令不正确，请核对后重试。" },
        { status: 401 }
      );
    }

    const res = NextResponse.json(
      { ok: true, authRequired: isAuthConfigured(), unlocked: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
    res.headers.set("Set-Cookie", createAuthCookieHeader(isHttpsRequest(request)));
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "解锁请求格式错误" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const res = NextResponse.json(
    { ok: true, authRequired: isAuthConfigured(), unlocked: !isAuthConfigured() },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
  res.headers.set("Set-Cookie", clearAuthCookieHeader(isHttpsRequest(request)));
  return res;
}
