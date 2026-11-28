#!/usr/bin/env node
/**
 * Publish a generated DailyEarningsReport JSON to local/remote DailyDesk API.
 */
import fs from "node:fs/promises";
import path from "node:path";

async function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  try {
    const raw = await fs.readFile(envPath, "utf-8");
    const map = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m) map[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
    return map;
  } catch {
    return {};
  }
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: node scripts/publish-earnings.mjs <report.json>");
    process.exit(1);
  }
  const envLocal = await loadEnvLocal();
  const baseUrl = process.env.DAILYDESK_URL || envLocal.DAILYDESK_URL || "http://127.0.0.1:3000";
  const secret = process.env.BRIEFING_SECRET || envLocal.BRIEFING_SECRET || process.env.WEBHOOK_SECRET || envLocal.WEBHOOK_SECRET || "";

  const raw = await fs.readFile(filePath, "utf-8");
  const json = JSON.parse(raw);

  const headers = { "Content-Type": "application/json" };
  if (secret) headers["x-briefing-secret"] = secret;

  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/earnings`, {
    method: "POST",
    headers,
    body: JSON.stringify(json),
  });
  const txt = await res.text();
  if (!res.ok) {
    console.error(`PUBLISH_EARNINGS_FAILED HTTP=${res.status} BODY=${txt}`);
    process.exit(1);
  }
  console.log(`PUBLISHED_EARNINGS_OK HTTP=${res.status} ID=${json.id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
