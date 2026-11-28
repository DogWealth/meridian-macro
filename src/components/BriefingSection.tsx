"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type {
  DailyBriefing,
  DrillUserAttempt,
  ModelView,
  NavTab,
  RegionTag,
  VerifiedFact,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

interface BriefingSectionProps {
  briefings: DailyBriefing[];
  selectedBriefingId?: string | null;
  onSelectBriefingId?: (id: string) => void;
  loading: boolean;
  error: string | null;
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

const STATUS_NOTE: Record<DailyBriefing["status"], string | null> = {
  dual_model: null,
  single_model: "单模型降级版",
  facts_only: "仅核验事实版",
  delayed: "本期延迟",
};

interface DataStripMetric {
  id: string;
  value: string;
  label: string;
  context: string;
  evidenceId?: string;
}

function extractQuantitativeMetrics(facts: VerifiedFact[]): DataStripMetric[] {
  const results: DataStripMetric[] = [];
  for (const fact of facts) {
    if (!fact.metric) continue;
    const match = fact.metric.match(/([+-]?\d+(?:\.\d+)?%|[+-]?\d+(?:\.\d+)?\s*(?:bp|点|万亿|亿美元|亿元))/i);
    if (!match) continue;
    const value = match[1].trim();
    const label = fact.metric
      .replace(match[0], "")
      .replace(/[：:·\-—]+$/g, "")
      .trim();
    const shortContext = fact.text.split(/[，。；]/)[0] || fact.text;
    results.push({
      id: fact.id,
      value,
      label: label || "核心指标",
      context: shortContext.slice(0, 28),
      evidenceId: fact.evidenceIds[0],
    });
    if (results.length >= 3) break;
  }
  return results;
}

export function BriefingSection({
  briefings,
  selectedBriefingId,
  onSelectBriefingId,
  loading,
  error,
  attempts,
  onSaveAttempt,
  onRefresh,
  onNavigate,
}: BriefingSectionProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null
  );
  const selectedId = selectedBriefingId ?? internalSelectedId;
  const [activeSectionId, setActiveSectionId] = useState<string>("hero");
  const [tocOpenMobile, setTocOpenMobile] = useState(false);

