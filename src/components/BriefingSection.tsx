"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import type {
  BriefingEvidence,
  BriefingIndustryRipple,
  CrossNavigationTarget,
  DailyBriefing,
  DivergenceVerdict,
  DrillUserAttempt,
  IndustryFeatureArticle,
  IndustryId,
  ModelView,
  PrimerSectionBlock,
  RegionTag,
  VerifiedFact,
  WatchStatus,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";
import { RichEditorialText } from "./RichEditorialText";
import {
  TermPopover,
  useMergedEditorialTerms,
  useTermMastery,
  useTermPopover,
} from "./TermPopover";
import { BriefingULoopTrack } from "./BriefingULoopTrack";

const LazyFormulaMath = dynamic(
  () => import("./FormulaMath").then((m) => m.FormulaMath),
  { ssr: false }
);

interface BriefingSectionProps {
  briefings: DailyBriefing[];
  selectedBriefingId?: string | null;
  onSelectBriefingId?: (id: string) => void;
  highlightAnchorId?: string | null;
  loading: boolean;
  error: string | null;
  attempts: Record<string, DrillUserAttempt>;
  onSaveAttempt: (briefingId: string, patch: Partial<DrillUserAttempt>) => void;
  onRefresh: () => void;
  onJumpToTarget: (target: CrossNavigationTarget) => void;
}

function IndustryRippleLink({ industryId, code, name, triggerLabel, onJumpToTarget }: {
  industryId: IndustryId;
  code: string;
  name: string;
  triggerLabel?: string;
  onJumpToTarget: BriefingSectionProps["onJumpToTarget"];
}) {
  return (
    <button
      type="button"
      onClick={() => onJumpToTarget({ tab: "industries", industryId })}
      className={`inline-flex min-h-9 max-w-full flex-wrap items-center gap-x-1.5 rounded-full px-3 py-1 text-left text-[13px] font-medium hover:underline underline-offset-4 ${
        triggerLabel ? "bg-brand-wash text-brand" : "bg-inset text-ink hover:text-brand"
      }`}
    >
      <span className="font-numeric text-[11px] font-semibold">{code}</span>
      <span>{name}</span>
      {triggerLabel && <span className="border-l border-rule pl-1.5">{triggerLabel}</span>}
    </button>
  );
}

type CompanionArticle = Pick<IndustryFeatureArticle,
  "id" | "industryId" | "title" | "subtitle" | "readingMinutes" | "bridgeToBriefing"
>;

interface BriefingIndustryContextProps {
  ripples: BriefingIndustryRipple[];
  companionArticles: CompanionArticle[];
  evidenceMap: Map<string, BriefingEvidence>;
  onJumpToTarget: BriefingSectionProps["onJumpToTarget"];
}

