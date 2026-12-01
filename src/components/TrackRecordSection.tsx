"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ArrowRight, Clock, ExternalLink, Lock, Plus, RefreshCw } from "lucide-react";
import type { ManualVerificationInput, TrackRecordVerdict } from "@/lib/macro-verifier";
import type { PredictionPickRecord } from "@/lib/personal-learning-sync";
import type { MistakeCategory, TrackRecordDataset, TrackRecordItem, TrackRecordVerifierKind } from "@/lib/track-record-store";
import type { DailyBriefing } from "@/lib/types";
import type { CrossNavigationTarget } from "./PrimerSection";
import { usePersonalStorage } from "./usePersonalStorage";

export interface TrackRecordNavigationTarget extends CrossNavigationTarget {
  earningsReportId?: string;
}

export interface TrackRecordSectionProps {
  briefings: DailyBriefing[];
  onJumpToTarget: (target: TrackRecordNavigationTarget) => void;
  onNotify?: (message: string) => void;
  onStatsChange?: (stats: {
    total: number;
    pending: number;
    confirmed: number;
    falsified: number;
  }) => void;
}

type Winner = "gemini" | "gpt" | "both" | "neither";
type Category = "macro" | "technical" | "earnings";
type Scoreboard = {
  geminiWins: number;
  gptWins: number;
  bothWins: number;
  neitherWins: number;
  totalScored: number;
};
// Accept the optional answer-book metadata while older records and API types are still in use.
type Verification = NonNullable<TrackRecordItem["verification"]> & {
  winner?: Winner;
  takeaway?: string;
};
type AnswerRecord = Omit<TrackRecordItem, "verification"> & {
  category?: Category;
  sourceTab?: "briefing" | "technical" | "earnings";
  sourceAnchorId?: string;
  earningsReportId?: string;
  stances?: { question?: string; gemini?: string; gpt?: string };
  verification?: Verification;
};
type AnswerDataset = Omit<TrackRecordDataset, "records" | "stats"> & {
  records: AnswerRecord[];
  stats: TrackRecordDataset["stats"] & { aiScoreboard?: Scoreboard };
};
type ManualInput = ManualVerificationInput & {
  winner?: Winner;
  takeaway?: string;
};
type ReflectionDraft = Pick<TrackRecordItem["userReflection"], "mistakeCategory" | "lessonLearned">;

const EMPTY_PICKS: Record<string, PredictionPickRecord> = {};
const EMPTY_RECORDS: AnswerRecord[] = [];
const EMPTY_SCORE: Scoreboard = { geminiWins: 0, gptWins: 0, bothWins: 0, neitherWins: 0, totalScored: 0 };
const BOOK_VIEWS = [
  ["all", "全部题目"],
  ["settled", "已揭晓 · 对答案"],
  ["pending", "待揭晓 · 先站队"],
  ["mistakes", "错题本"],
] as const;
const SOURCE_FILTERS = [
  ["all", "全部来源"],
  ["macro", "宏观研报"],
  ["technical", "盘面读图"],
  ["earnings", "财报分析"],
] as const;
const CATEGORY_META = {
  macro: { label: "宏观", style: "bg-brand-wash text-brand" },
  technical: { label: "盘面", style: "bg-gemini-wash text-gemini" },
  earnings: { label: "财报", style: "bg-gpt-wash text-gpt" },
} satisfies Record<Category, { label: string; style: string }>;
const VERDICT_META = {
  pending: { label: "待揭晓", stamp: "待揭晓", style: "bg-caution-wash text-caution" },
  confirmed: { label: "已证实", stamp: "✓ 已证实", style: "bg-brand-wash text-brand" },
  falsified: { label: "已证伪", stamp: "✕ 已证伪", style: "bg-danger-wash text-danger" },
  premise_untriggered: { label: "前提未触发", stamp: "前提未触发", style: "bg-gemini-wash text-gemini" },
  insufficient_evidence: { label: "证据不足", stamp: "证据不足", style: "bg-inset text-muted" },
} satisfies Record<TrackRecordVerdict, { label: string; stamp: string; style: string }>;
const WINNER_META = {
  gemini: { label: "Gemini 看准", style: "bg-gemini-wash text-gemini" },
  gpt: { label: "GPT 看准", style: "bg-gpt-wash text-gpt" },
  both: { label: "双方均看准", style: "bg-brand-wash text-brand" },
  neither: { label: "均未看准", style: "bg-inset text-muted" },
} satisfies Record<Winner, { label: string; style: string }>;
const MISTAKE_CATEGORIES: MistakeCategory[] = [
  "基数效应误判", "忽略预期差", "混淆名义与实际利率", "忽略政策反应函数", "口径或周期错配", "判断成立值得复用",
];
const SHANGHAI_DATE = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });
const FIELD = "min-h-10 w-full rounded-[6px] border border-control bg-surface px-3 py-2 text-sm text-ink";
const BUTTON = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[6px] px-3 text-sm font-medium transition disabled:opacity-50";
const QUIET_BUTTON = BUTTON + " border border-rule text-ink hover:bg-inset";
const BRAND_BUTTON = BUTTON + " bg-brand text-on-brand hover:bg-brand-hover";
const FOOTER_BUTTON = "inline-flex min-h-10 items-center gap-1 px-1 text-sm font-medium text-muted hover:text-brand disabled:opacity-50";
const PILL = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold";
const DRAWER = "mt-2 rounded-[8px] border border-rule bg-inset/50 p-4";

