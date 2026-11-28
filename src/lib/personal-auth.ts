import crypto from "crypto";
import type { NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "dd_desk_auth";
const COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

function getConfiguredSecret(): string {
  return (
    process.env.DESK_PASSCODE ||
    process.env.BRIEFING_SECRET ||
    process.env.WEBHOOK_SECRET ||
    ""
  ).trim();
}

export function isAuthConfigured(): boolean {
  return getConfiguredSecret().length > 0;
}

function deriveCookieToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("dailydesk:personal-unlock:v1")
    .digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPasscode(candidate: string): boolean {
  const secret = getConfiguredSecret();
  if (!secret) return true;
  if (!candidate) return false;
  return safeEqual(candidate.trim(), secret);
}

export function createAuthCookieHeader(isSecure = false): string {
  const secret = getConfiguredSecret();
  const token = secret ? deriveCookieToken(secret) : "dev-open";
  const parts = [
    `${AUTH_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (isSecure) parts.push("Secure");
  return parts.join("; ");
}

export function clearAuthCookieHeader(isSecure = false): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isSecure) parts.push("Secure");
  return parts.join("; ");
}

export function isHttpsRequest(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim().toLowerCase() === "https";
  return request.url.startsWith("https://");
}

export function isPersonalWriteAuthorized(request: NextRequest): boolean {
  const secret = getConfiguredSecret();
  // Local development without secrets remains open for frictionless testing
  if (!secret) return true;

  // 1. Check HttpOnly browser unlock cookie
  const cookieVal = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (cookieVal && safeEqual(cookieVal, deriveCookieToken(secret))) {
    return true;
  }

  // 2. Check programmatic / automation headers
  const headerCandidates = [
    request.headers.get("x-desk-passcode"),
    request.headers.get("x-briefing-secret"),
    request.headers.get("x-webhook-secret"),
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null,
  ];
  for (const cand of headerCandidates) {
    if (cand && safeEqual(cand.trim(), secret)) {
      return true;
    }
  }

  return false;
}

export const UNAUTHORIZED_WRITE_MESSAGE =
  "当前为只读模式：请先点击右上角「口令解锁」输入个人口令后，再执行写入或同步操作。";
