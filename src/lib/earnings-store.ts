import fs from "fs/promises";
import path from "path";
import type { DailyEarningsReport, StorageMode } from "./types";
import { getStorageMode } from "./inbox-store";

const REDIS_KEY = "dailydesk:earnings:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "earnings.json");
const MAX_REPORTS = 120;

const globalStore = globalThis as unknown as {
  __dailyDeskEarnings?: DailyEarningsReport[];
};

async function redisRequest(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash Redis error: HTTP ${res.status}`);
  const data = (await res.json()) as { result: unknown };
  return data.result;
}

function sortReports(items: DailyEarningsReport[]): DailyEarningsReport[] {
  return [...items].sort((a, b) => {
    const d = b.editionDate.localeCompare(a.editionDate);
    if (d !== 0) return d;
    return (
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  });
}

async function readReports(): Promise<DailyEarningsReport[]> {
  const mode: StorageMode = getStorageMode();
  if (mode === "upstash-redis") {
    try {
      const raw = await redisRequest(["GET", REDIS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return sortReports(JSON.parse(raw) as DailyEarningsReport[]);
      }
      return [];
    } catch {
      return sortReports(globalStore.__dailyDeskEarnings ?? []);
    }
  }
  if (mode === "local-file") {
    try {
      const content = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
      return sortReports(JSON.parse(content) as DailyEarningsReport[]);
    } catch {
      return [];
    }
  }
  return sortReports(globalStore.__dailyDeskEarnings ?? []);
}

async function writeReports(items: DailyEarningsReport[]): Promise<void> {
  const sorted = sortReports(items).slice(0, MAX_REPORTS);
  const mode: StorageMode = getStorageMode();
  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(sorted)]);
    return;
  }
  if (mode === "local-file") {
    await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
    await fs.writeFile(LOCAL_FILE_PATH, JSON.stringify(sorted, null, 2), "utf-8");
    return;
  }
  globalStore.__dailyDeskEarnings = sorted;
}

export async function listEarningsReports(): Promise<DailyEarningsReport[]> {
  return readReports();
}

export function validateEarningsPayload(
  raw: unknown
): { ok: true; report: DailyEarningsReport } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "请求体必须是 JSON 对象" };
  }
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  const editionDate =
    typeof obj.editionDate === "string" ? obj.editionDate.trim() : "";
  const ticker = typeof obj.ticker === "string" ? obj.ticker.trim() : "";
  const companyName =
    typeof obj.companyName === "string" ? obj.companyName.trim() : "";
  const headline = typeof obj.headline === "string" ? obj.headline.trim() : "";

  if (!id || !editionDate || !ticker || !companyName || !headline) {
    return {
      ok: false,
      error: "缺少必填字段：id、editionDate、ticker、companyName 或 headline",
    };
  }
  if (!Array.isArray(obj.quarters) || obj.quarters.length === 0) {
    return { ok: false, error: "quarters 财报季度数据数组不能为空" };
  }
  if (!obj.beginnerLayer || typeof obj.beginnerLayer !== "object") {
    return { ok: false, error: "缺少新手扫盲层 beginnerLayer" };
  }
  if (!obj.deepDive || typeof obj.deepDive !== "object") {
    return { ok: false, error: "缺少进阶深挖层 deepDive" };
  }

  const report: DailyEarningsReport = {
    ...(obj as unknown as DailyEarningsReport),
    schemaVersion: 1,
    id,
    editionDate,
    ticker,
    companyName,
    headline,
    publishedAt:
      typeof obj.publishedAt === "string" && obj.publishedAt.trim()
        ? obj.publishedAt.trim()
        : new Date().toISOString(),
  };

  return { ok: true, report };
}

export async function upsertEarningsReport(
  incoming: DailyEarningsReport
): Promise<{ report: DailyEarningsReport; action: "created" | "updated" }> {
  const existing = await readReports();
  const idx = existing.findIndex((r) => r.id === incoming.id);
  if (idx === -1) {
    await writeReports([incoming, ...existing]);
    return { report: incoming, action: "created" };
  }
  const next = [...existing];
  next[idx] = incoming;
  await writeReports(next);
  return { report: incoming, action: "updated" };
}
