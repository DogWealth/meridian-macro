"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  ExternalLink,
  FileCheck2,
  GitCompare,
  Layers,
  Lightbulb,
  Newspaper,
  RefreshCw,
  Scale,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type {
  DailyBriefing,
  DrillUserAttempt,
  NavTab,
  RegionTag,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

interface BriefingSectionProps {
  briefings: DailyBriefing[];
  loading: boolean;
  attempts: Record<string, DrillUserAttempt>;
  onSaveAttempt: (briefingId: string, patch: Partial<DrillUserAttempt>) => void;
  onRefresh: () => void;
  onNavigate: (tab: NavTab) => void;
}

const REGION_LABEL: Record<RegionTag, string> = {
  US: "美国",
  CN: "中国",
  GLOBAL: "全球",
};

const STATUS_META: Record<
  DailyBriefing["status"],
  { label: string; className: string }
> = {
  dual_model: {
    label: "Gemini + GPT 背靠背双模型",
    className:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  single_model: {
    label: "单模型降级版",
    className:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  facts_only: {
    label: "仅核验事实版",
    className:
      "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
  },
  delayed: {
    label: "本期延迟",
    className:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30",
  },
};

export function BriefingSection({
  briefings,
  loading,
  attempts,
  onSaveAttempt,
  onRefresh,
  onNavigate,
}: BriefingSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showEvidence, setShowEvidence] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedId) {
      const found = briefings.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return briefings[0];
  }, [briefings, selectedId]);

  const evidenceMap = useMemo(() => {
    const map = new Map<string, DailyBriefing["evidence"][number]>();
    if (!activeBriefing) return map;
    for (const ev of activeBriefing.evidence) {
      map.set(ev.id, ev);
    }
    return map;
  }, [activeBriefing]);

  if (loading && briefings.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-44 animate-pulse rounded-2xl border bg-white dark:bg-[#18191C]"
          />
        ))}
      </div>
    );
  }

  if (!activeBriefing) {
    return (
      <div className="rounded-2xl border border-dashed bg-white p-12 text-center dark:bg-[#18191C]">
        <Sparkles className="mx-auto h-9 w-9 text-blue-500/70" />
        <h2 className="mt-3 text-base font-semibold">尚无已发布的双 AI 财经研报</h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
          每日晨报可通过 <code className="rounded bg-neutral-100 px-1 py-0.5 dark:bg-neutral-800">POST /api/briefings</code>{" "}
          自动投递（支持 AWS 悉尼云端 T3 Code 定时调度 Gemini + GPT 联合出刊）。你也可以先浏览实时财经新闻库。
        </p>
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            刷新检查
          </button>
          <button
            onClick={() => onNavigate("news")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Newspaper className="h-3.5 w-3.5" />
            去财经新闻库
          </button>
        </div>
      </div>
    );
  }

  const attempt: DrillUserAttempt = attempts[activeBriefing.id] ?? {
    briefingId: activeBriefing.id,
    userAnswer: "",
    watchNote: "",
    revealed: false,
  };

  const statusMeta = STATUS_META[activeBriefing.status];
  const geminiView = activeBriefing.views.find((v) => v.modelId === "gemini");
  const gptView = activeBriefing.views.find((v) => v.modelId === "gpt");

  return (
    <div className="space-y-6">
      {/* Top Bar: Edition Selector & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusMeta.className}`}
          >
            <Sparkles className="h-3 w-3" />
            {statusMeta.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            <Clock className="h-3 w-3" />
            约 {activeBriefing.readingMinutes} 分钟深读
          </span>
          <span className="text-xs text-neutral-400">
            修订 v{activeBriefing.revision} · 发布于{" "}
            {formatRelativeTime(activeBriefing.publishedAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {briefings.length > 1 && (
            <select
              value={activeBriefing.id}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setShowHint(false);
              }}
              className="rounded-xl border bg-white px-3 py-1.5 text-xs font-medium outline-none focus:border-blue-500 dark:bg-[#18191C]"
            >
              {briefings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.editionDate} · {b.headline.slice(0, 20)}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-neutral-50 disabled:opacity-50 dark:bg-[#18191C] dark:hover:bg-[#222429]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新研报
          </button>
          <button
            onClick={() => onNavigate("news")}
            className="inline-flex items-center gap-1 rounded-xl bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
          >
            财经新闻库
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero: Main Event & Verified Facts (Step 1: 2 min) */}
      <section className="rounded-2xl border bg-white p-6 shadow-xs dark:bg-[#18191C]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-blue-600 px-2 py-0.5 font-semibold text-white">
            {activeBriefing.editionDate} 主事件
          </span>
          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
            {activeBriefing.topic}
          </span>
          {activeBriefing.regions.map((r) => (
            <span
              key={r}
              className="rounded-md bg-neutral-100 px-2 py-0.5 font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
            >
              {REGION_LABEL[r]}
            </span>
          ))}
        </div>

        <h1 className="mt-3 text-2xl font-bold leading-snug tracking-tight">
          {activeBriefing.headline}
        </h1>
        {activeBriefing.subtitle && (
          <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            {activeBriefing.subtitle}
          </p>
        )}

        {activeBriefing.assets.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-neutral-400">核心映射资产：</span>
            {activeBriefing.assets.map((asset) => (
              <span
                key={asset}
                className="rounded-lg border bg-[#FAF9F6] px-2.5 py-0.5 text-xs font-medium text-neutral-700 dark:bg-[#202227] dark:text-neutral-200"
              >
                {asset}
              </span>
            ))}
          </div>
        )}

        {/* Verified Facts */}
        {activeBriefing.verifiedFacts.length > 0 && (
          <div className="mt-5 rounded-xl border bg-[#FAF9F6]/80 p-4 dark:bg-[#202227]/70">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                <FileCheck2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>① 核心核验事实（点击编号可查原件）</span>
              </div>
              <button
                onClick={() => setShowEvidence((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {showEvidence ? "收起证据包" : `查看全部 ${activeBriefing.evidence.length} 条原始证据`}
                {showEvidence ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <ul className="mt-3 space-y-2.5">
              {activeBriefing.verifiedFacts.map((fact) => (
                <li
                  key={fact.id}
                  className="flex flex-wrap items-baseline gap-2 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200"
                >
                  <span className="inline-block h-1.5 w-1.5 shrink-0 translate-y-[-2px] rounded-full bg-blue-600" />
                  <span className="flex-1">
                    {fact.metric && (
                      <span className="mr-2 inline-block rounded bg-blue-100/80 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
                        {fact.metric}
                      </span>
                    )}
                    {fact.text}
                    <span className="ml-1.5 inline-flex flex-wrap gap-1">
                      {fact.evidenceIds.map((eid) => {
                        const ev = evidenceMap.get(eid);
                        return ev ? (
                          <a
                            key={eid}
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${ev.source}：${ev.title}`}
                            className="inline-flex items-center gap-0.5 rounded bg-neutral-200/80 px-1.5 py-0.2 font-mono text-[11px] font-medium text-neutral-700 hover:bg-blue-600 hover:text-white dark:bg-neutral-700 dark:text-neutral-200"
                          >
                            {eid}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : null;
                      })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            {showEvidence && (
              <div className="mt-4 space-y-2 border-t pt-3">
                {activeBriefing.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border bg-white p-3 text-xs dark:bg-[#18191C]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-neutral-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white dark:bg-white dark:text-neutral-900">
                          {ev.id}
                        </span>
                        <span className="font-semibold">{ev.source}</span>
                        {ev.period && (
                          <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                            口径期：{ev.period}
                          </span>
                        )}
                      </div>
                      <a
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                      >
                        打开原文
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <div className="mt-1 font-medium text-neutral-800 dark:text-neutral-200">
                      {ev.title}
                    </div>
                    {ev.excerpt && (
                      <p className="mt-1 leading-relaxed text-neutral-500 dark:text-neutral-400">
                        {ev.excerpt}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Today's Secondary Flashes (Max 2) */}
      {activeBriefing.flashes.length > 0 && (
        <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {activeBriefing.flashes.map((flash, idx) => (
            <div
              key={idx}
              className="rounded-2xl border bg-white p-4 shadow-xs dark:bg-[#18191C]"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                    简讯 {idx + 1} · {REGION_LABEL[flash.region]}
                  </span>
                  <span className="text-neutral-500">{flash.topic}</span>
                </div>
                {flash.url && (
                  <a
                    href={flash.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-blue-600 hover:underline dark:text-blue-400"
                  >
                    原件
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <h3 className="mt-2 text-sm font-semibold leading-snug">
                {flash.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                {flash.summary}
              </p>
              <div className="mt-2.5 rounded-lg bg-blue-50/70 px-2.5 py-1.5 text-xs text-blue-900 dark:bg-blue-500/10 dark:text-blue-200">
                <span className="font-semibold">机理点睛：</span>
                {flash.mechanismNote}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Section 2: Macro Transmission Chain */}
      {activeBriefing.transmissionChain.length > 0 && (
        <section className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold">
              ② 世界运行机理：宏观传导链拆解
            </h2>
          </div>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            看清「谁先行动 → 什么经济变量变了 → 怎么打到资产价格」，重点盯住每一步的成立条件与最脆弱环节
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {activeBriefing.transmissionChain.map((step, i) => (
              <div
                key={i}
                className="relative flex flex-col justify-between rounded-xl border bg-[#FAF9F6] p-4 dark:bg-[#202227]"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-md bg-indigo-600 px-2 py-0.5 font-mono font-semibold text-white">
                      STEP {i + 1}
                    </span>
                    <span className="font-medium text-neutral-600 dark:text-neutral-300">
                      {step.actor}
                    </span>
                  </div>
                  <div className="mt-2.5 text-sm font-semibold leading-snug">
                    {step.action}
                  </div>
                  <div className="mt-2 space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                    <div>
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        核心变量：
                      </span>
                      {step.variable}
                    </div>
                    <div>
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        资产传导：
                      </span>
                      {step.assetImpact}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t pt-2.5 text-[11px] leading-relaxed">
                  <div className="text-emerald-700 dark:text-emerald-300">
                    <span className="font-semibold">成立条件：</span>
                    {step.condition}
                  </div>
                  {step.weakestLink && (
                    <div className="text-amber-700 dark:text-amber-300">
                      <span className="font-semibold">脆弱环节：</span>
                      {step.weakestLink}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Dual-AI Independent Analysis (Gemini vs GPT) */}
      {activeBriefing.views.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold">
                ③ 双模型背靠背独立研判（Gemini × GPT）
              </h2>
            </div>
            <span className="text-xs text-neutral-500">
              基于同一份冻结证据包独立作答，拒绝互相附和
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[geminiView, gptView].filter(Boolean).map((view) => {
              if (!view) return null;
              const isGemini = view.modelId === "gemini";
              return (
                <div
                  key={view.modelId}
                  className={`rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C] ${
                    isGemini
                      ? "border-t-4 border-t-blue-600"
                      : "border-t-4 border-t-emerald-600"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-white ${
                          isGemini ? "bg-blue-600" : "bg-emerald-600"
                        }`}
                      >
                        <Bot className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold">
                          {view.modelLabel}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {view.role}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 rounded-xl bg-[#FAF9F6] p-3 text-sm font-semibold leading-snug dark:bg-[#202227]">
                    “{view.headlineThesis}”
                  </div>

                  <ul className="mt-3.5 space-y-2 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                    {view.reasoning.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <ArrowDownRight
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isGemini ? "text-blue-600" : "text-emerald-600"
                          }`}
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Cross-market Matrix */}
                  <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl border p-3 text-xs sm:grid-cols-3">
                    <div>
                      <div className="font-semibold text-neutral-500">美股映射</div>
                      <p className="mt-1 leading-relaxed text-neutral-800 dark:text-neutral-200">
                        {view.crossMarketImpact.usStocks}
                      </p>
                    </div>
                    <div className="border-t pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2.5">
                      <div className="font-semibold text-neutral-500">A股/港股</div>
                      <p className="mt-1 leading-relaxed text-neutral-800 dark:text-neutral-200">
                        {view.crossMarketImpact.aShares}
                      </p>
                    </div>
                    <div className="border-t pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2.5">
                      <div className="font-semibold text-neutral-500">利率与汇率</div>
                      <p className="mt-1 leading-relaxed text-neutral-800 dark:text-neutral-200">
                        {view.crossMarketImpact.ratesAndFx}
                      </p>
                    </div>
                  </div>

                  {view.technicalLens && (
                    <div className="mt-3 rounded-xl bg-violet-50/70 p-3 text-xs leading-relaxed text-violet-950 dark:bg-violet-500/10 dark:text-violet-200">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <TrendingUp className="h-3.5 w-3.5" />
                        <span>技术面与量价结构观察</span>
                      </div>
                      <p className="mt-1">{view.technicalLens}</p>
                    </div>
                  )}

                  <div className="mt-3 space-y-1.5 border-t pt-3 text-xs leading-relaxed">
                    <div className="text-neutral-600 dark:text-neutral-400">
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        竞争性假设：
                      </span>
                      {view.alternativeHypothesis}
                    </div>
                    <div className="text-amber-700 dark:text-amber-300">
                      <span className="font-semibold">证伪信号：</span>
                      {view.falsificationSignal}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Consensus & Divergences */}
          {(activeBriefing.consensus.length > 0 ||
            activeBriefing.divergences.length > 0) && (
            <div className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-semibold">
                  共识与核心分歧（真正值得研究的边界）
                </h3>
              </div>

              {activeBriefing.consensus.length > 0 && (
                <div className="mt-3 rounded-xl bg-emerald-50/60 p-3.5 dark:bg-emerald-500/10">
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    双方共识（基于同一证据包一致确认）
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                    {activeBriefing.consensus.map((c, idx) => (
                      <li key={idx}>• {c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeBriefing.divergences.length > 0 && (
                <div className="mt-3 space-y-3">
                  {activeBriefing.divergences.map((d, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border bg-[#FAF9F6] p-4 text-xs dark:bg-[#202227]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-amber-700 dark:text-amber-300">
                          分歧 {idx + 1}：{d.dimension}
                        </span>
                        <span className="rounded bg-neutral-200/80 px-2 py-0.5 text-[11px] text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                          复查时点：{d.checkBy}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="rounded-lg border bg-white p-2.5 dark:bg-[#18191C]">
                          <div className="font-semibold text-blue-600 dark:text-blue-400">
                            Gemini 观点
                          </div>
                          <p className="mt-1 leading-relaxed text-neutral-700 dark:text-neutral-300">
                            {d.geminiPosition}
                          </p>
                        </div>
                        <div className="rounded-lg border bg-white p-2.5 dark:bg-[#18191C]">
                          <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                            GPT 观点
                          </div>
                          <p className="mt-1 leading-relaxed text-neutral-700 dark:text-neutral-300">
                            {d.gptPosition}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 space-y-1 leading-relaxed text-neutral-600 dark:text-neutral-400">
                        <div>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            核心分歧假设：
                          </span>
                          {d.keyAssumption}
                        </div>
                        <div>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            怎么分辨谁对：
                          </span>
                          {d.decidingSignal}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Section 4: Learning Loop (Concept Card + Active Recall Drill + Watch List) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Concept Card */}
        <div className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-5 dark:bg-[#18191C]">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold">④ 今日进阶概念词卡</h2>
          </div>

          <div className="mt-3">
            <div className="text-lg font-bold tracking-tight">
              {activeBriefing.concept.term}
            </div>
            {activeBriefing.concept.englishTerm && (
              <div className="font-mono text-xs text-neutral-400">
                {activeBriefing.concept.englishTerm}
              </div>
            )}
          </div>

          <div className="mt-3 rounded-xl bg-blue-50/70 p-3 text-xs font-medium leading-relaxed text-blue-950 dark:bg-blue-500/10 dark:text-blue-100">
            {activeBriefing.concept.oneLiner}
          </div>

          <div className="mt-3.5 space-y-3 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
            {activeBriefing.concept.mechanism && (
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  底层运行机制
                </div>
                <p className="mt-1">{activeBriefing.concept.mechanism}</p>
              </div>
            )}
            {activeBriefing.concept.todayExample && (
              <div>
                <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                  映射本期新闻
                </div>
                <p className="mt-1">{activeBriefing.concept.todayExample}</p>
              </div>
            )}
            {activeBriefing.concept.commonTrap && (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>进阶常见误区</span>
                </div>
                <p className="mt-1">{activeBriefing.concept.commonTrap}</p>
              </div>
            )}
          </div>
        </div>

        {/* Active Recall Drill + Watch List */}
        <div className="space-y-6 lg:col-span-7">
          {/* Interactive Drill */}
          <div className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                <h2 className="text-base font-semibold">
                  ⑤ 3 分钟主动思考题（先答后看）
                </h2>
              </div>
              {attempt.revealed && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  已完成对答案
                </span>
              )}
            </div>

            <p className="mt-3 text-sm font-medium leading-relaxed">
              {activeBriefing.drill.question}
            </p>

            <textarea
              value={attempt.userAnswer}
              onChange={(e) =>
                onSaveAttempt(activeBriefing.id, { userAnswer: e.target.value })
              }
              rows={3}
              placeholder="先用 2~3 句话写下你的推导（自动保存在本地，不用写完美，重点是先独立思考）..."
              className="mt-3 w-full rounded-xl border bg-[#FAF9F6] p-3 text-sm leading-relaxed outline-none focus:border-blue-500 dark:bg-[#202227]"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => setShowHint((h) => !h)}
                className="text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                {showHint ? "隐藏提示" : "需要一点提示？"}
              </button>
              <button
                onClick={() =>
                  onSaveAttempt(activeBriefing.id, {
                    revealed: !attempt.revealed,
                    completedAt: new Date().toISOString(),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
              >
                <Eye className="h-3.5 w-3.5" />
                {attempt.revealed ? "收起参考解析" : "查看参考解析"}
              </button>
            </div>

            {showHint && activeBriefing.drill.hint && (
              <div className="mt-3 rounded-xl bg-neutral-100 p-3 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                <span className="font-semibold">思路提示：</span>
                {activeBriefing.drill.hint}
              </div>
            )}

            {attempt.revealed && (
              <div className="mt-3 space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100">
                <div className="font-semibold">参考解析</div>
                <p>{activeBriefing.drill.referenceAnswer}</p>
                {activeBriefing.drill.keyTakeaway && (
                  <div className="border-t border-emerald-200/70 pt-2 font-medium dark:border-emerald-500/20">
                    核心记住：{activeBriefing.drill.keyTakeaway}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Watch List & Verification */}
          <div className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-rose-500" />
              <h2 className="text-base font-semibold">
                ⑥ 后续验证点（如果看到 X，我会修正 Y）
              </h2>
            </div>

            <div className="mt-3 space-y-2.5">
              {activeBriefing.watchList.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border bg-[#FAF9F6] p-3 text-xs leading-relaxed dark:bg-[#202227]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                      {w.indicator}
                    </span>
                    <span className="rounded bg-neutral-200/80 px-2 py-0.5 text-[11px] text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                      观察期限：{w.dueDate}
                    </span>
                  </div>
                  <div className="mt-1.5 text-neutral-700 dark:text-neutral-300">
                    <span className="font-semibold">触发条件：</span>
                    {w.triggerCondition}
                  </div>
                  <div className="mt-0.5 text-neutral-600 dark:text-neutral-400">
                    <span className="font-semibold">判断修正：</span>
                    {w.implication}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <label className="text-xs font-medium text-neutral-500">
                我的个人观察/交易纪律备忘（自动保存）
              </label>
              <input
                type="text"
                value={attempt.watchNote}
                onChange={(e) =>
                  onSaveAttempt(activeBriefing.id, { watchNote: e.target.value })
                }
                placeholder="例如：如果美债 10Y 放量站上 X%，暂缓加仓高估值成长股..."
                className="mt-1.5 w-full rounded-xl border bg-[#FAF9F6] px-3 py-2 text-xs outline-none focus:border-blue-500 dark:bg-[#202227]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