function dueLabel(dueDate: string, today: string) {
  const date = dueDate.match(/(?:^|[^\d])(\d{4}-\d{2}-\d{2})(?!\d)/)?.[1];
  if (date) {
    const due = Date.parse(date);
    if (Number.isFinite(due) && new Date(due).toISOString().slice(0, 10) === date) {
      const days = (due - Date.parse(today)) / 86_400_000;
      if (days === 0) return "今日揭晓";
      if (days === 1) return "明日揭晓";
      if (days > 1) return `${days} 天后揭晓`;
      return "已到期 · 待批卷";
    }
  }
  return dueDate ? `复查：${dueDate}` : "待揭晓";
}

function grade(record: AnswerRecord, pick?: PredictionPickRecord) {
  if (!pick || record.status === "pending") return undefined;
  const winner = record.verification?.winner;
  switch (pick.choice) {
    case "gemini":
    case "gpt":
      return winner === pick.choice || winner === "both";
    case "trigger":
      return record.status === "confirmed";
    case "not_trigger":
      return record.status === "falsified" || record.status === "premise_untriggered";
  }
}

function isMistake(record: AnswerRecord, pick?: PredictionPickRecord) {
  if (record.status === "pending") return false;
  const category = record.userReflection.mistakeCategory;
  return record.status === "falsified" || grade(record, pick) === false ||
    Boolean(category && category !== "判断成立值得复用");
}

function fallbackAiScore(records: AnswerRecord[]): Scoreboard {
  const score = { ...EMPTY_SCORE };
  for (const record of records) {
    const winner = record.verification?.winner;
    if (record.status === "pending" || !winner) continue;
    score.totalScored++;
    if (winner === "gemini") score.geminiWins++;
    if (winner === "gpt") score.gptWins++;
    if (winner === "both") score.bothWins++;
    if (winner === "neither") score.neitherWins++;
  }
  return score;
}

function scoreText(wins: number, total: number) {
  return total ? `${wins} / ${total}` : "待计分";
}

interface MutationResult {
  record: AnswerRecord;
  stats?: AnswerDataset["stats"];
}

async function mutateRecord(
  method: "POST" | "PATCH",
  body: object,
  onAuthError: (message?: string) => void
): Promise<MutationResult | null> {
  const response = await fetch("/api/track-record", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json() as Partial<MutationResult> & { error?: string };
  if (response.status === 401) {
    onAuthError(data.error);
    return null;
  }
  if (!response.ok || !data.record) throw new Error(data.error || `HTTP ${response.status}`);
  return { record: data.record, stats: data.stats };
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1 text-[13px] font-medium text-ink">
      <span>{label}</span>
      {children}
    </label>
  );
}

