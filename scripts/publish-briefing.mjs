#!/usr/bin/env node
/**
 * DailyDesk Briefing Validator & Publisher
 * Usage: node scripts/publish-briefing.mjs <path-to-briefing.json>
 */
import fs from "node:fs/promises";
import path from "node:path";

async function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  try {
    const content = await fs.readFile(envPath, "utf-8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (k && !(k in process.env)) {
        process.env[k] = v;
      }
    }
  } catch {
    // .env.local is optional
  }
}

async function main() {
  await loadEnvLocal();
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: node scripts/publish-briefing.mjs <briefing.json>");
    process.exit(1);
  }

  const raw = await fs.readFile(filePath, "utf-8");
  const payload = JSON.parse(raw);

  // Basic client-side validation before sending
  const required = ["id", "editionDate", "headline", "evidence", "verifiedFacts", "views", "concept", "drill"];
  for (const key of required) {
    if (!payload[key]) {
      console.error(`Validation failed: missing required field "${key}"`);
      process.exit(1);
    }
  }
  if (!Array.isArray(payload.evidence) || payload.evidence.length === 0) {
    console.error("Validation failed: evidence array must not be empty");
    process.exit(1);
  }

  const targetUrl =
    process.env.BRIEFING_PUBLISH_URL || "http://127.0.0.1:3000/api/briefings";
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET || "";

  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (secret) {
    headers["x-briefing-secret"] = secret;
  }

  const res = await fetch(targetUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  if (!res.ok) {
    console.error(`Publish failed (HTTP ${res.status}): ${text}`);
    process.exit(1);
  }

  console.log(`PUBLISHED_OK HTTP=${res.status} TARGET=${targetUrl}`);
  console.log(text);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