// Keep the shared interlock dataset out of the root entry chunk.
const LazyBriefingIndustryContext = dynamic(
  () => import("@/lib/industry-interlocks").then(({ INDUSTRY_LABELS }) => {
    return function BriefingIndustryContext({ ripples, companionArticles, evidenceMap, onJumpToTarget }: BriefingIndustryContextProps) {
      const companionStrip = companionArticles.length > 0 && (
        <aside aria-labelledby="briefing-companion-articles" className={`rounded-r-[8px] border-l-2 border-brand bg-inset px-4 py-3 sm:px-5 ${ripples.length ? "" : "mt-6"}`}>
          <h3 id="briefing-companion-articles" className="text-[13px] font-semibold text-brand">
            延伸精读 · 本期行业特写
          </h3>
          <ul className="mt-1 divide-y divide-rule">
            {companionArticles.map((article) => {
              const { code, name } = INDUSTRY_LABELS[article.industryId];
              return (
                <li key={article.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-editorial text-[17px] font-bold leading-snug text-ink">{article.title}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                      <span className="rounded-full bg-brand-wash px-2 py-0.5 font-medium text-brand">
                        <span className="font-numeric">{code}</span> {name}
                      </span>
                      <span>约 {article.readingMinutes} 分钟</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToTarget({
                        tab: "industries",
                        industryId: article.industryId,
                        articleId: article.id,
                      })
                    }
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline underline-offset-4"
                  >
                    精读全文 <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      );

      if (ripples.length === 0) return companionStrip || null;

      return (
        <section id="industry-ripples" className="mt-14 scroll-mt-24 space-y-4 border-t border-rule pt-10">
          <header className="space-y-1.5">
            <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
              实物底盘 · 今日跨行业连锁反应
            </h2>
            <p className="reading-measure text-[15px] leading-[1.7] text-muted">
              盘面涨跌的背后，是实体产业一环扣一环的传导。点击任意行业标签，直接跳进体系课行业图谱深挖底层机制。
            </p>
          </header>
          <ul className="space-y-3">
            {ripples.map((ripple) => (
              <li key={ripple.id} className="min-w-0 rounded-[10px] border border-rule bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <IndustryRippleLink
                    industryId={ripple.triggerIndustryId}
                    {...INDUSTRY_LABELS[ripple.triggerIndustryId]}
                    triggerLabel={ripple.triggerLabel}
                    onJumpToTarget={onJumpToTarget}
                  />
                  <span className="sr-only">波及</span>
                  <span aria-hidden="true" className="text-brand">→</span>
                  {ripple.affectedIndustryIds.map((industryId) => (
                    <IndustryRippleLink
                      key={industryId}
                      industryId={industryId}
                      {...INDUSTRY_LABELS[industryId]}
                      onJumpToTarget={onJumpToTarget}
                    />
                  ))}
                </div>
                <dl className="mt-3 space-y-1.5 border-t border-rule pt-3 text-[14px] leading-[1.75] text-ink">
                  {[
                    { label: "实物与商业卡点", text: ripple.physicalMechanism },
                    { label: "波及面", text: ripple.affectedSummary },
                    { label: "盘面映射", text: ripple.financialReadout },
                  ].map(({ label, text }) => (
                    <div key={label}>
                      <dt className="inline font-semibold text-brand">{label}：</dt>
                      <dd className="inline"><RichEditorialText text={text} evidenceMap={evidenceMap} /></dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          {companionStrip}
        </section>
      );
    };
  }),
  { ssr: false }
);

const REGION_LABEL: Record<RegionTag, string> = {
  US: "美国",
  CN: "中国",
  GLOBAL: "全球",
};

const STATUS_NOTE: Record<DailyBriefing["status"], string | null> = {
  dual_model: null,
  single_model: "单模型版",
  facts_only: "事实速览版",
  delayed: "本期延迟",
};

const VERDICT_STYLE: Record<DivergenceVerdict, string> = {
  lean_gemini: "bg-gemini-wash text-gemini",
  lean_gpt: "bg-gpt-wash text-gpt",
  insufficient_evidence: "bg-caution-wash text-caution",
  awaiting_window_data: "bg-caution-wash text-caution",
};

const WATCH_STATUS_META: Record<
  WatchStatus,
  { label: string; style: string }
> = {
  pending: { label: "待验证", style: "bg-caution-wash text-caution" },
  confirmed: { label: "已验证", style: "bg-brand-wash text-brand" },
  falsified: { label: "已证伪", style: "bg-danger-wash text-danger" },
  insufficient_evidence: {
    label: "证据不足",
    style: "bg-inset text-muted",
  },
};

const FACT_KIND_LABEL: Record<NonNullable<VerifiedFact["kind"]>, string> = {
  actual: "官方实际值",
  consensus: "一致预期",
  market_move: "盘面报道",
  policy_signal: "政策动向",
  media_observation: "媒体观察",
};

interface DataStripMetric {
  id: string;
  value: string;
  label: string;
  context: string;
  period?: string;
  nature?: string;
  needsVerification?: boolean;
  evidenceId?: string;
}

function isCompactNumericValue(value: string): boolean {
  const token = value.trim().normalize("NFKC");
  return token.length <= 10 && (
    token === "待核" ||
    /^[+\-−±]?[¥$€£]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s*(?:%|bp|bps|基点|个百分点|点|倍|万|亿|万亿|元|万元|亿元|万亿元|美元|亿美元|万亿美元))?$/i.test(token)
  );
}

function dataStripPriority(item: DataStripMetric): number {
  if (item.needsVerification || item.value.trim() === "待核") return 2;
  return isCompactNumericValue(item.value) ? 0 : 1;
}

function extractQuantitativeMetrics(facts: VerifiedFact[]): DataStripMetric[] {
  const results: DataStripMetric[] = [];

  for (const fact of facts) {
    if (fact.metricSpec) {
      results.push({
        id: fact.id,
        value: fact.metricSpec.value,
        label: fact.metricSpec.label,
        context: fact.metricSpec.scope,
        period: fact.metricSpec.period,
        nature: fact.metricSpec.nature,
        needsVerification: fact.verificationStatus === "needs_verification",
        evidenceId: fact.evidenceIds[0],
      });
      continue;
    }

    if (!fact.metric) continue;
    const match = fact.metric.match(
      /([+-]?\d+(?:\.\d+)?%|[+-]?\d+(?:\.\d+)?\s*(?:bp|点|万亿|亿美元|亿元))/i
    );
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
      context: shortContext.slice(0, 32),
      needsVerification: fact.verificationStatus === "needs_verification",
      evidenceId: fact.evidenceIds[0],
    });
  }
  return results.sort((a, b) => dataStripPriority(a) - dataStripPriority(b)).slice(0, 3);
}

function PrimerExcerpt({ section, intro }: { section: PrimerSectionBlock; intro?: string }) {
  const { plainAnalogy, formulaBlock } = section;
  return (
    <div className="space-y-3 text-[14px] leading-[1.7] text-ink">
      {intro && <p>{intro}</p>}
      {plainAnalogy && (
        <div>
          <p className="font-semibold">{plainAnalogy.title}</p>
          <p className="mt-1">{plainAnalogy.story}</p>
          <p className="mt-1 text-muted">{plainAnalogy.bridgeToFormal}</p>
        </div>
      )}
      {formulaBlock && (
        <div className="border-t border-rule pt-2">
          <p className="text-[13px] font-medium text-brand">{formulaBlock.title}</p>
          <LazyFormulaMath formula={formulaBlock.formula} displayMode />
        </div>
      )}
    </div>
  );
}

function PrimerKey({
  section,
  number,
  matchedLabel,
  onRead,
  onJumpToMatch,
}: {
  section: PrimerSectionBlock;
  number: number;
  matchedLabel?: string;
  onRead: () => void;
  onJumpToMatch?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const takeaway = section.keyTakeaway || section.summaryLine || section.paragraphs[0];

  return (
    <li className="rounded-[8px] border border-rule bg-inset/70">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start gap-3 rounded-[8px] px-3.5 py-3 text-left transition hover:bg-brand-wash/60 sm:px-4"
      >
        <span className="font-numeric shrink-0 rounded-[4px] bg-brand-wash px-2 py-0.5 text-[12px] font-semibold text-brand">
          钥匙 {String(number).padStart(2, "0")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-editorial block text-[16px] font-semibold leading-[1.4] text-ink">{section.title}</span>
          {takeaway && (
            <span className={`mt-1 block text-[13px] text-muted ${open ? "" : "truncate"}`}>
              {takeaway}
            </span>
          )}
          {matchedLabel && (
            <span className={`mt-1 block text-[12px] font-medium text-brand ${open ? "" : "truncate"}`}>
              对应今日研报：{matchedLabel}
            </span>
          )}
        </span>
        <ChevronDown aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 text-brand ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-rule px-3.5 pb-3 pt-3 sm:px-4">
          <PrimerExcerpt section={section} intro={section.plainAnalogy ? undefined : section.paragraphs[0]} />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 text-[13px] font-medium text-brand">
            <button type="button" onClick={onRead} className="min-h-9 hover:underline underline-offset-4">
              去导读精读这一节 →
            </button>
            {onJumpToMatch && (
              <button type="button" onClick={onJumpToMatch} className="min-h-9 hover:underline underline-offset-4">
                直达研报这一处 ↓
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function PrincipleCard({
  section,
  hint,
  onRead,
}: {
  section?: PrimerSectionBlock;
  hint?: string;
  onRead: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <aside className="rounded-[6px] border-l-2 border-l-brand bg-inset/70 px-3.5 py-3 sm:px-4">
      <p className="text-[13px] font-semibold text-brand">
        <span aria-hidden="true">🔑 </span>原理透视
        {section && <span className="font-medium text-muted"> · 对应导读 {section.numberLabel}《{section.title}》</span>}
      </p>
      <p className="mt-1 text-[14px] leading-[1.7] text-ink">
        {hint || "这一处背后的经济学原理，已收录在本期配套导读中。"}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 text-[13px] font-medium text-brand">
        {section && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex min-h-9 items-center gap-1 hover:underline underline-offset-4"
          >
            {open ? "收起原理卡" : "展开对应原理卡"}
            <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 ${open ? "rotate-180" : ""}`} />
          </button>
        )}
        <button type="button" onClick={onRead} className="min-h-9 hover:underline underline-offset-4">
          去导读精读这一节 →
        </button>
      </div>
      {open && section && (
        <div className="mt-2 rounded-[6px] border border-rule bg-surface p-3">
          <PrimerExcerpt section={section} intro={section.keyTakeaway || section.summaryLine || section.paragraphs[0]} />
        </div>
      )}
    </aside>
  );
}

export function BriefingSection({
  briefings,
  selectedBriefingId,
  onSelectBriefingId,
  highlightAnchorId,
  loading,
  error,
  attempts,
  onSaveAttempt,
  onRefresh,
  onJumpToTarget,
}: BriefingSectionProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null
  );
  const selectedId = selectedBriefingId ?? internalSelectedId;
  const [activeSectionId, setActiveSectionId] = useState<string>("hero");
  const [tocOpenMobile, setTocOpenMobile] = useState(false);

  // Progressive disclosure states (secondary content only)
  const [deepDiveExpanded, setDeepDiveExpanded] = useState(false);
  const [showRawEvidence, setShowRawEvidence] = useState(false);
  const [showFlashesExpanded, setShowFlashesExpanded] = useState(false);
  const [activePathIdx, setActivePathIdx] = useState(0);
  const [essayView, setEssayView] = useState<"none" | "gemini" | "gpt" | "both">(
    "none"
  );
  const [showAllDivergences, setShowAllDivergences] = useState(false);
  const [showConceptDetail, setShowConceptDetail] = useState(false);
  const [showDrillEditor, setShowDrillEditor] = useState(false);
  const [showDrillHint, setShowDrillHint] = useState(false);
  const { termMastery, toggleTermMastery } = useTermMastery();
  const {
    term: activeTerm,
    setTerm: setActiveTerm,
    cardRef: termCardRef,
    openTerm,
    closeTerm,
  } = useTermPopover();

  const [dismissedArchiveNoticeId, setDismissedArchiveNoticeId] = useState<
    string | null
  >(null);
  const [companionArticles, setCompanionArticles] = useState<CompanionArticle[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCompanionArticles() {
      try {
        const response = await fetch("/api/industries", { signal: controller.signal });
        if (!response.ok) return;
        const data: { allArticles?: CompanionArticle[] } | null = await response.json();
        if (!controller.signal.aborted && Array.isArray(data?.allArticles)) {
          setCompanionArticles(data.allArticles.map(({ id, industryId, title, subtitle, readingMinutes, bridgeToBriefing }) => ({
            id, industryId, title, subtitle, readingMinutes, bridgeToBriefing,
          })));
        }
      } catch {
        // The briefing is still readable when the companion archive is unavailable.
      }
    }

    void loadCompanionArticles();
    return () => controller.abort();
  }, []);

  const isMissingArchivedEdition = Boolean(
    selectedId &&
      briefings.length > 0 &&
      !briefings.some((b) => b.id === selectedId)
  );

  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedId) {
      const found = briefings.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return briefings[0];
  }, [briefings, selectedId]);

  const handleSelectEdition = (id: string) => {
    setInternalSelectedId(id);
    onSelectBriefingId?.(id);
    setDeepDiveExpanded(false);
    setActiveTerm(null);
    setShowRawEvidence(false);
    setShowFlashesExpanded(false);
    setActivePathIdx(0);
    setEssayView("none");
    setShowAllDivergences(false);
    setShowConceptDetail(false);
    setShowDrillEditor(false);
    setShowDrillHint(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!highlightAnchorId) return;
    if (highlightAnchorId !== "hero" && highlightAnchorId !== "u-loop") {
      setDeepDiveExpanded(true);
    }
  }, [highlightAnchorId]);

  const mergedTerms = useMergedEditorialTerms(activeBriefing?.primerChapter?.terms);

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
      { id: "u-loop", label: "U 型主课" },
      { id: "facts", label: "核验事实" },
    ];
    if (activeBriefing.transmissionChain.length > 0) {
      items.push({ id: "transmission", label: "宏观传导" });
    }
    if (activeBriefing.industryRipples?.length) {
      items.push({ id: "industry-ripples", label: "跨行业连锁" });
    }
    if (activeBriefing.views.length > 0 || activeBriefing.divergences.length > 0) {
      items.push({ id: "debate", label: "双模型交锋" });
    }
    if (activeBriefing.flashes.length > 0) {
      items.push({ id: "flashes", label: "关联简讯" });
    }
    items.push({ id: "study", label: "思考练习" });
    if (activeBriefing.watchList.length > 0) {
      items.push({ id: "watch", label: "验证清单" });
    }
    return items;
  }, [activeBriefing]);

  useEffect(() => {
    if (tocItems.length === 0) return;
    const handleScroll = () => {
      let current = tocItems[0].id;
      for (const item of tocItems) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 145) {
          current = item.id;
        }
      }
      setActiveSectionId(current);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [tocItems]);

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
          研报暂时无法加载
        </p>
        <p className="mt-3 text-[16px] leading-[1.75] text-muted">{error}</p>
        <button
          onClick={onRefresh}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
        >
          <RefreshCw className="h-4 w-4" />
          重新加载
        </button>
      </div>
    );
  }

  if (!activeBriefing) {
    return (
      <div className="mx-auto max-w-[680px] border-t-2 border-brand py-14">
        <p className="text-[13px] tracking-wider text-muted uppercase">
          Meridian · 经纬早刊
        </p>
        <h1 className="font-editorial mt-3 text-3xl font-bold leading-snug text-ink">
          暂未发布新刊
        </h1>
        <p className="mt-4 text-[17px] leading-[1.8] text-muted">
          每日 09:00 出刊后，这里会呈现完整晨报。在此之前，你可以先浏览财经新闻资料库。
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
            onClick={() => onJumpToTarget({ tab: "news" })}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
          >
            浏览财经新闻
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
  const hasDebate = activeBriefing.views.length > 0 || leadDivergence !== null;
  const activePath =
    activeBriefing.transmissionChain[activePathIdx] ??
    activeBriefing.transmissionChain[0] ??
    null;
  const statusNote = STATUS_NOTE[activeBriefing.status];
  const hasTransmission = activeBriefing.transmissionChain.length > 0;
  const industryRipples = activeBriefing.industryRipples ?? [];
  const matchingArticles = companionArticles.filter((article) => article.bridgeToBriefing?.briefingId === activeBriefing.id);
  const hasDraft = Boolean(attempt.userAnswer.trim());
  const chapter = activeBriefing.primerChapter ?? null;
  const { bottomLine } = activeBriefing;
  const verifiedFacts = activeBriefing.verifiedFacts.filter(
    (fact) => fact.verificationStatus !== "needs_verification"
  );
  const pendingFacts = activeBriefing.verifiedFacts.filter(
    (fact) => fact.verificationStatus === "needs_verification"
  );

  const editorialOpenQuestion = activeBriefing.editorialOpenQuestion && (
    <div className="mt-5 rounded-[8px] border-l-2 border-caution bg-caution-wash/60 px-4 py-3 text-[15px] leading-[1.7] text-ink">
      <span className="font-semibold text-caution">本期核心待核验：</span>
      {activeBriefing.editorialOpenQuestion}
    </div>
  );

  const openPrimer = (anchorId: string) =>
    onJumpToTarget({ tab: "primer", briefingId: activeBriefing.id, anchorId });

  const renderPrincipleCard = (item: { primerSectionId?: string; primerHint?: string }, key: string) => {
    if (!chapter || (!item.primerSectionId && !item.primerHint)) return null;
    const matchedSec = chapter.sections.find((section) => section.id === item.primerSectionId);
    return (
      <PrincipleCard
        key={`${activeBriefing.id}:${key}`}
        section={matchedSec}
        hint={item.primerHint}
        onRead={() => openPrimer(matchedSec?.id ?? "primer-top")}
      />
    );
  };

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
        className="font-numeric inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-[4px] border border-rule bg-surface px-1.5 py-0.5 text-[11px] text-brand transition hover:border-brand hover:bg-brand-wash"
      >
        {eid}
        <ExternalLink className="h-2.5 w-2.5" />
      </a>
    );
  };

  const renderFact = (fact: VerifiedFact, index: number) => {
    const needsVerification = fact.verificationStatus === "needs_verification";
    return (
      <li
        key={fact.id}
        className={`rounded-[8px] border px-4 py-3 text-[15px] leading-[1.75] text-ink ${
          needsVerification
            ? "border-caution/30 bg-caution-wash/50"
            : "border-rule/70 bg-surface"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="font-numeric font-semibold text-muted">
            {String(index + 1).padStart(2, "0")}
          </span>
          {fact.kind && (
            <span
              className={`rounded-[4px] px-1.5 py-0.5 font-medium ${
                needsVerification
                  ? "bg-caution-wash text-caution"
                  : "bg-inset text-muted"
              }`}
            >
              {FACT_KIND_LABEL[fact.kind]}
            </span>
          )}
          {needsVerification && (
            <span className="inline-flex items-center gap-1 font-medium text-caution">
              <AlertTriangle aria-hidden="true" className="h-3 w-3" />
              口径待核验
            </span>
          )}
          {fact.metric && (
            <span className="font-numeric font-semibold text-brand">
              {fact.metric}
            </span>
          )}
          <span className="ml-auto inline-flex flex-wrap gap-1">
            {fact.evidenceIds.map(renderEvidenceChip)}
          </span>
        </div>
        <p className="mt-1.5">
          <RichEditorialText
            text={fact.text}
            evidenceMap={evidenceMap}
            terms={mergedTerms}
            activeTermId={activeTerm?.id}
            onSelectTerm={openTerm}
          />
        </p>
      </li>
    );
  };

  const renderModelEssayCard = (view: ModelView) => (
    <div
      key={view.modelId}
      className="rounded-[10px] border border-rule bg-inset p-6 sm:p-7"
    >
      <div className="reading-measure">
        <div
          className={`border-l-2 pl-4 ${
            view.modelId === "gemini" ? "border-gemini" : "border-gpt"
          }`}
        >
          <div
            className={`text-[13px] font-semibold ${
              view.modelId === "gemini" ? "text-gemini" : "text-gpt"
            }`}
          >
            {view.modelLabel} · {view.role}
          </div>
          <p className="font-editorial mt-1.5 text-[19px] font-semibold leading-[1.5] text-ink">
            <RichEditorialText
              text={view.headlineThesis}
              evidenceMap={evidenceMap}
            />
          </p>
        </div>

        <div className="mt-5 space-y-4 text-[16px] leading-[1.82] text-ink">
          {view.reasoning.map((para, idx) => (
            <p key={idx}>
              <RichEditorialText text={para} evidenceMap={evidenceMap} />
            </p>
          ))}
        </div>

        <div className="mt-6 divide-y divide-rule border-t border-b border-rule">
          <div className="py-3.5">
            <div className="text-[12px] font-semibold text-muted">美股映射</div>
            <p className="mt-1 text-[15px] leading-[1.75] text-ink">
              <RichEditorialText
                text={view.crossMarketImpact.usStocks}
                evidenceMap={evidenceMap}
              />
            </p>
          </div>
          <div className="py-3.5">
            <div className="text-[12px] font-semibold text-muted">
              {view.crossMarketImpact.hkStocks ? "A 股映射" : "A 股与港股"}
            </div>
            <p className="mt-1 text-[15px] leading-[1.75] text-ink">
              <RichEditorialText
                text={view.crossMarketImpact.aShares}
                evidenceMap={evidenceMap}
              />
            </p>
          </div>
          {view.crossMarketImpact.hkStocks && (
            <div className="py-3.5">
              <div className="text-[12px] font-semibold text-muted">
                港股与中概映射
              </div>
              <p className="mt-1 text-[15px] leading-[1.75] text-ink">
                <RichEditorialText
                  text={view.crossMarketImpact.hkStocks}
                  evidenceMap={evidenceMap}
                />
              </p>
            </div>
          )}
          <div className="py-3.5">
            <div className="text-[12px] font-semibold text-muted">
              利率与汇率
            </div>
            <p className="mt-1 text-[15px] leading-[1.75] text-ink">
              <RichEditorialText
                text={view.crossMarketImpact.ratesAndFx}
                evidenceMap={evidenceMap}
              />
            </p>
          </div>
          {view.technicalLens && (
            <div className="py-3.5">
              <div className="text-[12px] font-semibold text-brand">
                技术面与量价观察
              </div>
              <p className="mt-1 text-[15px] leading-[1.75] text-ink">
                <RichEditorialText
                  text={view.technicalLens}
                  evidenceMap={evidenceMap}
                />
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-3 text-[15px] leading-[1.75]">
          <p className="text-ink">
            <span className="font-semibold text-muted">竞争性假设：</span>
            <RichEditorialText
              text={view.alternativeHypothesis}
              evidenceMap={evidenceMap}
            />
          </p>
          <p className="rounded-[6px] bg-caution-wash px-4 py-3 text-caution">
            <span className="font-semibold">证伪信号：</span>
            <RichEditorialText
              text={view.falsificationSignal}
              evidenceMap={evidenceMap}
            />
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,832px)_minmax(0,1fr)] xl:gap-6">
      <div className="hidden xl:block" aria-hidden="true" />

      <article className="mx-auto w-full max-w-[832px]">
        {/* ==================== HERO & DATA STRIP ==================== */}
        <section id="hero" className="scroll-mt-24">
          {isMissingArchivedEdition &&
            selectedId &&
            dismissedArchiveNoticeId !== selectedId && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-caution/40 bg-caution-wash px-4 py-3 text-[13px] leading-[1.6] text-caution">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    所选往期（
                    <code className="font-numeric font-semibold">
                      {selectedId}
                    </code>
                    ）已不在近期存档中，当前为你展示最新一期（
                    <span className="font-numeric font-semibold">
                      {activeBriefing.editionDate}
                    </span>
                    ）。对应的理论章节与证据快照，仍可在「体系课」中查阅。
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onJumpToTarget({ tab: "primer" })}
                    className="font-semibold underline underline-offset-4"
                  >
                    去体系课查阅
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedArchiveNoticeId(selectedId)}
                    className="text-muted hover:text-ink"
                  >
                    知道了
                  </button>
                </div>
              </div>
            )}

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
              <span className="font-numeric text-[12px] text-muted">
                v{activeBriefing.revision}
              </span>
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
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                更新研报
              </button>
            </div>
          </div>

          <h1 className="font-editorial mt-5 text-[28px] font-bold leading-[1.22] tracking-tight text-ink sm:text-[40px] lg:text-[46px] lg:leading-[1.18] [text-wrap:balance]">
            {activeBriefing.headline}
          </h1>

          {activeBriefing.subtitle && (
            <p className="reading-measure mt-4 text-[17px] leading-[1.78] text-muted sm:text-[18px]">
              <RichEditorialText
                text={activeBriefing.subtitle}
                evidenceMap={evidenceMap}
                terms={mergedTerms}
                activeTermId={activeTerm?.id}
                onSelectTerm={openTerm}
              />
            </p>
          )}

          {/* Structured Data Strip (Value + Scope + Period + Nature + Citation) */}
          {dataStrip.length > 0 && (
            <div className="mt-7 border-t-2 border-brand border-b border-rule py-6">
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
                    className={`flex min-w-0 flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0 md:py-0 ${
                      idx > 0 ? "md:pl-3 lg:pl-6" : ""
                    } ${idx < dataStrip.length - 1 ? "md:pr-3 lg:pr-6" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div
                        className={`min-w-0 wrap-anywhere font-semibold text-ink ${
                          isCompactNumericValue(item.value)
                            ? "font-numeric text-[28px] leading-[1.12] tracking-tight tabular-nums md:text-[34px]"
                            : "font-editorial text-[17px] leading-[1.42] [text-wrap:pretty] md:text-[18px]"
                        }`}
                      >
                        {item.value}
                      </div>
                      {item.evidenceId && renderEvidenceChip(item.evidenceId)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 wrap-anywhere">
                        <span className="text-[14px] font-semibold text-ink">
                          {item.label}
                        </span>
                        {item.nature && (
                          <span
                            className={`rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium ${
                              item.needsVerification
                                ? "bg-caution-wash text-caution"
                                : "bg-inset text-muted"
                            }`}
                          >
                            {item.nature}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[13px] leading-[1.5] wrap-anywhere text-muted">
                        {item.period ? `${item.period} · ` : ""}
                        {item.context}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Primary Reading Track: 6-Step U-Loop */}
          <BriefingULoopTrack
            briefing={activeBriefing}
            evidenceMap={evidenceMap}
            terms={mergedTerms}
            activeTermId={activeTerm?.id}
            onSelectTerm={openTerm}
            matchingArticles={matchingArticles}
            deepDiveExpanded={deepDiveExpanded}
            onToggleDeepDive={() => setDeepDiveExpanded((v) => !v)}
            onJumpToTarget={onJumpToTarget}
          />

          {deepDiveExpanded && bottomLine && (
            <section
              key={activeBriefing.id}
              aria-labelledby="bottom-line-heading"
              className="mt-6 rounded-[10px] border border-brand/30 border-l-4 border-l-brand bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-bold tracking-wide text-brand uppercase">
                  今日定性结论
                </span>
                <span className="rounded-[4px] bg-brand-wash px-2 py-0.5 text-[12px] font-medium text-brand">
                  {bottomLine.baseCaseLabel}
                </span>
              </div>

              <h2
                id="bottom-line-heading"
                className="font-editorial mt-2.5 text-[20px] font-bold leading-[1.38] text-ink sm:text-[22px]"
              >
                <RichEditorialText
                  text={bottomLine.verdictHeadline}
                  evidenceMap={evidenceMap}
                />
              </h2>

              {bottomLine.hardDataProof.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-[13px] font-semibold text-muted">硬数据当场作证</h3>
                  <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[14px] leading-[1.65] text-ink marker:text-brand">
                    {bottomLine.hardDataProof.map((proof, index) => (
                      <li key={index}>
                        <RichEditorialText text={proof} evidenceMap={evidenceMap} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-4 rounded-[6px] bg-caution-wash/70 px-3.5 py-2.5 text-[14px] leading-[1.65] text-ink">
                <span className="font-semibold text-caution">唯一翻盘线：</span>
                <RichEditorialText
                  text={bottomLine.flipCondition}
                  evidenceMap={evidenceMap}
                />
              </p>

              <div className="mt-4 border-t border-rule pt-4">
                <h3 className="text-[13px] font-semibold text-muted">今天真正带走的 1 个招式</h3>
                <p className="mt-1.5 text-[15px] font-semibold text-brand">
                  {bottomLine.reusablePlaybook.title}
                </p>
                <p className="mt-1 text-[14px] leading-[1.7] text-ink">
                  {bottomLine.reusablePlaybook.rule}
                </p>
                <p className="mt-1 text-[13px] leading-[1.65] text-muted">
                  下次遇到同类行情怎么用：{bottomLine.reusablePlaybook.howToUseNextTime}
                </p>
              </div>
            </section>
          )}

          {deepDiveExpanded && !bottomLine && editorialOpenQuestion}

          {deepDiveExpanded && (chapter ? (
            <div className="mt-6 rounded-[10px] border border-rule border-l-4 border-l-brand bg-surface p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <h2 className="font-editorial text-[21px] font-bold leading-[1.35] text-ink sm:text-[24px]">
                    读懂本期研报，先拿这 {chapter.sections.length} 把钥匙
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    <span className="font-medium text-ink">{chapter.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>约 {chapter.readingMinutes} 分钟</span>
                    {chapter.review.status === "verified" && (
                      <span className="inline-flex items-center gap-1 rounded-[4px] bg-brand-wash px-1.5 py-0.5 text-[11px] font-medium text-brand">
                        <CheckCircle2 className="h-3 w-3" />
                        GPT 已审校
                      </span>
                    )}
                    {chapter.review.status === "pending_review" && (
                      <span className="inline-flex items-center gap-1 rounded-[4px] bg-caution-wash px-1.5 py-0.5 text-[11px] font-medium text-caution">
                        <Clock className="h-3 w-3" />
                        待审校
                      </span>
                    )}
                    {chapter.review.status === "single_model" && (
                      <span className="rounded-[4px] bg-inset px-1.5 py-0.5 text-[11px] font-medium text-muted">
                        单模型初稿
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openPrimer("primer-top")}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 self-start rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                >
                  先读完整配套导读
                  <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2">
                {chapter.sections.map((section, index) => {
                  const debateIndex = activeBriefing.divergences.findIndex((item) => item.primerSectionId === section.id);
                  const pathIndex = activeBriefing.transmissionChain.findIndex((item) => item.primerSectionId === section.id);
                  const matchedLabel = debateIndex >= 0
                    ? activeBriefing.divergences[debateIndex].dimension
                    : (activeBriefing.transmissionChain[pathIndex]?.variable ||
                        (activeBriefing.transmissionChain[pathIndex] as { title?: string } | undefined)?.title);
                  const jumpToMatch = () => {
                    if (debateIndex > 0) setShowAllDivergences(true);
                    if (debateIndex < 0 && pathIndex >= 0) setActivePathIdx(pathIndex);
                    window.requestAnimationFrame(() => {
                      document.getElementById(debateIndex >= 0 ? "debate" : "transmission")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    });
                  };
                  return (
                    <PrimerKey
                      key={`${activeBriefing.id}:${section.id}`}
                      section={section}
                      number={index + 1}
                      matchedLabel={matchedLabel}
                      onRead={() => openPrimer(section.id)}
                      onJumpToMatch={debateIndex >= 0 || pathIndex >= 0 ? jumpToMatch : undefined}
                    />
                  );
                })}
              </ol>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-4 text-[14px]">
              <button
                type="button"
                onClick={() => openPrimer("primer-top")}
                className="inline-flex min-h-[38px] items-center gap-1.5 font-medium text-brand hover:underline underline-offset-4"
              >
                <span>
                  阅读本期《研报前导课》
                  {activeBriefing.economicsPrimer?.length
                    ? `（${activeBriefing.economicsPrimer.length} 节词条版）`
                    : ""}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onJumpToTarget({
                    tab: "technical",
                    briefingId: activeBriefing.id,
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 font-medium text-muted transition hover:text-brand hover:underline underline-offset-4"
              >
                <span>查看同期《盘面技析》</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {deepDiveExpanded && bottomLine && editorialOpenQuestion}

          {/* Quick Jump & Assets Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setDeepDiveExpanded(true);
                  window.requestAnimationFrame(() => {
                    document
                      .getElementById(hasTransmission ? "transmission" : "debate")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  });
                }}
                className="inline-flex items-center gap-1 font-medium text-brand hover:underline underline-offset-4"
              >
                <span>直达传导与交锋</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onJumpToTarget({
                    tab: "technical",
                    briefingId: activeBriefing.id,
                    returnTo: {
                      label: `返回今日推演（${activeBriefing.editionDate}）`,
                      tab: "briefing",
                      briefingId: activeBriefing.id,
                      anchorId: "u-loop",
                    },
                  })
                }
                className="inline-flex items-center gap-1 hover:text-brand hover:underline underline-offset-4"
              >
                <span>同期盘面技析</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            {activeBriefing.assets.length > 0 && (
              <div>关联资产：{activeBriefing.assets.join(" · ")}</div>
            )}
          </div>

          {/* Mobile TOC */}
          <div className="mt-5 border-t border-rule pt-3 xl:hidden">
            <button
              onClick={() => setTocOpenMobile((v) => !v)}
              aria-expanded={tocOpenMobile}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
            >
              <span>本期目录</span>
              {tocOpenMobile ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {tocOpenMobile && (
              <nav
                aria-label="本期目录"
                className="mt-2 flex flex-wrap gap-x-5 gap-y-2"
              >
                {tocItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => {
                      if (item.id !== "hero" && item.id !== "u-loop") {
                        setDeepDiveExpanded(true);
                      }
                      setTocOpenMobile(false);
                    }}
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
        </section>

        {deepDiveExpanded && (
          <>
        {/* ==================== VERIFIED FACTS LEDGER (DEFAULT VISIBLE) ==================== */}
        <section
          id="facts"
          className="mt-10 scroll-mt-24 border-t border-rule pt-8"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="font-editorial text-[22px] font-semibold leading-[1.35] text-ink sm:text-[26px]">
                本期核验事实
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                以下推演均基于同一份公开证据 · 截至{" "}
                <span className="font-numeric">
                  {formatRelativeTime(activeBriefing.cutoffAt)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRawEvidence((v) => !v)}
              aria-expanded={showRawEvidence}
              className="inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
            >
              <span>
                {showRawEvidence
                  ? "收起原始出处"
                  : `查看原始出处（${activeBriefing.evidence.length} 条）`}
              </span>
              {showRawEvidence ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>

          {verifiedFacts.length > 0 && (
            <ol className="reading-measure mt-5 space-y-3.5">
              {verifiedFacts.map(renderFact)}
            </ol>
          )}

          {pendingFacts.length > 0 && (
            <details
              key={activeBriefing.id}
              open={verifiedFacts.length < 2 && pendingFacts.length < 3}
              className="reading-measure group mt-4 rounded-[8px] border border-rule bg-inset"
            >
              <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 rounded-[8px] px-4 py-2 text-[13px] font-medium text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <span>
                  另有 {pendingFacts.length} 条口径待核线索
                  <span className="group-open:hidden">（点击查看）</span>
                </span>
                <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
              </summary>
              <ol
                start={verifiedFacts.length + 1}
                className="space-y-3.5 px-3 pb-3"
              >
                {pendingFacts.map((fact, index) =>
                  renderFact(fact, verifiedFacts.length + index)
                )}
              </ol>
            </details>
          )}

          {showRawEvidence && (
            <div className="mt-5 rounded-[10px] bg-inset p-5 sm:p-6">
              <div className="text-[13px] font-semibold text-muted">
                原始摘录与出处（点击正文中的引用编号也可直接预览）
              </div>
              <div className="mt-3 divide-y divide-rule">
                {activeBriefing.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-col gap-1.5 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="font-numeric font-semibold text-brand">
                          {ev.id}
                        </span>
                        <span className="font-medium text-ink">
                          {ev.source}
                        </span>
                        {ev.period && (
                          <span className="text-muted">（{ev.period}）</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[14px] font-medium text-ink">
                        {ev.title}
                      </div>
                      {ev.excerpt && (
                        <div className="mt-1 text-[13px] leading-[1.6] text-muted">
                          “{ev.excerpt}”
                        </div>
                      )}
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
          )}
        </section>

        {/* ==================== VISUAL TRANSMISSION CHAIN ==================== */}
        {hasTransmission && activePath && (
          <section
            id="transmission"
            className={`mt-14 scroll-mt-24 border-t border-rule pt-10 transition ${
              highlightAnchorId === "transmission"
                ? "rounded-[10px] bg-brand-wash/35 px-5 pb-6 ring-1 ring-brand/40"
                : ""
            }`}
          >
            <div className="flex flex-col gap-1.5">
              <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
                宏观传导机制
              </h2>
              <p className="reading-measure text-[15px] leading-[1.7] text-muted">
                从已发生事件出发，沿定价变量推演资产影响，并标明成立前提与薄弱环节。
              </p>
            </div>

            {activeBriefing.transmissionChain.length > 1 && (
              <div
                role="group"
                aria-label="选择宏观传导路径"
                className="mt-5 flex flex-wrap gap-2 border-b border-rule pb-4"
              >
                {activeBriefing.transmissionChain.map((step, idx) => {
                  const selected = idx === activePathIdx;
                  return (
                    <button
                      key={step.id ?? idx}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActivePathIdx(idx)}
                      className={`min-h-[40px] rounded-[6px] px-3.5 text-[13px] font-medium transition ${
                        selected
                          ? "bg-brand-wash text-brand"
                          : "text-muted hover:bg-inset hover:text-ink"
                      }`}
                    >
                      <span className="font-numeric mr-1.5 text-[12px]">
                        0{idx + 1}
                      </span>
                      {step.actor || (step as { title?: string }).title || `路径 ${idx + 1}`}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3-Step Direct Linear Flow */}
            <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                {
                  step: "01 触发事件",
                  sub: activePath.actor || (activePath as { title?: string }).title || "触发线索",
                  body: activePath.action || (activePath as { title?: string }).title || "",
                },
                {
                  step: "02 定价变量",
                  sub: "传导中介",
                  body: activePath.variable || (activePath as { mechanism?: string }).mechanism || "",
                },
                {
                  step: "03 资产影响",
                  sub: "跨市场映射",
                  body: activePath.assetImpact || "",
                },
              ].map((node, nIdx) => (
                <div
                  key={nIdx}
                  className="relative rounded-[10px] border border-rule bg-surface p-5"
                >
                  {nIdx < 2 && (
                    <ChevronRight
                      aria-hidden="true"
                      className="absolute top-6 -right-3 z-10 hidden h-5 w-5 rounded-full bg-paper text-brand md:block"
                    />
                  )}
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-numeric font-semibold text-brand">
                      {node.step}
                    </span>
                    <span className="text-muted">{node.sub}</span>
                  </div>
                  <p className="mt-2.5 text-[15px] leading-[1.75] text-ink">
                    <RichEditorialText
                      text={node.body}
                      evidenceMap={evidenceMap}
                    />
                  </p>
                </div>
              ))}
            </div>

            {/* Conditions and weakest link */}
            <div className="mt-4 space-y-3 rounded-[10px] bg-inset p-5 text-[15px] leading-[1.75]">
              <div>
                <span className="font-semibold text-brand">成立前提：</span>
                <span className="text-ink">{activePath.condition}</span>
              </div>
              {activePath.weakestLink && (
                <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-caution">
                  <span className="font-semibold">薄弱环节：</span>
                  {activePath.weakestLink}
                </div>
              )}
            </div>
            <div className="mt-4 empty:hidden">
              {renderPrincipleCard(activePath, `path:${activePathIdx}`)}
            </div>
          </section>
        )}

        {(industryRipples.length > 0 || matchingArticles.length > 0) && (
          <LazyBriefingIndustryContext
            ripples={industryRipples}
            companionArticles={matchingArticles}
            evidenceMap={evidenceMap}
            onJumpToTarget={onJumpToTarget}
          />
        )}

        {/* ==================== GEMINI × GPT DEBATE STAGE ==================== */}
        {hasDebate && (
          <section
            id="debate"
            className={`mt-14 scroll-mt-24 border-t border-rule pt-10 transition ${
              highlightAnchorId === "debate"
                ? "rounded-[10px] bg-brand-wash/35 px-5 pb-6 ring-1 ring-brand/40"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
                Gemini × GPT 观点交锋
              </h2>
              {leadDivergence?.verdictLabel && (
                <span
                  className={`rounded-[5px] px-2.5 py-1 text-[12px] font-semibold ${
                    leadDivergence.verdict
                      ? VERDICT_STYLE[leadDivergence.verdict]
                      : "bg-caution-wash text-caution"
                  }`}
                >
                  编辑裁决：{leadDivergence.verdictLabel}
                </span>
              )}
            </div>

            {leadDivergence ? (
              <div className="reading-measure mt-3 space-y-2">
                <p className="text-[18px] font-semibold leading-[1.6] text-ink sm:text-[19px]">
                  核心争议：{leadDivergence.dimension}
                </p>
                {leadDivergence.keyAssumption && (
                  <p className="text-[15px] leading-[1.7] text-muted">
                    <span className="font-semibold text-ink">
                      分歧关键前提：
                    </span>
                    {leadDivergence.keyAssumption}
                  </p>
                )}
              </div>
            ) : (
              <p className="reading-measure mt-3 text-[16px] leading-[1.7] text-muted">
                两个模型基于同一份公开证据，背靠背独立完成分析。
              </p>
            )}

            {/* Side-by-side Stance Comparison */}
            <div
              className={`mt-6 grid grid-cols-1 gap-7 border-t border-rule pt-6 ${
                geminiView && gptView
                  ? "md:grid-cols-2 md:gap-0 md:divide-x md:divide-rule"
                  : ""
              }`}
            >
              {geminiView && (
                <div className={gptView ? "md:pr-7" : ""}>
                  <div className="flex items-center justify-between border-t-2 border-gemini pt-3">
                    <span className="text-[14px] font-semibold text-gemini">
                      {geminiView.modelLabel}
                    </span>
                    <span className="text-[12px] text-muted">
                      {geminiView.role}
                    </span>
                  </div>
                  <p className="mt-3.5 text-[16px] leading-[1.82] text-ink">
                    <RichEditorialText
                      text={
                        leadDivergence
                          ? leadDivergence.geminiPosition
                          : geminiView.headlineThesis
                      }
                      evidenceMap={evidenceMap}
                    />
                  </p>
                </div>
              )}

              {gptView && (
                <div className={geminiView ? "md:pl-7" : ""}>
                  <div className="flex items-center justify-between border-t-2 border-gpt pt-3">
                    <span className="text-[14px] font-semibold text-gpt">
                      {gptView.modelLabel}
                    </span>
                    <span className="text-[12px] text-muted">
                      {gptView.role}
                    </span>
                  </div>
                  <p className="mt-3.5 text-[16px] leading-[1.82] text-ink">
                    <RichEditorialText
                      text={
                        leadDivergence
                          ? leadDivergence.gptPosition
                          : gptView.headlineThesis
                      }
                      evidenceMap={evidenceMap}
                    />
                  </p>
                </div>
              )}
            </div>

            {/* Editorial Verdict Summary + Shared Deciding Signal + Contextual Primer Hint */}
            {leadDivergence && (
              <div className="mt-6 space-y-3 border-t border-b border-rule py-4 text-[15px] leading-[1.75]">
                {leadDivergence.verdictSummary && (
                  <p className="text-ink">
                    <span className="font-semibold text-caution">
                      证据小结：
                    </span>
                    {leadDivergence.verdictSummary}
                  </p>
                )}
                <p className="text-ink">
                  <span className="font-semibold text-brand">
                    关键验证信号：
                  </span>
                  <span>{leadDivergence.decidingSignal}</span>
                  <span className="ml-2 text-[13px] text-muted">
                    （复查窗口：{leadDivergence.checkBy}）
                  </span>
                </p>

                {renderPrincipleCard(leadDivergence, "lead-debate")}
              </div>
            )}

            {/* Full Essays & Consensus Controls */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              {geminiView && (
                <button
                  type="button"
                  aria-expanded={essayView === "gemini" || essayView === "both"}
                  onClick={() =>
                    setEssayView(essayView === "gemini" ? "none" : "gemini")
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] border px-3.5 text-[13px] font-medium transition ${
                    essayView === "gemini"
                      ? "border-gemini bg-gemini-wash text-gemini"
                      : "border-control text-ink hover:bg-inset"
                  }`}
                >
                  <span>
                    {essayView === "gemini"
                      ? "收起 Gemini 原稿"
                      : "读 Gemini 独立原稿"}
                  </span>
                  {essayView === "gemini" ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              {gptView && (
                <button
                  type="button"
                  aria-expanded={essayView === "gpt" || essayView === "both"}
                  onClick={() =>
                    setEssayView(essayView === "gpt" ? "none" : "gpt")
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] border px-3.5 text-[13px] font-medium transition ${
                    essayView === "gpt"
                      ? "border-gpt bg-gpt-wash text-gpt"
                      : "border-control text-ink hover:bg-inset"
                  }`}
                >
                  <span>
                    {essayView === "gpt" ? "收起 GPT 原稿" : "读 GPT 独立原稿"}
                  </span>
                  {essayView === "gpt" ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              {geminiView && gptView && (
                <button
                  type="button"
                  aria-expanded={essayView === "both"}
                  onClick={() =>
                    setEssayView(essayView === "both" ? "none" : "both")
                  }
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] border px-3.5 text-[13px] font-medium transition ${
                    essayView === "both"
                      ? "border-brand bg-brand-wash text-brand"
                      : "border-control text-muted hover:bg-inset hover:text-ink"
                  }`}
                >
                  <span>
                    {essayView === "both" ? "收起对照原稿" : "双原稿同屏对照"}
                  </span>
                </button>
              )}

              {(activeBriefing.consensus.length > 0 ||
                activeBriefing.divergences.length > 1) && (
                <button
                  type="button"
                  aria-expanded={showAllDivergences}
                  onClick={() => setShowAllDivergences((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1 px-2 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                >
                  <span>
                    {showAllDivergences
                      ? "收起共识与次要分歧"
                      : `双方共识 (${activeBriefing.consensus.length}) 与其余分歧`}
                  </span>
                  {showAllDivergences ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {essayView === "gemini" && geminiView && (
              <div className="mt-5">{renderModelEssayCard(geminiView)}</div>
            )}
            {essayView === "gpt" && gptView && (
              <div className="mt-5">{renderModelEssayCard(gptView)}</div>
            )}
            {essayView === "both" && geminiView && gptView && (
              <div className="mt-5 space-y-5">
                {renderModelEssayCard(geminiView)}
                {renderModelEssayCard(gptView)}
              </div>
            )}

            {showAllDivergences && (
              <div className="mt-5 space-y-6 rounded-[10px] border border-rule bg-surface p-6">
                {activeBriefing.consensus.length > 0 && (
                  <div className="reading-measure">
                    <div className="text-[14px] font-semibold text-brand">
                      双方共识
                    </div>
                    <ul className="mt-3 space-y-2.5 text-[15px] leading-[1.75] text-ink">
                      {activeBriefing.consensus.map((c, idx) => (
                        <li key={idx} className="flex gap-2.5">
                          <span className="font-numeric text-muted">·</span>
                          <span>
                            <RichEditorialText
                              text={c}
                              evidenceMap={evidenceMap}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeBriefing.divergences.length > 1 && (
                  <div className="reading-measure space-y-5 border-t border-rule pt-5">
                    <div className="text-[14px] font-semibold text-caution">
                      其他分歧
                    </div>
                    {activeBriefing.divergences.slice(1).map((d, idx) => (
                      <div
                        key={d.id ?? idx}
                        className="space-y-2 text-[15px] leading-[1.75]"
                      >
                        <div className="font-semibold text-ink">
                          {d.dimension}
                        </div>
                        {d.keyAssumption && (
                          <p className="text-[14px] text-muted">
                            <span className="font-medium text-ink">前提：</span>
                            {d.keyAssumption}
                          </p>
                        )}
                        <p className="text-ink">
                          <span className="font-semibold text-gemini">
                            Gemini：
                          </span>
                          <RichEditorialText
                            text={d.geminiPosition}
                            evidenceMap={evidenceMap}
                          />
                        </p>
                        <p className="text-ink">
                          <span className="font-semibold text-gpt">GPT：</span>
                          <RichEditorialText
                            text={d.gptPosition}
                            evidenceMap={evidenceMap}
                          />
                        </p>
                        <p className="text-[14px] text-muted">
                          <span className="font-medium text-ink">
                            裁决信号：
                          </span>
                          {d.decidingSignal}（复查：{d.checkBy}）
                        </p>
                        {renderPrincipleCard(d, `other-debate:${idx}`)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ==================== SECONDARY FLASHES ==================== */}
        {activeBriefing.flashes.length > 0 && (
          <section
            id="flashes"
            className="mt-14 scroll-mt-24 border-t border-rule pt-8"
          >
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-editorial text-[22px] font-semibold leading-[1.35] text-ink sm:text-[26px]">
                今日关联简讯
              </h2>
              <button
                onClick={() => setShowFlashesExpanded((v) => !v)}
                aria-expanded={showFlashesExpanded}
                className="inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
              >
                <span>{showFlashesExpanded ? "收起详文" : "展开简评"}</span>
                {showFlashesExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-3 divide-y divide-rule">
              {activeBriefing.flashes.map((flash, idx) => (
                <div key={idx} className="py-4 first:pt-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5 wrap-anywhere">
                      <span className="text-[12px] font-semibold text-brand">
                        {REGION_LABEL[flash.region]} · {flash.topic}
                      </span>
                      <h3 className="text-[16px] font-medium leading-[1.55] text-ink">
                        {flash.title}
                      </h3>
                    </div>
                    {flash.url && (
                      <a
                        href={flash.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-brand hover:underline underline-offset-4"
                      >
                        原文
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {showFlashesExpanded && (
                    <div className="reading-measure mt-2.5 space-y-2 text-[15px] leading-[1.75] text-muted">
                      <p>{flash.summary}</p>
                      <p className="border-l-2 border-brand pl-3 text-ink">
                        <span className="font-semibold text-brand">
                          核心机理：
                        </span>
                        {flash.mechanismNote}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================== STUDY & ACTIVE DRILL ==================== */}
        <section
          id="study"
          className="mt-14 scroll-mt-24 border-t border-rule pt-10"
        >
          {/* Legacy ConceptCard only rendered on editions without primerChapter */}
          {!chapter && activeBriefing.concept && (
            <div className="mb-10 rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:p-7">
              <div className="reading-measure">
                <div className="text-[12px] font-semibold tracking-wide text-brand">
                  本期进阶概念（旧版）
                </div>
                <h2 className="font-editorial mt-1.5 text-[23px] font-semibold leading-[1.35] text-ink">
                  {activeBriefing.concept.term}
                </h2>
                {activeBriefing.concept.englishTerm && (
                  <div className="font-numeric mt-0.5 text-[12px] text-muted">
                    {activeBriefing.concept.englishTerm}
                  </div>
                )}
                <p className="mt-3 text-[16px] leading-[1.75] text-ink">
                  {activeBriefing.concept.oneLiner}
                </p>
                <button
                  type="button"
                  aria-expanded={showConceptDetail}
                  onClick={() => setShowConceptDetail((v) => !v)}
                  className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                >
                  <span>
                    {showConceptDetail
                      ? "收起机制与案例"
                      : "展开运行机制与常见误区"}
                  </span>
                  {showConceptDetail ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showConceptDetail && (
                  <div className="mt-4 space-y-4 border-t border-rule pt-4 text-[15px] leading-[1.8] text-ink">
                    {activeBriefing.concept.mechanism && (
                      <p>{activeBriefing.concept.mechanism}</p>
                    )}
                    {activeBriefing.concept.todayExample && (
                      <p className="text-muted">
                        {activeBriefing.concept.todayExample}
                      </p>
                    )}
                    {activeBriefing.concept.commonTrap && (
                      <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-caution">
                        <span className="font-semibold">常见误区：</span>
                        {activeBriefing.concept.commonTrap}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Active Recall Drill */}
          <div className="reading-measure">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-brand">
                实战思考题 · 先答后看
              </span>
              {hasDraft && (
                <span className="text-[13px] text-muted">
                  {attempt.revealed ? "已完成对答案" : "已保存草稿"}
                </span>
              )}
            </div>

            <p className="mt-3 text-[18px] font-medium leading-[1.7] text-ink sm:text-[19px]">
              {activeBriefing.drill.question}
            </p>

            {!showDrillEditor ? (
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowDrillEditor(true)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
                >
                  {hasDraft ? "继续作答" : "写下我的推导"}
                </button>
                {attempt.revealed && (
                  <button
                    type="button"
                    onClick={() => setShowDrillEditor(true)}
                    className="inline-flex min-h-[42px] items-center text-[14px] font-medium text-brand hover:underline underline-offset-4"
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
                  readOnly={attempt.submittedAnswer !== undefined}
                  onChange={(e) =>
                    onSaveAttempt(activeBriefing.id, {
                      userAnswer: e.target.value,
                    })
                  }
                  rows={4}
                  placeholder="用两三句话写下你的判断、依据和改判条件，内容会自动保存…"
                  className="w-full rounded-[6px] border border-control bg-surface p-4 text-[16px] leading-[1.75] text-ink placeholder:text-muted/70"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    {activeBriefing.drill.hint && (
                      <button
                        type="button"
                        aria-expanded={showDrillHint}
                        onClick={() => setShowDrillHint((h) => !h)}
                        className="inline-flex min-h-[38px] items-center text-[13px] text-muted hover:text-ink"
                      >
                        {showDrillHint ? "隐藏提示" : "看思路提示"}
                      </button>
                    )}
                    <span className="text-[12px] text-muted">
                      {attempt.submittedAnswer !== undefined ? "首答已锁定" : hasDraft ? "已保存草稿" : "自动保存草稿"}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-expanded={attempt.revealed}
                    disabled={!hasDraft && !attempt.revealed}
                    onClick={() => {
                      const reveal = !attempt.revealed;
                      onSaveAttempt(activeBriefing.id, {
                        revealed: reveal,
                        ...(reveal && attempt.submittedAnswer === undefined && hasDraft ? {
                          completedAt: new Date().toISOString(),
                          submittedAnswer: attempt.userAnswer.trim(),
                        } : {}),
                      });
                    }}
                    className="inline-flex min-h-[40px] items-center rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                  >
                    {attempt.revealed ? "收起参考解析" : attempt.submittedAnswer !== undefined ? "查看参考解析" : "提交首答并看解析"}
                  </button>
                </div>

                {showDrillHint && activeBriefing.drill.hint && (
                  <div className="rounded-[6px] bg-inset px-4 py-3 text-[15px] leading-[1.7] text-muted">
                    <span className="font-medium text-ink">思路提示：</span>
                    {activeBriefing.drill.hint}
                  </div>
                )}

                {attempt.revealed && (
                  <div className="space-y-4 rounded-[10px] border-l-2 border-brand bg-inset p-5 text-[15px] leading-[1.8] text-ink">
                    <div>
                      <div className="text-[13px] font-semibold text-brand">
                        参考解析
                      </div>
                      <p className="mt-1.5">
                        {activeBriefing.drill.referenceAnswer}
                      </p>
                    </div>
                    {activeBriefing.drill.keyTakeaway && (
                      <div className="border-t border-rule pt-3 text-[14px] font-medium text-ink">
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

        {/* ==================== WATCH LIST (FULL ACTIONABLE RULES VISIBLE BY DEFAULT) ==================== */}
        {activeBriefing.watchList.length > 0 && (
          <section
            id="watch"
            className={`mt-14 scroll-mt-24 border-t border-rule pt-10 transition ${
              highlightAnchorId === "watch"
                ? "rounded-[10px] bg-brand-wash/35 px-5 pb-6 ring-1 ring-brand/40"
                : ""
            }`}
          >
            <div>
              <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
                观察与验证清单
              </h2>
              <p className="mt-1 text-[14px] text-muted">
                把每条判断落成具体规则：盯住什么指标、何时复查、出现什么信号就修正看法。
              </p>
            </div>

            <div className="mt-5 space-y-4">
              {activeBriefing.watchList.map((w, idx) => {
                const badge =
                  WATCH_STATUS_META[w.status] ?? WATCH_STATUS_META.pending;
                return (
                  <div
                    key={w.id}
                    id={`watch-${w.id}`}
                    className="rounded-[10px] border border-rule bg-surface p-5"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <h3 className="min-w-0 flex-1 text-[16px] font-semibold leading-[1.45] wrap-anywhere text-ink">
                        <span className="font-numeric mr-2 text-[13px] text-brand">
                          0{idx + 1}
                        </span>
                        {w.indicator}
                      </h3>
                      <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[12px]">
                        <span className="text-muted">复查：{w.dueDate}</span>
                        <span
                          className={`rounded-[4px] px-2 py-0.5 font-medium ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>

                    <div className="reading-measure mt-3 space-y-1.5 text-[15px] leading-[1.75]">
                      <p className="text-ink">
                        <span className="font-semibold text-muted">
                          触发观察：
                        </span>
                        {w.triggerCondition}
                      </p>
                      <p className="text-ink">
                        <span className="font-semibold text-brand">
                          改判规则：
                        </span>
                        {w.implication}
                      </p>
                      {w.dataSource && (
                        <p className="text-[13px] text-muted">
                          数据来源：{w.dataSource}
                        </p>
                      )}
                      {w.reviewNote && (
                        <p className="mt-2 rounded-[6px] bg-inset px-3 py-2 text-[13px] text-ink">
                          <span className="font-semibold text-brand">
                            回访记录：
                          </span>
                          {w.reviewNote}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

          </section>
        )}

        <section id="daily-reflection" className="mt-14 scroll-mt-24 border-t border-rule pt-8">
          <h2 className="font-editorial text-[24px] font-semibold text-ink">今日复盘</h2>
          <div className="reading-measure mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
            <label className="block text-[13px] font-medium text-muted">
              我的判断与改判条件
              <input
                type="text"
                value={attempt.watchNote}
                onChange={(e) =>
                  onSaveAttempt(activeBriefing.id, {
                    watchNote: e.target.value,
                  })
                }
                placeholder="我会看哪条证据，什么结果会改变判断？"
                className="mt-2 min-h-[42px] w-full rounded-[6px] border border-control bg-surface px-3.5 text-[14px] text-ink placeholder:text-muted/70"
              />
            </label>
            <label className="block text-[13px] font-medium text-muted">
              下次复查
              <input
                type="date"
                value={attempt.nextReviewDate ?? ""}
                onChange={(e) => onSaveAttempt(activeBriefing.id, { nextReviewDate: e.target.value })}
                className="mt-2 block min-h-[42px] w-full rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
              />
            </label>
          </div>
        </section>
          </>
        )}
      </article>

      {/* Right Sticky Editorial TOC (>=1280px) */}
      <aside className="hidden min-w-0 xl:block">
        <div className="sticky top-28 w-full space-y-6 wrap-anywhere">
          <div>
            <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
              本期目录
            </div>
            <nav
              aria-label="本期目录"
              className="mt-3 space-y-1 border-l border-rule"
            >
              {tocItems.map((item) => {
                const active = activeSectionId === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      if (item.id !== "hero" && item.id !== "u-loop" && !deepDiveExpanded) {
                        e.preventDefault();
                        setDeepDiveExpanded(true);
                        window.requestAnimationFrame(() => {
                          document
                            .getElementById(item.id)
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        });
                      }
                    }}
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

          {chapter && (
            <div className="border-t border-rule pt-4">
              <div className="text-[11px] font-medium tracking-wider text-muted uppercase">
                配套教材章
              </div>
              <button
                type="button"
                onClick={() =>
                  onJumpToTarget({
                    tab: "primer",
                    briefingId: activeBriefing.id,
                    returnTo: {
                      label: `返回今日推演（${activeBriefing.editionDate}）`,
                      tab: "briefing",
                      briefingId: activeBriefing.id,
                      anchorId: "u-loop",
                    },
                  })
                }
                className="mt-2 block text-left text-[13px] font-medium leading-[1.45] text-brand hover:underline underline-offset-4"
              >
                {chapter.title} →
              </button>
            </div>
          )}
        </div>
      </aside>

      {activeTerm && (
        <TermPopover
          term={activeTerm}
          cardRef={termCardRef}
          mastered={Boolean(termMastery[activeTerm.term])}
          onToggleMastered={() => toggleTermMastery(activeTerm.term)}
          onClose={closeTerm}
        />
      )}
    </div>
  );
}