function CreatePredictionForm({
  saving, onCancel, onSubmit,
}: {
  saving: boolean;
  onCancel: () => void;
  onSubmit: (input: object) => Promise<void>;
}) {
  const [verifierKind, setVerifierKind] = useState<TrackRecordVerifierKind>("fred_us_cpi_dfii10");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fields = Object.fromEntries(values.entries());
    const dueDate = String(fields.dueDate || fields.eventDate || "下一次官方数据发布窗口");
    void onSubmit({ ...fields, dueDate, verifierKind });
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[10px] border border-brand/25 bg-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold text-ink">
        <Lock aria-hidden="true" className="size-4 text-brand" />
        写下你的预测
      </h2>
      <Field label="预测题目"><input required name="title" className={FIELD} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="核验方式">
          <select className={FIELD} value={verifierKind} onChange={(e) => setVerifierKind(e.target.value as TrackRecordVerifierKind)}>
            <option value="fred_us_cpi_dfii10">FRED 自动核验 · 美国 CPI 与实际利率</option>
            <option value="cn_nbs_cpi_manual">中国国家统计局 CPI · 手动核对</option>
            <option value="manual_rule">其他官方指标 · 手动核对</option>
          </select>
        </Field>
        <Field label="预期复查日"><input name="dueDate" placeholder="例如 2026-12-10" className={FIELD} /></Field>
      </div>
      {verifierKind === "fred_us_cpi_dfii10" && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="预期 10 年期实际利率">
            <select name="expectedDirection" className={FIELD}>
              <option value="down">下行（≤ −1 bp）</option>
              <option value="up">上行（≥ +1 bp）</option>
            </select>
          </Field>
          <Field label="目标 CPI 月份"><input type="month" required name="targetMonth" className={FIELD} /></Field>
          <Field label="官方发布日"><input type="date" required name="eventDate" className={FIELD} /></Field>
        </div>
      )}
      <Field label="核心假设"><textarea required name="hypothesis" rows={2} className={FIELD} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="触发前提"><textarea required name="premise" rows={2} className={FIELD} /></Field>
        <Field label="胜负线"><textarea required name="criterion" rows={2} className={FIELD} /></Field>
      </div>
      <Field label="证伪条件（选填）"><input name="falsificationRule" className={FIELD} /></Field>
      <div className="flex justify-end gap-2">
        <button type="button" className={QUIET_BUTTON} onClick={onCancel}>取消</button>
        <button type="submit" className={BRAND_BUTTON} disabled={saving}>{saving ? "保存中…" : "写进答案册"}</button>
      </div>
    </form>
  );
}

interface RecordMutation {
  label: string;
  method: "POST" | "PATCH";
  body: object;
}