  // Progressive disclosure states
  const [showFactsDrawer, setShowFactsDrawer] = useState(false);
  const [showFlashesExpanded, setShowFlashesExpanded] = useState(false);
  const [activePathIdx, setActivePathIdx] = useState(0);
  const [activeNodeIdx, setActiveNodeIdx] = useState<number | null>(null);
  const [expandedModel, setExpandedModel] = useState<"gemini" | "gpt" | null>(null);
  const [showAllDivergences, setShowAllDivergences] = useState(false);
  const [showConceptDetail, setShowConceptDetail] = useState(false);
  const [showDrillEditor, setShowDrillEditor] = useState(false);
  const [showDrillHint, setShowDrillHint] = useState(false);
  const [showWatchExpanded, setShowWatchExpanded] = useState(false);

  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedId) {
      const found = briefings.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return briefings[0];
  }, [briefings, selectedId]);

  // Reset disclosure states cleanly when switching editions
  const handleSelectEdition = (id: string) => {
    setInternalSelectedId(id);
    onSelectBriefingId?.(id);
    setShowFactsDrawer(false);
    setShowFlashesExpanded(false);
    setActivePathIdx(0);
    setActiveNodeIdx(null);
    setExpandedModel(null);
    setShowAllDivergences(false);
    setShowConceptDetail(false);
    setShowDrillEditor(false);
    setShowDrillHint(false);
    setShowWatchExpanded(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const evidenceMap = useMemo(() => {
    const map = new Map<string, DailyBriefing["evidence"][number]>();
    if (!activeBriefing) return map;
    for (const ev of activeBriefing.evidence) {
      map.set(ev.id, ev);
    }
    return map;
  }, [activeBriefing]);

  const dataStrip = useMemo(
    () =>
      activeBriefing
        ? extractQuantitativeMetrics(activeBriefing.verifiedFacts)
        : [],
    [activeBriefing]
  );

  const tocItems = useMemo(() => {
    if (!activeBriefing) return [];
    const items: Array<{ id: string; label: string }> = [
      { id: "hero", label: "本期导读" },
    ];
    if (activeBriefing.flashes.length > 0) {
      items.push({ id: "flashes", label: "两则简讯" });
    }
    if (activeBriefing.transmissionChain.length > 0) {
      items.push({ id: "transmission", label: "宏观传导图" });
    }
    if (activeBriefing.views.length > 0) {
      items.push({ id: "debate", label: "双模型交锋" });
    }
    items.push({ id: "study", label: "概念与思考" });
    if (activeBriefing.watchList.length > 0) {
      items.push({ id: "watch", label: "验证清单" });
    }
    return items;
  }, [activeBriefing]);

  // Scrollspy for sticky TOC
  useEffect(() => {
    if (tocItems.length === 0) return;
    const handleScroll = () => {
      let current = tocItems[0].id;
      for (const item of tocItems) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 140) {
          current = item.id;
        }
      }
      setActiveSectionId(current);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [tocItems]);

  // First-load editorial skeleton
  if (loading && briefings.length === 0) {
    return (
      <div className="mx-auto max-w-[832px] space-y-8 py-6">
        <div className="h-4 w-56 animate-pulse rounded bg-inset" />
        <div className="space-y-3">
          <div className="h-12 w-11/12 animate-pulse rounded bg-inset" />
          <div className="h-12 w-3/4 animate-pulse rounded bg-inset" />
        </div>
        <div className="h-16 w-4/5 animate-pulse rounded bg-inset" />
        <div className="grid grid-cols-3 gap-6 border-t-2 border-rule pt-6">
          <div className="h-20 animate-pulse rounded bg-inset" />
          <div className="h-20 animate-pulse rounded bg-inset" />
          <div className="h-20 animate-pulse rounded bg-inset" />
        </div>
      </div>
    );
  }

  if (error && !activeBriefing) {
    return (
      <div className="mx-auto max-w-[680px] border-t-2 border-danger py-12">
        <p className="font-editorial text-2xl font-semibold text-ink">
          研报加载暂时中断
        </p>
        <p className="mt-3 text-[16px] leading-[1.75] text-muted">{error}</p>
        <button
          onClick={onRefresh}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
        >
          <RefreshCw className="h-4 w-4" />
          重新拉取研报
        </button>
      </div>
    );
  }

  if (!activeBriefing) {
    return (
      <div className="mx-auto max-w-[680px] border-t-2 border-brand py-14">
        <p className="text-[13px] tracking-wider text-muted uppercase">
          DailyDesk · 财经早刊
        </p>
        <h1 className="font-editorial mt-3 text-3xl font-bold leading-snug text-ink">
          尚无已发布的双 AI 研报
        </h1>
        <p className="mt-4 text-[17px] leading-[1.8] text-muted">
          云端定时任务生成每日研报并投递至{" "}
          <code className="font-numeric rounded bg-inset px-1.5 py-0.5 text-[14px] text-ink">
            POST /api/briefings
          </code>{" "}
          后，这里会呈现完整晨报。你可以先浏览实时财经新闻库。
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            onClick={onRefresh}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-control px-4 text-[14px] font-medium text-ink transition hover:bg-inset"
          >
            <RefreshCw className="h-4 w-4" />
            检查新刊
          </button>
          <button
            onClick={() => onNavigate("news")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
          >
            浏览财经新闻库
            <ArrowRight className="h-4 w-4" />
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

  const geminiView = activeBriefing.views.find((v) => v.modelId === "gemini");
  const gptView = activeBriefing.views.find((v) => v.modelId === "gpt");
  const leadDivergence = activeBriefing.divergences[0] ?? null;
  const activePath =
    activeBriefing.transmissionChain[activePathIdx] ??
    activeBriefing.transmissionChain[0] ??
    null;
  const statusNote = STATUS_NOTE[activeBriefing.status];
  const expandedModelView: ModelView | null =
    expandedModel === "gemini"
      ? geminiView ?? null
      : expandedModel === "gpt"
        ? gptView ?? null
        : null;

  const hasTransmission = activeBriefing.transmissionChain.length > 0;
  const hasDraft = Boolean(attempt.userAnswer.trim());

  const renderEvidenceChip = (eid: string) => {
    const ev = evidenceMap.get(eid);
    if (!ev) return null;
    return (
      <a
        key={eid}
        href={ev.url}
        target="_blank"
        rel="noopener noreferrer"
        title={`${ev.source} · ${ev.title}`}
        className="font-numeric inline-flex items-center gap-0.5 rounded-[4px] border border-rule bg-surface px-1.5 py-0.5 text-[12px] text-muted transition hover:border-brand hover:text-brand"
      >
        {eid}
        <ExternalLink className="h-2.5 w-2.5" />
      </a>
    );
  };

  return (
    <div className="relative xl:grid xl:grid-cols-[1fr_minmax(0,832px)_1fr] xl:gap-10">
      {/* Left Balance Spacer on Ultra-wide */}
      <div className="hidden xl:block" aria-hidden="true" />

      {/* Center Editorial Column (max 832px) */}
      <article className="mx-auto w-full max-w-[832px]">
        {/* ==================== HERO & DATA STRIP ==================== */}
        <section id="hero">
          {/* Issue Meta Row */}
          <div className="flex flex-wrap items-center justify-between gap-y-2 text-[13px] text-muted">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-numeric font-medium text-ink">
                {activeBriefing.editionDate}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeBriefing.topic}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeBriefing.regions.map((r) => REGION_LABEL[r]).join(" / ")}
              </span>
              <span aria-hidden="true">·</span>
              <span>约 {activeBriefing.readingMinutes} 分钟</span>
              {statusNote && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="rounded-[4px] bg-caution-wash px-1.5 py-0.5 text-[12px] font-medium text-caution">
                    {statusNote}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              {briefings.length > 1 && (
                <label className="inline-flex items-center gap-1.5">
                  <span className="sr-only">切换往期研报</span>
                  <select
                    value={activeBriefing.id}
                    onChange={(e) => handleSelectEdition(e.target.value)}
                    className="min-h-[36px] rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink outline-none"
                  >
                    {briefings.map((b) => (
                      <option key={b.id} value={b.id}>
                        往期 · {b.editionDate}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium text-brand transition hover:underline underline-offset-4 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                更新研报
              </button>
            </div>
          </div>

          {/* Masthead Serif Headline */}
          <h1 className="font-editorial mt-5 text-[28px] font-bold leading-[1.22] tracking-tight text-ink sm:text-[40px] lg:text-[48px] lg:leading-[1.18] [text-wrap:balance]">
            {activeBriefing.headline}
          </h1>

          {/* Calm Editorial Lead */}
          {activeBriefing.subtitle && (
            <p className="reading-measure mt-5 text-[17px] leading-[1.75] text-muted sm:text-[19px] sm:leading-[1.72]">
              {activeBriefing.subtitle}
            </p>
          )}

          {/* Data Strip (2px Brand Top Rule + Big Tabular Mono Numbers) */}
          {dataStrip.length > 0 && (
            <div className="mt-8 border-t-2 border-brand border-b border-rule py-6">
              <div
                className={`grid grid-cols-1 divide-y divide-rule md:divide-x md:divide-y-0 ${
                  dataStrip.length === 3
                    ? "md:grid-cols-3"
                    : dataStrip.length === 2
                      ? "md:grid-cols-2"
                      : "md:grid-cols-1"
                }`}
              >
                {dataStrip.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-baseline justify-between gap-4 py-3.5 first:pt-0 last:pb-0 md:block md:py-0 ${
                      idx > 0 ? "md:pl-7" : ""
                    } ${idx < dataStrip.length - 1 ? "md:pr-7" : ""}`}
                  >
                    <div className="min-w-0 md:order-2">
                      <div className="text-[14px] font-medium text-ink">
                        {item.label}
                      </div>
                      <div className="mt-0.5 text-[13px] leading-[1.5] text-muted">
                        {item.context}
                      </div>
                    </div>
                    <div className="font-numeric shrink-0 text-[28px] font-medium leading-[1.15] tracking-tight text-ink md:mb-2 md:text-[38px]">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Primary Hero Action Row */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={hasTransmission ? "#transmission" : "#hero"}
                onClick={(e) => {
                  if (!hasTransmission) {
                    e.preventDefault();
                    setShowFactsDrawer(true);
                  }
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
              >
                <span>{hasTransmission ? "看传导链" : "看核验事实"}</span>
                <ArrowDown className="h-4 w-4" />
              </a>

              <button
                onClick={() => setShowFactsDrawer((v) => !v)}
                aria-expanded={showFactsDrawer}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[14px] font-medium text-brand transition hover:underline underline-offset-4"
              >
                <span>
                  {showFactsDrawer
                    ? "收起核验事实"
                    : `查核验事实与原件 (${activeBriefing.evidence.length})`}
                </span>
                {showFactsDrawer ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>

            {activeBriefing.assets.length > 0 && (
              <div className="text-[13px] text-muted">
                关联资产：{activeBriefing.assets.join(" · ")}
              </div>
            )}
          </div>

          {/* Companion Cross-Links to Economics Primer & Technical Analysis */}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-4 text-[14px]">
            <button
              type="button"
              onClick={() => onNavigate("primer")}
              className="inline-flex min-h-[38px] items-center gap-1.5 font-medium text-brand hover:underline underline-offset-4"
            >
              <span>
                概念有点陌生？先读本期《研报前导课》
                {activeBriefing.economicsPrimer?.length
                  ? `（${activeBriefing.economicsPrimer.length} 节小白课）`
                  : ""}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("technical")}
              className="inline-flex min-h-[38px] items-center gap-1.5 font-medium text-muted transition hover:text-brand hover:underline underline-offset-4"
            >
              <span>查看今日四大股市 K 线《盘面技析》</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mobile / Tablet Collapsible TOC */}
          <div className="mt-6 border-t border-rule pt-4 xl:hidden">
            <button
              onClick={() => setTocOpenMobile((v) => !v)}
              aria-expanded={tocOpenMobile}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
            >
              <span>本期目录</span>
              {tocOpenMobile ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {tocOpenMobile && (
              <nav aria-label="本期目录" className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                {tocItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => setTocOpenMobile(false)}
                    className={`text-[14px] ${
                      activeSectionId === item.id
                        ? "font-medium text-brand underline underline-offset-4"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            )}
          </div>

          {/* On-Demand Verified Facts & Raw Evidence Drawer */}
          {showFactsDrawer && (
            <div className="mt-6 rounded-[10px] bg-inset p-6 sm:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
                <h2 className="font-editorial text-[20px] font-semibold text-ink">
                  核验事实与原始证据包
                </h2>
                <span className="font-numeric text-[12px] text-muted">
                  数据截止 {formatRelativeTime(activeBriefing.cutoffAt)} · v
                  {activeBriefing.revision}
                </span>
              </div>

              <ol className="reading-measure mt-5 space-y-4">
                {activeBriefing.verifiedFacts.map((fact, idx) => (
                  <li
                    key={fact.id}
                    className="text-[16px] leading-[1.75] text-ink"
                  >
                    <span className="font-numeric mr-2 text-[13px] font-medium text-muted">
                      0{idx + 1}
                    </span>
                    {fact.metric && (
                      <span className="font-numeric mr-2 font-medium text-brand">
                        [{fact.metric}]
                      </span>
                    )}
                    <span>{fact.text}</span>
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                      {fact.evidenceIds.map(renderEvidenceChip)}
                    </span>
                  </li>
                ))}
              </ol>

              <div className="mt-6 border-t border-rule pt-5">
                <div className="text-[13px] font-medium text-muted">
                  原始信源索引（点击跳转原件）
                </div>
                <div className="mt-3 divide-y divide-rule">
                  {activeBriefing.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-numeric mr-2 text-[12px] font-medium text-brand">
                          {ev.id}
                        </span>
                        <span className="text-[14px] font-medium text-ink">
                          {ev.source}
                        </span>
                        {ev.period && (
                          <span className="ml-2 text-[13px] text-muted">
                            （{ev.period}）
                          </span>
                        )}
                        <div className="mt-0.5 text-[14px] leading-[1.6] text-muted">
                          {ev.title}
                        </div>
                      </div>
                      <a
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                      >
                        原件
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ==================== FLASHES (CONCISE 2-LINE DEFAULT) ==================== */}
        {activeBriefing.flashes.length > 0 && (
          <section
            id="flashes"
            className="mt-12 border-t border-rule pt-8 lg:mt-16"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-editorial text-[22px] font-semibold leading-[1.35] text-ink sm:text-[26px]">
                今日关联简讯
              </h2>
              <button
                onClick={() => setShowFlashesExpanded((v) => !v)}
                aria-expanded={showFlashesExpanded}
                className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-medium text-brand hover:underline underline-offset-4"
              >
                <span>{showFlashesExpanded ? "收起简讯解读" : "展开简讯"}</span>
                {showFlashesExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-4 divide-y divide-rule">
              {activeBriefing.flashes.map((flash, idx) => (
                <div key={idx} className="py-4 first:pt-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="text-[13px] font-medium text-brand">
                        {REGION_LABEL[flash.region]} · {flash.topic}
                      </span>
                      <h3 className="text-[17px] font-medium leading-[1.55] text-ink">
                        {flash.title}
                      </h3>
                    </div>
                    {showFlashesExpanded && flash.url && (
                      <a
                        href={flash.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                      >
                        原文
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {showFlashesExpanded && (
                    <div className="reading-measure mt-3 space-y-2.5 text-[16px] leading-[1.75] text-muted">
                      <p>{flash.summary}</p>
                      <p className="border-l-2 border-brand pl-3.5 text-ink">
                        <span className="font-medium text-brand">机理点睛：</span>
                        {flash.mechanismNote}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================== VISUAL TRANSMISSION CHAIN ==================== */}
        {hasTransmission && activePath && (
          <section
            id="transmission"
            className="mt-14 border-t border-rule pt-10 lg:mt-20 lg:pt-12"
          >
            <div className="flex flex-col gap-2">
              <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[30px]">
                宏观传导图
              </h2>
              <p className="reading-measure text-[16px] leading-[1.7] text-muted">
                切换不同经济主体路径，点击任意圆节点查看成立条件与最脆弱环节。
              </p>
            </div>

            {/* Pathway Switcher */}
            {activeBriefing.transmissionChain.length > 1 && (
              <div
                role="group"
                aria-label="选择宏观传导路径"
                className="mt-6 flex flex-wrap gap-2 border-b border-rule pb-4"
              >
                {activeBriefing.transmissionChain.map((step, idx) => {
                  const selected = idx === activePathIdx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setActivePathIdx(idx);
                        setActiveNodeIdx(null);
                      }}
                      className={`min-h-[44px] rounded-[6px] px-3.5 text-[14px] font-medium transition ${
                        selected
                          ? "bg-brand-wash text-brand"
                          : "text-muted hover:bg-inset hover:text-ink"
                      }`}
                    >
                      <span className="font-numeric mr-1.5 text-[12px]">
                        0{idx + 1}
                      </span>
                      {step.actor}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3-Node Visual Diagram: Horizontal on Desktop, Vertical Rail on Mobile */}
            {(() => {
              const nodes = [
                {
                  stepLabel: "01 触发因素",
                  title: activePath.actor,
                  summary: activePath.action,
                  detailTitle: "触发行为与边际变化",
                  detailBody: `${activePath.actor}：${activePath.action}`,
                },
                {
                  stepLabel: "02 传导变量",
                  title: "核心定价变量",
                  summary: activePath.variable,
                  detailTitle: "传导中介变量与成立条件",
                  detailBody: activePath.variable,
                },
                {
                  stepLabel: "03 资产影响",
                  title: "跨市场映射",
                  summary: activePath.assetImpact,
                  detailTitle: "对股债汇的传导结果",
                  detailBody: activePath.assetImpact,
                },
              ];

              return (
                <div className="mt-8">
                  {/* Desktop Horizontal Track */}
                  <div className="relative hidden md:block">
                    {/* Connecting Line */}
                    <div
                      aria-hidden="true"
                      className="absolute top-[19px] right-[16%] left-[16%] h-[1px] bg-rule"
                    />
                    <div className="relative grid grid-cols-3 gap-6">
                      {nodes.map((node, nIdx) => {
                        const expanded = activeNodeIdx === nIdx;
                        return (
                          <div key={nIdx} className="relative flex flex-col items-start">
                            {/* Arrowhead between nodes */}
                            {nIdx < 2 && (
                              <ChevronRight
                                aria-hidden="true"
                                className="absolute top-[11px] -right-4 h-4 w-4 text-muted"
                              />
                            )}
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() =>
                                setActiveNodeIdx(expanded ? null : nIdx)
                              }
                              className="group flex w-full flex-col items-start text-left"
                            >
                              <div className="flex items-center gap-3 bg-paper pr-3">
                                <span
                                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-numeric text-[13px] font-medium transition ${
                                    expanded
                                      ? "border-brand bg-brand text-on-brand"
                                      : "border-brand bg-paper text-brand group-hover:bg-brand-wash"
                                  }`}
                                >
                                  0{nIdx + 1}
                                </span>
                                <span className="text-[13px] font-medium text-muted group-hover:text-ink">
                                  {node.stepLabel.slice(3)}
                                </span>
                              </div>
                              <div className="mt-4 pr-2 text-[16px] font-medium leading-[1.6] text-ink group-hover:text-brand">
                                {node.summary}
                              </div>
                              <span className="mt-2 text-[13px] text-brand opacity-85 group-hover:underline underline-offset-4">
                                {expanded ? "收起详情" : "查看条件与脆弱点"}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Vertical Rail */}
                  <div className="relative space-y-6 md:hidden">
                    <div
                      aria-hidden="true"
                      className="absolute top-5 bottom-5 left-[19px] w-[1px] bg-rule"
                    />
                    {nodes.map((node, nIdx) => {
                      const expanded = activeNodeIdx === nIdx;
                      return (
                        <button
                          key={nIdx}
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setActiveNodeIdx(expanded ? null : nIdx)
                          }
                          className="relative flex w-full items-start gap-4 text-left"
                        >
                          <span
                            className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 font-numeric text-[13px] font-medium transition ${
                              expanded
                                ? "border-brand bg-brand text-on-brand"
                                : "border-brand bg-paper text-brand"
                            }`}
                          >
                            0{nIdx + 1}
                          </span>
                          <div className="min-w-0 flex-1 pt-1">
                            <div className="text-[13px] font-medium text-muted">
                              {node.stepLabel.slice(3)}
                            </div>
                            <div className="mt-1 text-[16px] font-medium leading-[1.6] text-ink">
                              {node.summary}
                            </div>
                            <span className="mt-1.5 inline-block text-[13px] text-brand">
                              {expanded ? "收起详情" : "点击展开条件"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Shared Node Detail Panel */}
                  {activeNodeIdx !== null && (
                    <div className="mt-6 rounded-[10px] bg-inset p-6 sm:p-7">
                      <div className="reading-measure space-y-4">
                        <div className="text-[13px] font-medium text-brand">
                          {nodes[activeNodeIdx].stepLabel} ·{" "}
                          {nodes[activeNodeIdx].detailTitle}
                        </div>
                        <p className="text-[17px] leading-[1.8] text-ink">
                          {nodes[activeNodeIdx].detailBody}
                        </p>
                        <div className="space-y-3 border-t border-rule pt-4 text-[16px] leading-[1.75]">
                          <div>
                            <span className="font-medium text-brand">
                              成立条件：
                            </span>
                            <span className="text-ink">
                              {activePath.condition}
                            </span>
                          </div>
                          {activePath.weakestLink && (
                            <div className="rounded-[6px] bg-caution-wash px-4 py-3 text-caution">
                              <span className="font-medium">最脆弱一环：</span>
                              {activePath.weakestLink}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </section>
        )}

        {/* ==================== GEMINI × GPT DEBATE STAGE ==================== */}
        {activeBriefing.views.length > 0 && (
          <section
            id="debate"
            className="mt-14 border-t border-rule pt-10 lg:mt-20 lg:pt-12"
          >
            <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[30px]">
              Gemini × GPT 观点交锋
            </h2>

            {/* Core Question Being Debated */}
            {leadDivergence ? (
              <p className="reading-measure mt-3 text-[18px] font-medium leading-[1.65] text-ink sm:text-[20px]">
                核心争议：{leadDivergence.dimension}
              </p>
            ) : (
              <p className="reading-measure mt-3 text-[16px] leading-[1.7] text-muted">
                两套模型基于同一份冻结证据包背靠背独立完成研判。
              </p>
            )}

            {/* Two-Column Clean Stance Comparison */}
            <div
              className={`mt-7 grid grid-cols-1 gap-8 border-t border-rule pt-7 ${
                geminiView && gptView
                  ? "md:grid-cols-2 md:gap-0 md:divide-x md:divide-rule"
                  : ""
              }`}
            >
              {geminiView && (
                <div className={gptView ? "md:pr-8" : ""}>
                  <div className="flex items-center justify-between border-t-2 border-gemini pt-3">
                    <span className="text-[14px] font-semibold text-gemini">
                      {geminiView.modelLabel}
                    </span>
                    <span className="text-[13px] text-muted">
                      {geminiView.role}
                    </span>
                  </div>
                  <p className="mt-4 text-[17px] leading-[1.8] text-ink">
                    {leadDivergence
                      ? leadDivergence.geminiPosition
                      : geminiView.headlineThesis}
                  </p>
                </div>
              )}

              {gptView && (
                <div className={geminiView ? "md:pl-8" : ""}>
                  <div className="flex items-center justify-between border-t-2 border-gpt pt-3">
                    <span className="text-[14px] font-semibold text-gpt">
                      {gptView.modelLabel}
                    </span>
                    <span className="text-[13px] text-muted">
                      {gptView.role}
                    </span>
                  </div>
                  <p className="mt-4 text-[17px] leading-[1.8] text-ink">
                    {leadDivergence
                      ? leadDivergence.gptPosition
                      : gptView.headlineThesis}
                  </p>
                </div>
              )}
            </div>

            {/* Shared Deciding Signal Spanning Full Column */}
            {leadDivergence && (
              <div className="mt-7 border-t border-b border-rule py-4 text-[15px] leading-[1.75] text-ink">
                <span className="font-medium text-brand">共同验证线索：</span>
                <span>{leadDivergence.decidingSignal}</span>
                <span className="ml-2 text-[13px] text-muted">
                  （复查时点：{leadDivergence.checkBy}）
                </span>
              </div>
            )}

            {/* Progressive Disclosure Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {geminiView && (
                <button
                  type="button"
                  aria-expanded={expandedModel === "gemini"}
                  onClick={() =>
                    setExpandedModel(expandedModel === "gemini" ? null : "gemini")
                  }
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border px-4 text-[14px] font-medium transition ${
                    expandedModel === "gemini"
                      ? "border-gemini bg-gemini-wash text-gemini"
                      : "border-control text-ink hover:bg-inset"
                  }`}
                >
                  <span>
                    {expandedModel === "gemini"
                      ? "收起 Gemini 论证"
                      : "读 Gemini 完整论证"}
                  </span>
                  {expandedModel === "gemini" ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              )}

              {gptView && (
                <button
                  type="button"
                  aria-expanded={expandedModel === "gpt"}
                  onClick={() =>
                    setExpandedModel(expandedModel === "gpt" ? null : "gpt")
                  }
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border px-4 text-[14px] font-medium transition ${
                    expandedModel === "gpt"
                      ? "border-gpt bg-gpt-wash text-gpt"
                      : "border-control text-ink hover:bg-inset"
                  }`}
                >
                  <span>
                    {expandedModel === "gpt"
                      ? "收起 GPT 论证"
                      : "读 GPT 完整论证"}
                  </span>
                  {expandedModel === "gpt" ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              )}

              {(activeBriefing.consensus.length > 0 ||
                activeBriefing.divergences.length > 1) && (
                <button
                  type="button"
                  aria-expanded={showAllDivergences}
                  onClick={() => setShowAllDivergences((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1 px-2 text-[14px] font-medium text-brand hover:underline underline-offset-4"
                >
                  <span>
                    {showAllDivergences
                      ? "收起共识与其余分歧"
                      : "查看双方共识与其余分歧"}
                  </span>
                  {showAllDivergences ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>

            {/* Single-Column Expanded Model Essay (Comfortable 40em Reading Measure) */}
            {expandedModelView && (
              <div className="mt-6 rounded-[10px] bg-inset p-6 sm:p-8">
                <div className="reading-measure">
                  <div
                    className={`border-l-2 pl-4 ${
                      expandedModelView.modelId === "gemini"
                        ? "border-gemini"
                        : "border-gpt"
                    }`}
                  >
                    <div
                      className={`text-[13px] font-semibold ${
                        expandedModelView.modelId === "gemini"
                          ? "text-gemini"
                          : "text-gpt"
                      }`}
                    >
                      {expandedModelView.modelLabel} · {expandedModelView.role}
                    </div>
                    <p className="font-editorial mt-1.5 text-[20px] font-semibold leading-[1.5] text-ink">
                      {expandedModelView.headlineThesis}
                    </p>
                  </div>

                  {/* Reasoning Paragraphs */}
                  <div className="mt-6 space-y-4 text-[17px] leading-[1.8] text-ink">
                    {expandedModelView.reasoning.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>

                  {/* Vertical Cross-Market Mapping */}
                  <div className="mt-7 divide-y divide-rule border-t border-b border-rule">
                    <div className="py-4">
                      <div className="text-[13px] font-semibold text-muted">
                        美股映射
                      </div>
                      <p className="mt-1.5 text-[16px] leading-[1.75] text-ink">
                        {expandedModelView.crossMarketImpact.usStocks}
                      </p>
                    </div>
                    <div className="py-4">
                      <div className="text-[13px] font-semibold text-muted">
                        A 股与港股
                      </div>
                      <p className="mt-1.5 text-[16px] leading-[1.75] text-ink">
                        {expandedModelView.crossMarketImpact.aShares}
                      </p>
                    </div>
                    <div className="py-4">
                      <div className="text-[13px] font-semibold text-muted">
                        利率与汇率
                      </div>
                      <p className="mt-1.5 text-[16px] leading-[1.75] text-ink">
                        {expandedModelView.crossMarketImpact.ratesAndFx}
                      </p>
                    </div>
                    {expandedModelView.technicalLens && (
                      <div className="py-4">
                        <div className="text-[13px] font-semibold text-brand">
                          技术面与量价观察
                        </div>
                        <p className="mt-1.5 text-[16px] leading-[1.75] text-ink">
                          {expandedModelView.technicalLens}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Alternative Hypothesis & Falsification */}
                  <div className="mt-6 space-y-3 text-[16px] leading-[1.75]">
                    <p className="text-ink">
                      <span className="font-medium text-muted">竞争性假设：</span>
                      {expandedModelView.alternativeHypothesis}
                    </p>
                    <p className="rounded-[6px] bg-caution-wash px-4 py-3 text-caution">
                      <span className="font-medium">证伪信号：</span>
                      {expandedModelView.falsificationSignal}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Expanded Consensus & Additional Divergences */}
            {showAllDivergences && (
              <div className="mt-6 space-y-6 rounded-[10px] border border-rule bg-surface p-6 sm:p-7">
                {activeBriefing.consensus.length > 0 && (
                  <div className="reading-measure">
                    <div className="text-[14px] font-semibold text-brand">
                      双方共识（基于同一证据包一致确认）
                    </div>
                    <ul className="mt-3 space-y-3 text-[16px] leading-[1.75] text-ink">
                      {activeBriefing.consensus.map((c, idx) => (
                        <li key={idx} className="flex gap-2.5">
                          <span className="font-numeric text-muted">·</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeBriefing.divergences.length > 1 && (
                  <div className="reading-measure space-y-5 border-t border-rule pt-5">
                    <div className="text-[14px] font-semibold text-caution">
                      其余分歧维度
                    </div>
                    {activeBriefing.divergences.slice(1).map((d, idx) => (
                      <div key={idx} className="space-y-2.5 text-[16px] leading-[1.75]">
                        <div className="font-medium text-ink">
                          {d.dimension}
                        </div>
                        <p className="text-ink">
                          <span className="font-medium text-gemini">Gemini：</span>
                          {d.geminiPosition}
                        </p>
                        <p className="text-ink">
                          <span className="font-medium text-gpt">GPT：</span>
                          {d.gptPosition}
                        </p>
                        <p className="text-[15px] text-muted">
                          <span className="font-medium text-ink">验证信号：</span>
                          {d.decidingSignal}（复查：{d.checkBy}）
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ==================== CONCEPT CARD & ACTIVE DRILL ==================== */}
        <section
          id="study"
          className="mt-14 border-t border-rule pt-10 lg:mt-20 lg:pt-12"
        >
          {/* Concept Card (Signature Inset Paper Card) */}
          <div className="rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:p-8">
            <div className="reading-measure">
              <div className="text-[13px] font-medium tracking-wide text-brand">
                今日进阶概念
              </div>
              <h2 className="font-editorial mt-2 text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
                {activeBriefing.concept.term}
              </h2>
              {activeBriefing.concept.englishTerm && (
                <div className="font-numeric mt-1 text-[13px] text-muted">
                  {activeBriefing.concept.englishTerm}
                </div>
              )}

              <p className="mt-4 text-[17px] leading-[1.75] text-ink sm:text-[18px]">
                {activeBriefing.concept.oneLiner}
              </p>

              <button
                type="button"
                aria-expanded={showConceptDetail}
                onClick={() => setShowConceptDetail((v) => !v)}
                className="mt-5 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-brand hover:underline underline-offset-4"
              >
                <span>
                  {showConceptDetail
                    ? "收起机制与案例"
                    : "展开运行机制、本期例子与常见误区"}
                </span>
                {showConceptDetail ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showConceptDetail && (
                <div className="mt-5 space-y-5 border-t border-rule pt-5 text-[16px] leading-[1.8] text-ink sm:text-[17px]">
                  {activeBriefing.concept.mechanism && (
                    <div>
                      <div className="text-[13px] font-semibold text-muted">
                        底层运行机制
                      </div>
                      <p className="mt-1.5">{activeBriefing.concept.mechanism}</p>
                    </div>
                  )}
                  {activeBriefing.concept.todayExample && (
                    <div>
                      <div className="text-[13px] font-semibold text-muted">
                        映射本期新闻
                      </div>
                      <p className="mt-1.5">
                        {activeBriefing.concept.todayExample}
                      </p>
                    </div>
                  )}
                  {activeBriefing.concept.commonTrap && (
                    <div className="rounded-[6px] bg-caution-wash px-4 py-3.5 text-[15px] leading-[1.75] text-caution">
                      <span className="font-semibold">常见误区：</span>
                      {activeBriefing.concept.commonTrap}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Active Recall Drill */}
          <div className="reading-measure mt-12">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-brand">
                思考题 · 先答后看
              </span>
              {hasDraft && (
                <span className="text-[13px] text-muted">
                  {attempt.revealed ? "已完成对答案" : "已保存草稿"}
                </span>
              )}
            </div>

            <p className="mt-3 text-[18px] font-medium leading-[1.7] text-ink sm:text-[20px]">
              {activeBriefing.drill.question}
            </p>

            {!showDrillEditor ? (
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowDrillEditor(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
                >
                  {hasDraft ? "继续作答" : "写下推导"}
                </button>
                {attempt.revealed && (
                  <button
                    type="button"
                    onClick={() => setShowDrillEditor(true)}
                    className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-brand hover:underline underline-offset-4"
                  >
                    查看已展开的解析
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <textarea
                  autoFocus
                  value={attempt.userAnswer}
                  onChange={(e) =>
                    onSaveAttempt(activeBriefing.id, {
                      userAnswer: e.target.value,
                    })
                  }
                  rows={4}
                  placeholder="用 2~3 句话写下你的判断与依据（自动保存在本机）..."
                  className="w-full rounded-[6px] border border-control bg-surface p-4 text-[16px] leading-[1.75] text-ink placeholder:text-muted/70"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    {activeBriefing.drill.hint && (
                      <button
                        type="button"
                        aria-expanded={showDrillHint}
                        onClick={() => setShowDrillHint((h) => !h)}
                        className="inline-flex min-h-[40px] items-center text-[14px] text-muted hover:text-ink"
                      >
                        {showDrillHint ? "隐藏提示" : "看思路提示"}
                      </button>
                    )}
                    <span className="text-[13px] text-muted">
                      {hasDraft ? "已自动保存草稿" : "输入后自动保存"}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-expanded={attempt.revealed}
                    onClick={() =>
                      onSaveAttempt(activeBriefing.id, {
                        revealed: !attempt.revealed,
                        completedAt: new Date().toISOString(),
                      })
                    }
                    className="inline-flex min-h-[44px] items-center rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
                  >
                    {attempt.revealed ? "收起参考解析" : "查看参考解析"}
                  </button>
                </div>

                {showDrillHint && activeBriefing.drill.hint && (
                  <div className="rounded-[6px] bg-inset px-4 py-3 text-[15px] leading-[1.7] text-muted">
                    <span className="font-medium text-ink">思路提示：</span>
                    {activeBriefing.drill.hint}
                  </div>
                )}

                {attempt.revealed && (
                  <div className="space-y-4 rounded-[10px] border-l-2 border-brand bg-inset p-5 text-[16px] leading-[1.8] text-ink">
                    <div>
                      <div className="text-[13px] font-semibold text-brand">
                        参考解析
                      </div>
                      <p className="mt-1.5">
                        {activeBriefing.drill.referenceAnswer}
                      </p>
                    </div>
                    {activeBriefing.drill.keyTakeaway && (
                      <div className="border-t border-rule pt-3 text-[15px] font-medium text-ink">
                        <span className="text-brand">核心记住：</span>
                        {activeBriefing.drill.keyTakeaway}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ==================== WATCH LIST & VERIFICATION ==================== */}
        {activeBriefing.watchList.length > 0 && (
          <section
            id="watch"
            className="mt-14 border-t border-rule pt-10 lg:mt-20 lg:pt-12"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[30px]">
                  观察与验证清单
                </h2>
                <p className="mt-1 text-[15px] text-muted">
                  记录「如果看到 X，我就修正 Y 判断」
                </p>
              </div>
              <button
                type="button"
                aria-expanded={showWatchExpanded}
                onClick={() => setShowWatchExpanded((v) => !v)}
                className="inline-flex min-h-[44px] items-center gap-1 text-[14px] font-medium text-brand hover:underline underline-offset-4"
              >
                <span>
                  {showWatchExpanded
                    ? "收起详细触发条件"
                    : `展开全部 ${activeBriefing.watchList.length} 项与个人备忘`}
                </span>
                {showWatchExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-5 divide-y divide-rule">
              {(showWatchExpanded
                ? activeBriefing.watchList
                : activeBriefing.watchList.slice(0, 2)
              ).map((w) => (
                <div key={w.id} className="py-5 first:pt-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-[17px] font-medium text-ink">
                      {w.indicator}
                    </h3>
                    <div className="flex items-center gap-2 text-[13px]">
                      <span className="text-muted">{w.dueDate}</span>
                      <span className="rounded-[4px] bg-caution-wash px-2 py-0.5 text-[12px] font-medium text-caution">
                        {w.status === "confirmed"
                          ? "已验证"
                          : w.status === "falsified"
                            ? "已证伪"
                            : "待验证"}
                      </span>
                    </div>
                  </div>

                  {showWatchExpanded && (
                    <div className="reading-measure mt-3 space-y-1.5 text-[16px] leading-[1.75]">
                      <p className="text-ink">
                        <span className="font-medium text-muted">触发条件：</span>
                        {w.triggerCondition}
                      </p>
                      <p className="text-muted">
                        <span className="font-medium text-ink">判断修正：</span>
                        {w.implication}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {showWatchExpanded && (
              <div className="reading-measure mt-6">
                <label className="block text-[14px] font-medium text-muted">
                  我的个人观察与交易纪律备忘（自动保存）
                </label>
                <input
                  type="text"
                  value={attempt.watchNote}
                  onChange={(e) =>
                    onSaveAttempt(activeBriefing.id, {
                      watchNote: e.target.value,
                    })
                  }
                  placeholder="例如：若 2Y 美债同步上移且 RSP 走弱，先降低高估值成长仓位..."
                  className="mt-2 min-h-[44px] w-full rounded-[6px] border border-control bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/70"
                />
              </div>
            )}
          </section>
        )}
      </article>

      {/* Right Sticky Editorial TOC (>=1280px) */}
      <aside className="hidden xl:block">
        <div className="sticky top-28 w-[148px]">
          <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
            本期目录
          </div>
          <nav aria-label="本期目录" className="mt-3 space-y-1 border-l border-rule">
            {tocItems.map((item) => {
              const active = activeSectionId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={active ? "location" : undefined}
                  className={`-ml-[1px] block border-l-2 py-1.5 pl-3 text-[13px] transition ${
                    active
                      ? "border-brand font-medium text-brand"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>
      </aside>
    </div>
  );
}
