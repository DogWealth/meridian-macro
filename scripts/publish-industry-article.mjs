#!/usr/bin/env node
import fs from "node:fs/promises";
import { parseEnv } from "node:util";
import katex from "katex";

// Keep these IDs aligned with INDUSTRY_IDS in src/lib/types.ts.
const INDUSTRY_IDS = new Set([
  "energy-power",
  "semiconductors-ai",
  "internet-software-cloud",
  "banking-financials",
  "property-infra-commodities",
  "consumer-retail",
  "manufacturing-auto-export",
  "healthcare-utilities",
]);

async function readEnvLocal() {
  try {
    return parseEnv(await fs.readFile(".env.local", "utf-8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw new Error("Could not read .env.local.");
  }
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasTextFields(value, fields) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    fields.every((field) => isNonEmptyString(value[field]));
}

function isEditionDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateFormula(formula, field) {
  if (!isNonEmptyString(formula)) throw new Error(field + " must contain LaTeX.");
  try {
    katex.renderToString(formula, { throwOnError: true, strict: "ignore" });
  } catch {
    throw new Error(field + " contains invalid KaTeX.");
  }
}

function validateArticle(article) {
  if (!hasTextFields(article, ["id", "title", "subtitle", "everydayHook", "publishedAt", "editionDate"])) {
    throw new Error("Article requires id, title, subtitle, everydayHook, publishedAt, and editionDate.");
  }
  if (!INDUSTRY_IDS.has(article.industryId)) throw new Error("Invalid industryId.");
  if (!isEditionDate(article.editionDate)) {
    throw new Error("editionDate must be a valid YYYY-MM-DD date.");
  }
  if (!hasTextFields(article.bridgeToBriefing, ["briefingId", "note"])) {
    throw new Error("bridgeToBriefing requires a non-empty briefingId and note.");
  }
  if (!isEditionDate(article.bridgeToBriefing.editionDate)) {
    throw new Error("bridgeToBriefing.editionDate must be a valid YYYY-MM-DD date.");
  }
  if (!Number.isFinite(Date.parse(article.publishedAt))) throw new Error("Invalid publishedAt.");
  if (!Number.isFinite(article.readingMinutes) || article.readingMinutes <= 0) {
    throw new Error("readingMinutes must be a positive number.");
  }
  if (!["builtin", "scheduled", "manual"].includes(article.source)) {
    throw new Error("source must be builtin, scheduled, or manual.");
  }
  if (!Array.isArray(article.sections) || article.sections.length === 0) {
    throw new Error("sections must be a non-empty array.");
  }
  if (!Array.isArray(article.howToWatchInLife) || !article.howToWatchInLife.every((item) =>
    hasTextFields(item, ["signal", "whatItMeans", "whereToSee"])
  )) {
    throw new Error("howToWatchInLife must contain valid signal, whatItMeans, and whereToSee entries.");
  }
  if (!Array.isArray(article.terms) || !article.terms.every((term) =>
    hasTextFields(term, ["id", "term", "shortDefinition"])
  )) {
    throw new Error("terms must contain valid glossary entries.");
  }

  for (const [index, section] of article.sections.entries()) {
    const field = "sections[" + index + "]";
    if (!hasTextFields(section, ["id", "heading"]) || !Array.isArray(section.paragraphs) ||
        section.paragraphs.length === 0 || !section.paragraphs.every(isNonEmptyString)) {
      throw new Error(field + " requires id, heading, and non-empty paragraphs.");
    }
    const block = section.formulaBlock;
    if (block === undefined) continue;
    if (!hasTextFields(block, ["title"]) || !Array.isArray(block.variableNotes)) {
      throw new Error(field + ".formulaBlock requires a title and variableNotes array.");
    }
    validateFormula(block.formula, field + ".formulaBlock.formula");
    for (const [noteIndex, note] of block.variableNotes.entries()) {
      const noteField = field + ".formulaBlock.variableNotes[" + noteIndex + "]";
      if (!hasTextFields(note, ["meaning"])) throw new Error(noteField + " requires a meaning.");
      validateFormula(note.symbol, noteField + ".symbol");
    }
  }
}

async function readArticle(filePath) {
  let article;
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    article = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Could not read the article file as JSON.");
  }
  validateArticle(article);
  return article;
}

async function main() {
  const [, , input, articleId] = process.argv;
  const deleting = input === "--delete";
  if (!input || (deleting && !isNonEmptyString(articleId))) {
    throw new Error("Usage: node scripts/publish-industry-article.mjs <article.json> | --delete <articleId>");
  }
  const article = deleting ? null : await readArticle(input);

  const envLocal = await readEnvLocal();
  const secret = process.env.BRIEFING_SECRET || envLocal.BRIEFING_SECRET ||
    process.env.WEBHOOK_SECRET || envLocal.WEBHOOK_SECRET;
  if (!secret) throw new Error("Set BRIEFING_SECRET or WEBHOOK_SECRET in .env.local or the environment.");
  const url = process.env.INDUSTRY_PUBLISH_URL || envLocal.INDUSTRY_PUBLISH_URL ||
    "http://127.0.0.1:3000/api/industries";

  let response;
  try {
    const endpoint = new URL(url);
    const headers = { "x-briefing-secret": secret };
    if (deleting) {
      endpoint.searchParams.set("articleId", articleId);
      response = await fetch(endpoint, { method: "DELETE", headers, redirect: "error" });
    } else {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(article),
        redirect: "error",
      });
    }
  } catch {
    throw new Error("Could not reach the industry publish API. Check INDUSTRY_PUBLISH_URL.");
  }

  if (deleting) {
    if (response.status !== 200) {
      throw new Error("Industry article delete failed. HTTP=" + response.status);
    }
    const result = await response.json().catch(() => null);
    if (result?.ok !== true || result.deleted !== true || result.articleId !== articleId) {
      throw new Error("Industry publish API did not confirm deletion of the article ID.");
    }
    console.log("DELETED_INDUSTRY_ARTICLE_OK HTTP=200 ID=" + articleId);
    return;
  }

  if (response.status !== 201 && response.status !== 200) {
    throw new Error("Industry article publish failed. HTTP=" + response.status);
  }
  const result = await response.json().catch(() => null);
  const expectedAction = response.status === 201 ? "created" : "updated";
  if (result?.ok !== true || result.action !== expectedAction || result.article?.id !== article.id) {
    throw new Error("Industry publish API did not confirm the article ID and action.");
  }
  console.log("PUBLISHED_INDUSTRY_ARTICLE_OK HTTP=" + response.status + " ID=" + article.id);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