function ManualVerificationForm({
  record, saving, onSubmit, onCancel,
}: {
  record: AnswerRecord;
  saving: boolean;
  onSubmit: (input: ManualInput) => Promise<string | undefined>;
  onCancel: () => void;
}) {
  const verification = record.verification;
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const read = (name: string) => String(fields.get(name) ?? "").trim();
    const status = read("status") as "" | Exclude<TrackRecordVerdict, "pending">;
    if (!status) { setError("请先选择本题结论"); return; }
    const premiseObserved = read("premiseObserved");
    const outcomeObserved = read("outcomeObserved");
    if (!premiseObserved || !outcomeObserved) { setError("请填好前提是否触发及真实结果"); return; }
    const sourceUrl = read("sourceUrl");
    const verdictExplanation = read("verdictExplanation");
    if ((status === "confirmed" || status === "falsified") &&
        !/^https?:\/\/\S+$/i.test(sourceUrl) && verdictExplanation.length < 8) {
      setError("请附上官方原文链接，或写明不少于 8 字的判定依据");
      return;
    }

    setError(undefined);
    setError(await onSubmit({
      status,
      sourceName: read("sourceName"),
      sourceUrl,
      frequencyAndUnit: read("frequencyAndUnit"),
      asOfDate: read("asOfDate"),
      premiseObserved,
      outcomeObserved,
      observedMetricLabel: read("observedMetricLabel"),
      observedMetricValue: read("observedMetricValue"),
      verdictExplanation,
      revisionNote: read("revisionNote"),
      winner: (read("winner") || undefined) as Winner | undefined,
      takeaway: read("takeaway") || undefined,
    }));
  };

  return (
    <form onSubmit={(event) => void submit(event)} className={DRAWER + " space-y-4"}>
      <h3 className="font-semibold text-ink">手动批卷</h3>
      <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
        <Field label="本题结论">
          <select name="status" required className={FIELD} defaultValue={record.status === "pending" ? "" : record.status}>
            <option value="" disabled>请选择结论</option>
            {Object.entries(VERDICT_META).filter(([status]) => status !== "pending").map(([status, meta]) => (
              <option key={status} value={status}>{meta.label}</option>
            ))}
          </select>
        </Field>
        <Field label="数据截至日期">
          <input required type="date" name="asOfDate" className={FIELD} defaultValue={verification?.asOfDate || SHANGHAI_DATE.format(new Date())} />
        </Field>
        <Field label="官方来源">
          <input required name="sourceName" className={FIELD} defaultValue={verification?.source || record.verifier.dataSourceLabel} />
        </Field>
        <Field label="官方原文链接">
          <input type="url" name="sourceUrl" className={FIELD} defaultValue={verification?.sourceUrls[0] ?? record.verifier.officialLinks?.[0]?.url} />
        </Field>
        <Field label="统计口径与单位">
          <input name="frequencyAndUnit" className={FIELD} defaultValue={verification?.frequencyAndUnit} />
        </Field>
        <Field label="修订说明">
          <input name="revisionNote" className={FIELD} defaultValue={verification?.revisionNote} />
        </Field>
        <Field label="前提触发了吗？">
          <textarea required name="premiseObserved" rows={2} className={FIELD} defaultValue={verification?.premiseObserved} />
        </Field>
        <Field label="真实结果">
          <textarea required name="outcomeObserved" rows={2} className={FIELD} defaultValue={verification?.outcomeObserved} />
        </Field>
        <Field label="核验指标">
          <input name="observedMetricLabel" className={FIELD} defaultValue={verification?.numbers[0]?.label} />
        </Field>
        <Field label="实际数值">
          <input name="observedMetricValue" className={FIELD} defaultValue={verification?.numbers[0]?.value} />
        </Field>
        <Field label="判定依据">
          <textarea name="verdictExplanation" rows={2} className={FIELD} defaultValue={verification?.verdictExplanation} />
        </Field>
        <Field label="本题启示（选填）">
          <textarea name="takeaway" rows={2} className={FIELD} defaultValue={verification?.takeaway} />
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="text-[13px] font-medium text-ink">谁看准了？（选填）</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <label className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted">
              <input type="radio" name="winner" value="" defaultChecked={!verification?.winner} className="accent-brand" />
              暂不评定
            </label>
            {Object.entries(WINNER_META).map(([winner, meta]) => (
              <label key={winner} className="inline-flex min-h-9 items-center gap-1.5 text-sm text-ink">
                <input type="radio" name="winner" value={winner} defaultChecked={verification?.winner === winner} className="accent-brand" />
                {meta.label}
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={QUIET_BUTTON} onClick={onCancel}>取消</button>
        <button type="submit" className={BRAND_BUTTON} disabled={saving}>{saving ? "保存中…" : "保存批卷"}</button>
      </div>
    </form>
  );
}

function ReflectionForm({
  reflection, saving, onSubmit,
}: {
  reflection: ReflectionDraft;
  saving: boolean;
  onSubmit: (draft: ReflectionDraft) => void;
}) {
  return (
    <form
      className={DRAWER + " grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit({
          mistakeCategory: String(data.get("mistakeCategory")) as MistakeCategory,
          lessonLearned: String(data.get("lessonLearned") ?? "").trim(),
        });
      }}
    >
      <Field label="复盘归因">
        <select name="mistakeCategory" className={FIELD} defaultValue={reflection.mistakeCategory}>
          <option value="">选择归因（选填）</option>
          {MISTAKE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </Field>
      <Field label="一句话复盘">
        <input name="lessonLearned" className={FIELD} defaultValue={reflection.lessonLearned} placeholder="下次遇到类似题目，你会留意什么？" />
      </Field>
      <button type="submit" className={BRAND_BUTTON} disabled={saving}>{saving ? "保存中…" : "保存笔记"}</button>
    </form>
  );
}

function AnswerRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2.5 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-2">
      <dt className="font-semibold text-brand">{label}</dt>
      <dd className="mt-0.5 min-w-0 break-words text-ink sm:mt-0">{children}</dd>
    </div>
  );
}

