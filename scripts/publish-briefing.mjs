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

function warnOnLayoutLength(field, value, maxLength) {
  if (typeof value !== "string") return;
  const length = Array.from(value.trim()).length;
  if (length > maxLength) {
    console.warn(`LAYOUT_WARNING ${field} is ${length} characters (limit ${maxLength})`);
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
  const required = ["id", "editionDate", "headline", "evidence", "verifiedFacts", "views", "drill"];
  for (const key of required) {
    if (!payload[key]) {
      console.error(`Validation failed: missing required field "${key}"`);
      process.exit(1);
    }
  }
  if (!payload.primerChapter && !payload.concept) {
    console.error('Validation failed: must provide either "primerChapter" or legacy "concept"');
    process.exit(1);
  }
  if (!Array.isArray(payload.evidence) || payload.evidence.length === 0) {
    console.error("Validation failed: evidence array must not be empty");
    process.exit(1);
  }

  const evidenceIds = new Set(payload.evidence.map((e) => e?.id).filter(Boolean));
  for (const fact of payload.verifiedFacts) {
    for (const eid of fact?.evidenceIds ?? []) {
      if (!evidenceIds.has(eid)) {
        console.error(`Validation failed: verifiedFacts.${fact.id} references unknown evidence ID "${eid}"`);
        process.exit(1);
      }
    }
  }

  // Validate inline [eN] citations across narrative strings
  const textPool = [
    payload.headline,
    payload.subtitle,
    ...(payload.views ?? []).flatMap((v) => [
      v.headlineThesis,
      ...(v.reasoning ?? []),
      v.crossMarketImpact?.usStocks,
      v.crossMarketImpact?.aShares,
      v.crossMarketImpact?.hkStocks,
      v.crossMarketImpact?.ratesAndFx,
      v.technicalLens,
      v.alternativeHypothesis,
      v.falsificationSignal,
    ]),
    ...(payload.primerChapter
      ? [
          payload.primerChapter.puzzleLead,
          ...(payload.primerChapter.sections ?? []).flatMap((s) => s.paragraphs ?? []),
          ...(payload.primerChapter.caseStudy?.paragraphs ?? []),
        ]
      : []),
  ].filter((t) => typeof t === "string");

  const refPattern = /\[(e\d+)\]/g;
  for (const txt of textPool) {
    let m;
    while ((m = refPattern.exec(txt)) !== null) {
      if (!evidenceIds.has(m[1])) {
        console.error(`Validation failed: inline citation [${m[1]}] not found in evidence[]`);
        process.exit(1);
      }
    }
  }

  // Validate primerChapter section anchors referenced by divergences / transmissionChain
  if (payload.primerChapter) {
    const sectionIds = new Set((payload.primerChapter.sections ?? []).map((s) => s.id).filter(Boolean));
    for (const d of payload.divergences ?? []) {
      if (d?.primerSectionId && !sectionIds.has(d.primerSectionId)) {
        console.error(`Validation failed: divergence references unknown primerSectionId "${d.primerSectionId}"`);
        process.exit(1);
      }
    }
    for (const step of payload.transmissionChain ?? []) {
      if (step?.primerSectionId && !sectionIds.has(step.primerSectionId)) {
        console.error(`Validation failed: transmissionChain references unknown primerSectionId "${step.primerSectionId}"`);
        process.exit(1);
      }
    }
  }

  // Normalize transmissionChain entries so actor/action/variable are always populated
  if (Array.isArray(payload.transmissionChain)) {
    payload.transmissionChain = payload.transmissionChain.map((step, idx) => {
      if (!step || typeof step !== "object") return step;
      const title = typeof step.title === "string" ? step.title.trim() : "";
      const mechanism = typeof step.mechanism === "string" ? step.mechanism.trim() : "";
      if (!step.actor || !step.action || !step.variable) {
        console.warn(`SCHEMA_WARNING transmissionChain[${idx}] missing actor/action/variable; normalized from title/mechanism`);
      }
      return {
        ...step,
        actor: (typeof step.actor === "string" && step.actor.trim()) || title || `传导路径 ${idx + 1}`,
        action: (typeof step.action === "string" && step.action.trim()) || title || mechanism,
        variable: (typeof step.variable === "string" && step.variable.trim()) || mechanism || title,
        assetImpact: typeof step.assetImpact === "string" ? step.assetImpact.trim() : "",
        condition: typeof step.condition === "string" ? step.condition.trim() : "",
      };
    });
  }

  const targetUrl =
    process.env.BRIEFING_PUBLISH_URL || "http://127.0.0.1:3000/api/briefings";
  const secret = process.env.BRIEFING_SECRET || process.env.WEBHOOK_SECRET || "";

  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (secret) {
    headers["x-briefing-secret"] = secret;
  }

  if (Array.isArray(payload.verifiedFacts)) {
    payload.verifiedFacts.forEach((fact, index) => {
      warnOnLayoutLength(`verifiedFacts[${index}].metricSpec.value`, fact?.metricSpec?.value, 12);
    });
    const marketMoveCount = payload.verifiedFacts.filter((fact) => fact?.kind === "market_move").length;
    if (marketMoveCount > 2) {
      console.warn(`CAUSE_RESULT_WARNING verifiedFacts has ${marketMoveCount}/${payload.verifiedFacts.length} market_move items (recommended <= 1; keep verifiedFacts focused on real-world causes, not just stock returns)`);
    }
  }
  warnOnLayoutLength("headline", payload.headline, 30);
  if (Array.isArray(payload.watchList)) {
    payload.watchList.forEach((item, index) => {
      warnOnLayoutLength(`watchList[${index}].indicator`, item?.indicator, 42);
    });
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