function AnswerSheet({ record }: { record: AnswerRecord }) {
  const verification = record.verification;
  const links = new Map<string, string>();
  for (const url of verification?.sourceUrls ?? []) links.set(url, verification?.source || "官方原文");
  for (const { url, label } of record.verifier.officialLinks ?? []) links.set(url, label);
  const officialLinks = [...links].filter(([url]) => /^https?:\/\/\S+$/i.test(url));
  const history = record.verificationHistory ?? [];
  return (
    <section aria-label="本题答案" className="rounded-[8px] border border-brand/25 bg-inset/70 p-4">
      <dl className="divide-y divide-rule text-sm leading-relaxed">
        <AnswerRow label="前提是否触发">{verification?.premiseObserved || "暂未记录前提触发情况"}</AnswerRow>
        <AnswerRow label="真实结果">
          <p>{verification?.outcomeObserved || "暂未记录真实结果"}</p>
          {Boolean(verification?.numbers.length) && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {verification?.numbers.map((number, index) => (
                <li key={number.label + index} title={number.note} className="font-numeric rounded-[4px] border border-rule bg-surface px-2 py-0.5 text-xs">
                  {number.label} <strong>{number.value}</strong>
                </li>
              ))}
            </ul>
          )}
          {officialLinks.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-brand">
              {officialLinks.map(([url, label]) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-brand/40 underline-offset-2 hover:decoration-brand">
                    {label} <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </AnswerRow>
        <AnswerRow label="答案解析">{verification?.verdictExplanation || VERDICT_META[record.status].label}</AnswerRow>
        <AnswerRow label="本题启示">
          {verification?.takeaway || record.userReflection.lessonLearned || "点下方「复盘笔记」，记下你的一句话心得"}
        </AnswerRow>
      </dl>
      {(verification?.revisionNote || history.length > 1) && (
        <details className="mt-3 border-t border-rule pt-2 text-xs leading-relaxed text-muted">
          <summary className="w-fit cursor-pointer font-medium hover:text-brand">核验来源与记录</summary>
          {verification?.revisionNote && <p className="mt-2">{verification.revisionNote}</p>}
          {history.length > 1 && (
            <ul className="mt-2 space-y-1">
              {history.map((entry, index) => (
                <li key={entry.verifiedAt + index}>
                  <time dateTime={entry.verifiedAt} className="font-numeric">{entry.verifiedAt.slice(0, 10)}</time>
                  {" · "}{entry.source} · {entry.verdictExplanation}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </section>
  );
}

const MODEL_CHOICES = [
  { choice: "gemini", label: "我站 Gemini", selected: "border-gemini bg-gemini-wash text-gemini" },
  { choice: "gpt", label: "我站 GPT", selected: "border-gpt bg-gpt-wash text-gpt" },
] as const;
const TRIGGER_CHOICES = [
  { choice: "trigger", label: "我选会触发", selected: "border-brand bg-brand-wash text-brand" },
  { choice: "not_trigger", label: "我选不会触发", selected: "border-brand bg-brand-wash text-brand" },
] as const;

function PromptAndPicks({
  record, picked, onPick, result,
}: {
  record: AnswerRecord;
  picked?: PredictionPickRecord;
  onPick: (choice: PredictionPickRecord["choice"]) => void;
  result?: boolean;
}) {
  const { hypothesis, premise, criterion, falsificationRule } = record.lockedStatement;
  const { gemini, gpt, question } = record.stances ?? {};
  const choices = gemini && gpt ? MODEL_CHOICES : TRIGGER_CHOICES;
  return (
    <div className="space-y-4">
      <div className="space-y-2 text-sm leading-relaxed text-ink">
        {question && question !== record.title && question !== hypothesis && <p className="font-semibold">{question}</p>}
        <p>{hypothesis}</p>
        {premise && premise !== hypothesis && <p className="text-muted"><strong className="text-ink">触发前提：</strong>{premise}</p>}
        <p className="text-muted"><strong className="text-brand">胜负线：</strong>{criterion}</p>
        {falsificationRule && falsificationRule !== criterion && (
          <details className="text-xs text-muted">
            <summary className="w-fit cursor-pointer font-medium hover:text-brand">证伪条件</summary>
            <p className="mt-1">{falsificationRule}</p>
          </details>
        )}
      </div>
      {(gemini || gpt) && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-[8px] bg-gemini-wash/75 p-3 text-sm leading-relaxed text-ink">
            <h3 className="mb-1 text-xs font-semibold text-gemini">Gemini 立场</h3>
            <p>{gemini || "本题未作表态"}</p>
          </div>
          <div className="rounded-[8px] bg-gpt-wash/75 p-3 text-sm leading-relaxed text-ink">
            <h3 className="mb-1 text-xs font-semibold text-gpt">GPT 立场</h3>
            <p>{gpt || "本题未作表态"}</p>
          </div>
        </div>
      )}
      <div role="group" aria-label="你的判断" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold text-ink">你的判断</span>
        {choices.map(({ choice, label, selected }) => (
          <button
            key={choice}
            type="button"
            aria-pressed={picked?.choice === choice}
            onClick={() => onPick(choice)}
            className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold transition ${picked?.choice === choice ? selected : "border-control text-ink hover:bg-inset"}`}
          >
            {label}
          </button>
        ))}
        <output aria-live="polite" className={result === undefined ? "sr-only" : PILL + (result ? " bg-brand-wash text-brand" : " bg-danger-wash text-danger")}>
          {result === undefined ? picked && "已记下你的判断" : result ? "✓ 你看准了" : "这题看走眼了 · 已收进错题本"}
        </output>
      </div>
    </div>
  );
}

type OpenDrawer = { id: string; kind: "manual" | "reflection" } | null;

export function TrackRecordSection({
  briefings, onJumpToTarget, onNotify, onStatsChange,
}: TrackRecordSectionProps) {
  const [dataset, setDataset] = useState<AnswerDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [authBanner, setAuthBanner] = useState("");
  const [view, setView] = useState<(typeof BOOK_VIEWS)[number][0]>("all");
  const [source, setSource] = useState<(typeof SOURCE_FILTERS)[number][0]>("all");
  const [selfTest, setSelfTest] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [showCreate, setShowCreate] = useState(false);
  const [drawer, setDrawer] = useState<OpenDrawer>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [predictionPicks, setPredictionPicks] = usePersonalStorage("predictionPicks", EMPTY_PICKS);

  const fetchRecords = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/track-record", { cache: "no-store", signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as AnswerDataset;
      if (!signal?.aborted) setDataset(data);
    } catch (error) {
      if (!signal?.aborted) setLoadError(error instanceof Error ? error.message : "答案册暂时无法加载");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchRecords(controller.signal);
    return () => controller.abort();
  }, [fetchRecords, briefings.length]);

  const stats = dataset?.stats;
  useEffect(() => {
    if (stats) onStatsChange?.(stats);
  }, [stats, onStatsChange]);

  const records = dataset?.records ?? EMPTY_RECORDS;
  const aiScore = stats?.aiScoreboard ?? fallbackAiScore(records);
  const userScore = useMemo(() => {
    let correct = 0;
    let total = 0;
    for (const record of records) {
      const result = grade(record, predictionPicks[record.id]);
      if (result === undefined) continue;
      total++;
      if (result) correct++;
    }
    return { correct, total };
  }, [predictionPicks, records]);

  const visibleRecords = records.filter((record) => {
    if (source !== "all" && (record.category ?? "macro") !== source) return false;
    if (view === "settled") return record.status !== "pending";
    if (view === "pending") return record.status === "pending";
    if (view === "mistakes") return isMistake(record, predictionPicks[record.id]);
    return true;
  });

  const reveal = (id: string) => {
    setRevealed((previous) => previous.has(id) ? previous : new Set(previous).add(id));
  };
  const pick = (id: string, choice: PredictionPickRecord["choice"]) => {
    setPredictionPicks((previous) => previous[id]?.choice === choice
      ? previous
      : { ...previous, [id]: { recordId: id, choice, pickedAt: new Date().toISOString() } });
    reveal(id);
  };

  const submitMutation = async (key: string, { method, body, label }: RecordMutation) => {
    setPendingAction(key);
    setAuthBanner("");
    try {
      const result = await mutateRecord(method, body, (message) => {
        const text = message || "请先点右上角「口令解锁」，再批卷或保存笔记。";
        setAuthBanner(text);
        onNotify?.(text);
      });
      if (!result) return {};
      const { record, stats } = result;
      setDataset((previous) => {
        if (!previous) return previous;
        const records = key === "create"
          ? [record, ...previous.records.filter((item) => item.id !== record.id)]
          : previous.records.map((item) => item.id === record.id ? record : item);
        return { ...previous, records, stats: stats ?? previous.stats };
      });
      if (!dataset) void fetchRecords();
      onNotify?.(label);
      return { record };
    } catch (error) {
      return { error: error instanceof Error ? error.message : "保存失败，请稍后重试" };
    } finally {
      setPendingAction(null);
    }
  };

  const create = async (input: object) => {
    const result = await submitMutation("create", {
      method: "POST", body: input, label: "已收入答案册",
    });
    if (result.error) onNotify?.(`未能保存：${result.error}`);
    if (result.record) {
      setShowCreate(false);
      setView("all");
      setSource("all");
    }
  };

  const verify = async (record: AnswerRecord) => {
    const result = await submitMutation(`verify:${record.id}`, {
      method: "POST",
      body: { action: "verify", id: record.id, forceRefresh: Boolean(record.verification) },
      label: "已更新 FRED 核验结果",
    });
    if (result.error) onNotify?.(`核验失败：${result.error}`);
  };

  const saveReflection = async (record: AnswerRecord, reflection: ReflectionDraft) => {
    const result = await submitMutation(`reflection:${record.id}`, {
      method: "PATCH", body: { id: record.id, ...reflection }, label: "复盘笔记已保存",
    });
    if (result.error) onNotify?.(`保存失败：${result.error}`);
  };

  const toggleDrawer = (id: string, kind: NonNullable<OpenDrawer>["kind"]) => {
    setDrawer((previous) => previous?.id === id && previous.kind === kind ? null : { id, kind });
  };
  const today = SHANGHAI_DATE.format(new Date());
  const scoreCards = [
    { label: "我的命中", value: scoreText(userScore.correct, userScore.total), color: "text-brand" },
    { label: "Gemini 命中", value: scoreText(aiScore.geminiWins + aiScore.bothWins, aiScore.totalScored), color: "text-gemini" },
    { label: "GPT 命中", value: scoreText(aiScore.gptWins + aiScore.bothWins, aiScore.totalScored), color: "text-gpt" },
    { label: "已揭晓 / 待揭晓", value: stats ? `${stats.total - stats.pending} / ${stats.pending}` : "—", color: "text-ink" },
  ];

  return (
    <div className="mx-auto max-w-[1000px] space-y-6">
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1 basis-[24rem]">
            <h1 className="font-editorial text-[30px] font-bold leading-tight text-ink sm:text-[42px]">预测与答案册</h1>
            <p className="mt-3 max-w-[650px] text-sm leading-relaxed text-muted sm:text-base">
              宏观研报、盘面读图与财报分析里的预测都汇集于此。揭晓前先亮出判断，到期后每日 09:00 对照真实数据自动批卷，随时翻开对答案。
            </p>
          </div>
          <button type="button" aria-expanded={showCreate} onClick={() => setShowCreate(!showCreate)} className={QUIET_BUTTON}>
            {!showCreate && <Plus aria-hidden="true" className="size-4" />}
            {showCreate ? "收起出题" : "自己出一道题"}
          </button>
        </div>
        <section aria-labelledby="answer-book-scoreboard" className="mt-5 overflow-hidden rounded-[10px] border border-rule bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-rule px-4 sm:px-5">
            <h2 id="answer-book-scoreboard" className="text-[13px] font-semibold text-ink">三方记分牌</h2>
            <button type="button" onClick={() => void fetchRecords()} disabled={loading || pendingAction !== null} className={FOOTER_BUTTON + " text-xs"}>
              <RefreshCw aria-hidden="true" className={`size-3.5 ${loading ? "animate-spin" : ""}`} />刷新
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-px bg-rule sm:grid-cols-4">
            {scoreCards.map(({ label, value, color }) => (
              <div key={label} className="bg-surface px-4 py-3 sm:px-5">
                <dt className="text-xs leading-relaxed text-muted">{label}</dt>
                <dd className={`font-numeric mt-0.5 text-xl font-semibold sm:text-2xl ${color}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </header>

      {authBanner && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-caution-wash px-4 py-3 text-sm text-caution">
          <p>{authBanner}</p>
          <button type="button" onClick={() => setAuthBanner("")} className="font-semibold underline underline-offset-2">知道了</button>
        </div>
      )}

      {showCreate && <CreatePredictionForm saving={loading || pendingAction !== null} onCancel={() => setShowCreate(false)} onSubmit={create} />}

      <div className="space-y-2 border-b border-rule pb-3">
        <div role="group" aria-label="题目状态" className="flex flex-wrap gap-1">
          {BOOK_VIEWS.map(([id, label]) => (
            <button
              key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
              className={`${BUTTON} ${view === id ? "bg-brand-wash font-semibold text-brand" : "text-muted hover:bg-inset hover:text-ink"}`}
            >{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div role="group" aria-label="预测来源" className="flex flex-wrap gap-1.5">
            {SOURCE_FILTERS.map(([id, label]) => (
              <button
                key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)}
                className={`min-h-9 rounded-full border px-3 text-xs font-medium transition ${source === id ? "border-brand/40 bg-brand-wash text-brand" : "border-rule text-muted hover:bg-inset hover:text-ink"}`}
              >{label}</button>
            ))}
          </div>
          {view === "settled" && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-muted">
              <input type="checkbox" checked={selfTest} className="size-4 accent-brand" onChange={(event) => {
                setSelfTest(event.target.checked);
                setRevealed(new Set());
              }} />
              遮住答案先自测
            </label>
          )}
        </div>
      </div>

      {loadError && <p role="alert" className="rounded-[8px] bg-danger-wash p-4 text-sm text-danger">加载答案册失败 · {loadError}</p>}
      {loading && !dataset && <div role="status" className="rounded-[8px] bg-inset p-6 text-sm text-muted">正在翻开答案册…</div>}
      {dataset && visibleRecords.length === 0 && (
        <p className="rounded-[8px] bg-inset p-8 text-center text-sm text-muted">
          {view === "mistakes" ? "错题本还是空的，目前没有看走眼的题目。" : "这一分类下暂时还没有题目。"}
        </p>
      )}
      <div className="space-y-4">
        {visibleRecords.map((record) => {
          const settled = record.status !== "pending";
          const concealed = settled && view === "settled" && selfTest && !revealed.has(record.id);
          const category = CATEGORY_META[record.category ?? "macro"];
          const editionDate = record.editionDate || record.lockedAt.slice(0, 10);
          const titlePrefix = `${editionDate} · `;
          const title = record.title.startsWith(titlePrefix) ? record.title.slice(titlePrefix.length) : record.title;
          const verdict = VERDICT_META[record.status];
          const winner = record.verification?.winner;
          const winnerMeta = winner ? WINNER_META[winner] : undefined;
          const userPick = predictionPicks[record.id];
          const manualOpen = !concealed && drawer?.id === record.id && drawer.kind === "manual";
          const reflectionOpen = drawer?.id === record.id && drawer.kind === "reflection";
          const canJump = Boolean(record.sourceTab || record.briefingId);
          const isFred = record.verifier.kind === "fred_us_cpi_dfii10";
          return (
            <article key={record.id} id={`track-record:${record.id}`} className="scroll-mt-24 space-y-4 rounded-[12px] border border-rule bg-surface p-4 target:border-brand sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 basis-[15rem]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={PILL + " " + category.style}>{category.label}</span>
                    {editionDate && <time dateTime={editionDate} className="font-numeric text-xs text-muted">{editionDate}</time>}
                  </div>
                  <h2 className="font-editorial mt-2 text-xl font-bold leading-snug text-ink sm:text-2xl">{title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!settled && (
                    <span className={PILL + " " + verdict.style}>
                      <Clock aria-hidden="true" className="size-3.5 shrink-0" />{dueLabel(record.dueDate, today)}
                    </span>
                  )}
                  {settled && !concealed && <span className={PILL + " " + verdict.style}>{verdict.stamp}</span>}
                  {!concealed && settled && winnerMeta && <span className={PILL + " " + winnerMeta.style}>{winnerMeta.label}</span>}
                </div>
              </header>

              <PromptAndPicks record={record} picked={userPick} onPick={(choice) => pick(record.id, choice)} result={concealed ? undefined : grade(record, userPick)} />

              {settled && (concealed ? (
                <div className="flex items-center gap-3 rounded-[8px] border border-dashed border-brand/25 bg-inset/70 p-3">
                  <button type="button" onClick={() => reveal(record.id)} className={QUIET_BUTTON + " bg-surface text-brand"}>翻开答案</button>
                </div>
              ) : <AnswerSheet record={record} />)}

              <footer className="flex flex-wrap items-center gap-x-4 border-t border-rule pt-1">
                {canJump && (
                  <button type="button" className={FOOTER_BUTTON + " text-brand"} onClick={() => onJumpToTarget({
                    tab: record.sourceTab || "briefing",
                    briefingId: record.briefingId,
                    anchorId: record.sourceAnchorId || (record.watchId ? `watch-${record.watchId}` : undefined),
                    earningsReportId: record.earningsReportId,
                  })}>
                    回看原题 <ArrowRight aria-hidden="true" className="size-3.5" />
                  </button>
                )}
                {record.chapterKey && (
                  <button type="button" className={FOOTER_BUTTON} onClick={() => onJumpToTarget({
                    tab: "primer", anchorId: `chapter:${record.chapterKey}`,
                  })}>回看配套章节</button>
                )}
                <button type="button" aria-expanded={reflectionOpen} className={FOOTER_BUTTON} onClick={() => toggleDrawer(record.id, "reflection")}>复盘笔记</button>
                <button type="button" disabled={concealed} aria-expanded={manualOpen} className={FOOTER_BUTTON} onClick={() => toggleDrawer(record.id, "manual")}>手动批卷</button>
                {isFred && (
                  <button type="button" className={FOOTER_BUTTON} disabled={pendingAction !== null} onClick={() => void verify(record)}>
                    {pendingAction === `verify:${record.id}` ? "核验中…" : "立即核验"}
                  </button>
                )}
              </footer>

              {reflectionOpen && (
                <ReflectionForm reflection={record.userReflection} saving={pendingAction !== null}
                  onSubmit={(reflection) => void saveReflection(record, reflection)} />
              )}
              {manualOpen && (
                <ManualVerificationForm record={record} saving={pendingAction !== null}
                  onCancel={() => setDrawer(null)}
                  onSubmit={async (manualVerification) => {
                    const result = await submitMutation(`manual:${record.id}`, {
                      method: "PATCH", body: { id: record.id, manualVerification }, label: "批卷结果已保存",
                    });
                    if (result.record) {
                      setDrawer((open) => open?.id === record.id && open.kind === "manual" ? null : open);
                      reveal(record.id);
                    }
                    return result.error;
                  }}
                />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
