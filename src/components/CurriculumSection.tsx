"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  GitBranch,
  History,
  Layers,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  BriefingEvidence,
  CrossNavigationTarget,
  DailyBriefing,
  PrimerSectionBlock,
} from "@/lib/types";
import type {
  CurriculumDataset,
  CurriculumModuleId,
  StandingCurriculumChapter,
} from "@/lib/curriculum-store";
import type { SpacedReviewRecord } from "@/lib/personal-learning-sync";
import {
  getIndustriesForMacroChapter,
  INDUSTRY_ATLAS,
} from "@/lib/industry-atlas-data";
import { FormulaMath } from "./FormulaMath";
import { IndustryAtlasSection } from "./IndustryAtlasSection";
import { RichEditorialText } from "./RichEditorialText";
import { usePersonalStorage } from "./usePersonalStorage";
import { PrimerSection } from "./PrimerSection";
import {
  TermPopover,
  useMergedEditorialTerms,
  useTermPopover,
} from "./TermPopover";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface CurriculumSectionProps {
  briefings: DailyBriefing[];
  selectedBriefingId?: string | null;
  onSelectBriefingId?: (id: string) => void;
  highlightAnchorId?: string | null;
  masteredLessonIds: string[];
  onToggleMastered: (lessonId: string) => void;
  onJumpToTarget: (target: CrossNavigationTarget) => void;
}

const EMPTY_DRAFTS: Record<string, string> = {};
const EMPTY_REVIEWS: Record<string, SpacedReviewRecord> = {};
const EMPTY_EVIDENCE = new Map<string, BriefingEvidence>();

function useReaderStorage<T>(key: string, fallback: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored === null) return;
      const parsed: unknown = JSON.parse(stored);
      if (isValid(parsed)) setValue(parsed);
    } catch {
      // Storage may be unavailable or contain invalid JSON.
    }
  }, [key, isValid]);

  const save = (next: T) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Keep the reader usable when storage is unavailable.
    }
  };

  return [value, save] as const;
}

function isTermMastery(value: unknown): value is Record<string, boolean> {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.values(value).every((mastered) => typeof mastered === "boolean");
}

function isStuckSectionList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((key) => typeof key === "string");
}

function readerSectionId(chapterKey: string, sectionId: string) {
  return `curriculum-section:${chapterKey}::${sectionId}`;
}

function SectionHelp({
  chapterTitle,
  section,
  isStuck,
  onToggleStuck,
}: {
  chapterTitle: string;
  section: PrimerSectionBlock;
  isStuck: boolean;
  onToggleStuck: () => void;
}) {
  const [copyFeedback, setCopyFeedback] = useState<{ message: string; copied: boolean } | null>(null);

  useEffect(() => {
    if (!copyFeedback) return;
    const timeout = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [copyFeedback]);

  const copyPrompt = async () => {
    const prompt = [
      "我是经济学初学者，下面这一节读起来有点绕。请你用平实、好懂的语言一步步带我拆解：先用大白话讲清里面的关键术语，再用一个具体的生活例子串起因果关系；如果附带了公式，也请逐个说明符号的含义，并用一组简单数字演算一次。",
      `章节：${chapterTitle}\n小节：${section.title}`,
      section.paragraphs.join("\n\n"),
    ];
    if (section.formulaBlock) prompt.push(`公式：${section.formulaBlock.formula}`);

    try {
      await navigator.clipboard.writeText(prompt.join("\n\n"));
      setCopyFeedback({ message: "已复制，可直接去问 AI", copied: true });
    } catch {
      setCopyFeedback({ message: "复制失败，请重试", copied: false });
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-2 text-[12px]">
      <span className="text-muted">这一节有点绕？</span>
      <button
        type="button"
        onClick={onToggleStuck}
        className={`min-h-8 rounded-[5px] px-2 font-medium transition ${
          isStuck ? "bg-caution-wash text-caution hover:underline" : "text-muted hover:bg-inset hover:text-ink"
        }`}
      >
        {isStuck ? "已记为难点" : "标为难点"}
      </button>
      <button
        type="button"
        onClick={() => void copyPrompt()}
        className="min-h-8 rounded-[5px] px-2 font-medium text-brand transition hover:bg-brand-wash"
      >
        复制本节去问 AI
      </button>
      <span role="status" className={copyFeedback?.copied ? "text-brand" : "text-caution"}>
        {copyFeedback?.message}
      </span>
    </div>
  );
}

export function CurriculumSection({
  briefings,
  selectedBriefingId,
  onSelectBriefingId,
  highlightAnchorId,
  masteredLessonIds,
  onToggleMastered,
  onJumpToTarget,
}: CurriculumSectionProps) {
  const isReviewDeepLink = highlightAnchorId?.startsWith("review:") ?? false;
  const isChapterDeepLink = Boolean(highlightAnchorId?.startsWith("chapter:")) || isReviewDeepLink;
  const isIndustryArticleDeepLink = highlightAnchorId?.startsWith("industry-article:") ?? false;
  const isIndustryDeepLink =
    Boolean(highlightAnchorId?.startsWith("industry:")) || isIndustryArticleDeepLink;
  const [subView, setSubView] = useState<"spine" | "industries" | "primer">(
    isIndustryDeepLink
      ? "industries"
      : highlightAnchorId && !isChapterDeepLink
        ? "primer"
        : "spine"
  );
  const [selectedIndustryId, setSelectedIndustryId] = useState<string | null>(() =>
    highlightAnchorId?.startsWith("industry:")
      ? highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim()
      : null
  );
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(() =>
    isIndustryArticleDeepLink && highlightAnchorId
      ? highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim()
      : null
  );
  const [dataset, setDataset] = useState<CurriculumDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedModuleId, setSelectedModuleId] = useState<
    CurriculumModuleId | "all"
  >("all");
  const [selectedChapterKey, setSelectedChapterKey] = useState<string | null>(() =>
    isChapterDeepLink && highlightAnchorId
      ? highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim()
      : null
  );
  const { term: selectedTerm, setTerm, cardRef, openTerm, closeTerm } = useTermPopover();
  const [termMastery, setTermMastery] = useReaderStorage<Record<string, boolean>>(
    "dailydesk:term-mastery:v1", {}, isTermMastery
  );
  const updateTermMastery = (patch: Record<string, boolean>) => setTermMastery({ ...termMastery, ...patch });
  const [stuckSections, setStuckSections] = useReaderStorage<string[]>(
    "dailydesk:stuck-sections:v1", [], isStuckSectionList
  );

  const [transferDrafts, setTransferDrafts] =
    usePersonalStorage("transferDrafts", EMPTY_DRAFTS);
  const [transferHintsOpen, setTransferHintsOpen] = useState<
    Record<string, boolean>
  >({});
  const [transferRevealed, setTransferRevealed] = useState<
    Record<string, boolean>
  >({});

  const [spacedReviews, setSpacedReviews] =
    usePersonalStorage("spacedReviews", EMPTY_REVIEWS);
  const [delayedOpenMap, setDelayedOpenMap] = useState<Record<string, boolean>>(
    {}
  );
  const [delayedHintMap, setDelayedHintMap] = useState<Record<string, boolean>>(
    {}
  );
  const [delayedRevealedMap, setDelayedRevealedMap] = useState<
    Record<string, boolean>
  >({});

  const scheduleSpacedReview = useCallback(
    (ch: StandingCurriculumChapter) => {
      if (!ch.delayedTransferQuestion) return;
      const now = new Date();
      const due = new Date(now.getTime() + SEVEN_DAYS_MS);
      setSpacedReviews((prev) => {
        const existing = prev[ch.chapterKey];
        if (existing) return prev;
        return {
          ...prev,
          [ch.chapterKey]: {
            chapterKey: ch.chapterKey,
            chapterTitle: ch.title,
            firstCompletedAt: now.toISOString(),
            dueAt: due.toISOString(),
            delayedDraft: "",
          },
        };
      });
    },
    [setSpacedReviews]
  );

  const updateDelayedDraft = useCallback(
    (chapterKey: string, text: string) => {
      setSpacedReviews((prev) => {
        const existing = prev[chapterKey];
        if (!existing || existing.delayedCompletedAt) return prev;
        return { ...prev, [chapterKey]: { ...existing, delayedDraft: text } };
      });
    },
    [setSpacedReviews]
  );

  const markDelayedReviewComplete = useCallback(
    (chapterKey: string) => {
      setSpacedReviews((prev) => {
        const existing = prev[chapterKey];
        const now = new Date();
        if (!existing?.delayedDraft?.trim() || existing.delayedCompletedAt ||
            Date.parse(existing.dueAt) > now.getTime()) return prev;
        return {
          ...prev,
          [chapterKey]: { ...existing, delayedCompletedAt: now.toISOString() },
        };
      });
    },
    [setSpacedReviews]
  );

  const spacedQueueSummary = useMemo(() => {
    const nowMs = Date.now();
    const entries = Object.values(spacedReviews);
    const dueNow: SpacedReviewRecord[] = [];
    const upcoming: SpacedReviewRecord[] = [];
    const completed: SpacedReviewRecord[] = [];

    for (const item of entries) {
      if (item.delayedCompletedAt) {
        completed.push(item);
      } else if (new Date(item.dueAt).getTime() <= nowMs) {
        dueNow.push(item);
      } else {
        upcoming.push(item);
      }
    }
    dueNow.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    upcoming.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    return { dueNow, upcoming, completed, pendingCount: dueNow.length + upcoming.length };
  }, [spacedReviews]);

  const jumpToDelayedReview = (chapterKey: string) => {
    setSubView("spine");
    setSelectedModuleId("all");
    setSelectedChapterKey(chapterKey);
    setDelayedOpenMap((prev) => ({ ...prev, [chapterKey]: true }));
    window.setTimeout(() => {
      const el = document.getElementById("review:" + chapterKey);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  // Chapter and review links open the spine. Industry links open the atlas. Primer-top and section links open the companion.
  useEffect(() => {
    if (!highlightAnchorId) return;
    if (highlightAnchorId.startsWith("industry-article:")) {
      const targetArticle = highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim();
      setSubView("industries");
      if (targetArticle) setSelectedArticleId(targetArticle);
      return;
    }
    if (highlightAnchorId.startsWith("industry:")) {
      const targetIndustry = highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim();
      setSubView("industries");
      setSelectedArticleId(null);
      if (targetIndustry) setSelectedIndustryId(targetIndustry);
      return;
    }
    const openReview = highlightAnchorId.startsWith("review:");
    if (openReview || highlightAnchorId.startsWith("chapter:")) {
      const targetKey = highlightAnchorId.slice(highlightAnchorId.indexOf(":") + 1).trim();
      if (targetKey) {
        setSubView("spine");
        setSelectedModuleId("all");
        setSelectedChapterKey(targetKey);
        if (openReview) setDelayedOpenMap((prev) => ({ ...prev, [targetKey]: true }));
      }
      return;
    }
    setSubView("primer");
  }, [highlightAnchorId]);

  useEffect(() => {
    if (subView !== "primer" || highlightAnchorId !== "primer-top") return;
    const frame = window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    return () => window.cancelAnimationFrame(frame);
  }, [highlightAnchorId, subView]);

  // Identify current/latest briefing and its companion primer chapterKey
  const referenceBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedBriefingId) {
      const found = briefings.find((b) => b.id === selectedBriefingId);
      if (found) return found;
    }
    return briefings[0] ?? null;
  }, [briefings, selectedBriefingId]);

  const isLatestBriefing =
    Boolean(referenceBriefing) && referenceBriefing?.id === briefings[0]?.id;
  const referenceChapterKey =
    referenceBriefing?.primerChapter?.chapterKey ?? null;
  const companionBadgeLabel = isLatestBriefing
    ? "今日研报配套"
    : "当前研报配套";

  const fetchCurriculum = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/curriculum", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CurriculumDataset;
      setDataset(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "暂未加载到经济学体系课"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCurriculum();
  }, [fetchCurriculum, briefings.length]);

  const moduleMap = useMemo(() => {
    const map = new Map<string, CurriculumDataset["modules"][number]>();
    for (const m of dataset?.modules ?? []) {
      map.set(m.id, m);
    }
    return map;
  }, [dataset]);

  const chaptersByModule = useMemo(() => {
    const map = new Map<CurriculumModuleId, StandingCurriculumChapter[]>();
    for (const ch of dataset?.chapters ?? []) {
      const list = map.get(ch.moduleId) ?? [];
      list.push(ch);
      map.set(ch.moduleId, list);
    }
    return map;
  }, [dataset]);

  const visibleChapters = useMemo(() => {
    if (!dataset) return [];
    const base =
      selectedModuleId === "all"
        ? [...dataset.chapters]
        : dataset.chapters.filter((c) => c.moduleId === selectedModuleId);

    if (!referenceChapterKey) return base;
    return base.sort((a, b) => {
      const aMatch = a.chapterKey === referenceChapterKey ? 0 : 1;
      const bMatch = b.chapterKey === referenceChapterKey ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [dataset, selectedModuleId, referenceChapterKey]);

  const activeChapter = useMemo(() => {
    if (!dataset) return null;
    const publishedChapters = dataset.chapters.filter((c) => c.status === "published");
    return (
      dataset.chapters.find((c) => c.chapterKey === selectedChapterKey) ??
      publishedChapters.find((c) => c.chapterKey === "financial-basics-five-pillars") ??
      publishedChapters[0] ??
      null
    );
  }, [dataset, selectedChapterKey]);

  const mergedTerms = useMergedEditorialTerms(activeChapter?.terms);

  useEffect(() => {
    setTerm(null);
  }, [activeChapter?.chapterKey, subView, setTerm]);

  const termTextProps = { evidenceMap: EMPTY_EVIDENCE, terms: mergedTerms, onSelectTerm: openTerm };
  const selectedTermMastered = selectedTerm !== null && termMastery[selectedTerm.term] === true;
  const stuckChapterSections = activeChapter?.sections.filter((sec) =>
    stuckSections.includes(`${activeChapter.chapterKey}::${sec.id}`)
  ) ?? [];

  const toggleStuckSection = (chapterKey: string, sectionId: string) => {
    const key = `${chapterKey}::${sectionId}`;
    setStuckSections(stuckSections.includes(key)
      ? stuckSections.filter((item) => item !== key)
      : [...stuckSections, key]
    );
  };

  const activeChapterMatchedEdition = useMemo(() => {
    if (!activeChapter) return null;
    if (
      referenceBriefing &&
      (activeChapter.chapterKey === referenceChapterKey ||
        activeChapter.attachedCases.some(
          (c) => c.briefingId === referenceBriefing.id
        ))
    ) {
      return {
        briefingId: referenceBriefing.id,
        editionDate: referenceBriefing.editionDate,
        headline: referenceBriefing.headline,
        isCurrentReference: true,
      };
    }
    const latestAttached = activeChapter.attachedCases[0];
    if (latestAttached) {
      return {
        briefingId: latestAttached.briefingId,
        editionDate: latestAttached.editionDate,
        headline: latestAttached.headline,
        isCurrentReference: false,
      };
    }
    return null;
  }, [activeChapter, referenceBriefing, referenceChapterKey]);

  const resolvePrerequisiteLabel = (key: string) => {
    const mod = moduleMap.get(key);
    if (mod) return `${mod.code} ${mod.title}`;
    const ch = dataset?.chapters.find((c) => c.chapterKey === key);
    if (ch) return `${ch.chapterNumber} ${ch.title}`;
    return key;
  };

  return (
    <div
      id={subView === "primer" ? "primer-top" : undefined}
      // Keep the app's anchor scroll at the same destination as the explicit top scroll.
      className="space-y-8 scroll-mt-[100vh]"
    >
      {/* Top Dual-View Switcher (Curriculum Spine vs Daily Companion Primer) */}
      <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-4 border-b border-rule pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView("spine")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-[6px] px-4 text-[14px] font-medium transition ${
              subView === "spine"
                ? "bg-brand text-on-brand"
                : "bg-surface text-muted border border-rule hover:text-ink"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>宏观规律</span>
            {dataset && (
              <span className="font-numeric text-[12px] opacity-85">
                ({dataset.stats.publishedChapters} 章)
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubView("industries")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-[6px] px-4 text-[14px] font-medium transition ${
              subView === "industries"
                ? "bg-brand text-on-brand"
                : "bg-surface text-muted border border-rule hover:text-ink"
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>行业图谱</span>
            <span className="font-numeric text-[12px] opacity-85">
              ({INDUSTRY_ATLAS.length} 大底座)
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView("primer")}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-[6px] px-4 text-[14px] font-medium transition ${
              subView === "primer"
                ? "bg-brand text-on-brand"
                : "bg-surface text-muted border border-rule hover:text-ink"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>本期配套导读</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-[13px]">
          {subView === "spine" && (
            <button
              type="button"
              onClick={() => void fetchCurriculum()}
              disabled={loading}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-brand hover:underline underline-offset-4 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>刷新课程</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onJumpToTarget({ tab: "track-record" })}
            className="inline-flex min-h-[36px] items-center gap-1 font-medium text-muted transition hover:text-brand hover:underline underline-offset-4"
          >
            <span>去答案册</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ==================== SUBVIEW 2: INDUSTRY ATLAS (8 FOUNDATIONAL INDUSTRIES) ==================== */}
      {subView === "industries" && (
        <IndustryAtlasSection
          initialIndustryId={selectedIndustryId}
          initialArticleId={selectedArticleId}
          termMastery={termMastery}
          onToggleTermMastery={(term) =>
            updateTermMastery({ [term]: !termMastery[term] })
          }
          onOpenMacroChapter={(chapterKey) => {
            setSelectedModuleId("all");
            setSelectedChapterKey(chapterKey);
            setSubView("spine");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onOpenEarningsLab={(ticker, industryId) =>
            onJumpToTarget({
              tab: "industries",
              sub: "company",
              ticker,
              industryId,
              returnTo: industryId
                ? {
                    label: "返回行业画布",
                    tab: "industries",
                    industryId,
                  }
                : undefined,
            })
          }
          onOpenBriefing={(briefingId) =>
            onJumpToTarget({ tab: "briefing", briefingId })
          }
        />
      )}

      {/* ==================== SUBVIEW 3: COMPANION DAILY PRIMER ==================== */}
      {subView === "primer" && (
        <PrimerSection
          briefings={briefings}
          selectedBriefingId={selectedBriefingId}
          onSelectBriefingId={onSelectBriefingId}
          highlightAnchorId={highlightAnchorId}
          masteredLessonIds={masteredLessonIds}
          onToggleMastered={onToggleMastered}
          termMastery={termMastery}
          onUpdateTermMastery={updateTermMastery}
          onJumpToTarget={onJumpToTarget}
        />
      )}

      {/* ==================== SUBVIEW 1: STANDING CURRICULUM SPINE ==================== */}
      {subView === "spine" && (
        <div className="mx-auto max-w-[1040px] space-y-10">
          {/* Editorial Masthead */}
          <header className="border-b border-rule pb-7">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
              <span className="font-medium text-brand">
                长期沉淀的体系教材
              </span>
              {dataset && (
                <>
                  <span>·</span>
                  <span className="font-numeric">
                    {dataset.stats.totalModules} 大模块 ·{" "}
                    {dataset.stats.publishedChapters} 篇精编章节 ·{" "}
                    {dataset.stats.syncedBriefingCases} 个关联案例
                  </span>
                </>
              )}
            </div>
            <h1 className="font-editorial mt-3 text-[28px] font-bold leading-[1.22] text-ink sm:text-[38px]">
              宏观与金融经济学体系课
            </h1>
            <p className="reading-measure mt-3 text-[16px] leading-[1.78] text-muted">
              按先修顺序编排的宏观与金融教材。先讲透底层机制，再借<strong>反例</strong>划清边界、用<strong>金融史</strong>对照周期，最后以<strong>迁移题</strong>与<strong>隔周复答</strong>检验是否真懂。
            </p>

            {/* Spaced Transfer Review Queue Bar */}
            <div className="mt-5 rounded-[10px] border border-rule bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
                  <CalendarClock className="h-4 w-4 text-brand" />
                  <span className="font-semibold text-ink">
                    隔周复答清单
                  </span>
                  <span className="font-numeric rounded-[4px] bg-caution-wash px-2 py-0.5 text-[12px] font-medium text-caution">
                    已到期 {spacedQueueSummary.dueNow.length}
                  </span>
                  <span className="font-numeric rounded-[4px] bg-brand-wash px-2 py-0.5 text-[12px] font-medium text-brand">
                    待复答 {spacedQueueSummary.pendingCount}
                  </span>
                  <span className="font-numeric rounded-[4px] bg-inset px-2 py-0.5 text-[12px] text-muted">
                    已复答 {spacedQueueSummary.completed.length}
                  </span>
                </div>

                {activeChapter?.delayedTransferQuestion && spacedReviews[activeChapter.chapterKey] && (
                  <button
                    type="button"
                    onClick={() => jumpToDelayedReview(activeChapter.chapterKey)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] bg-brand px-3 text-[12px] font-medium text-on-brand transition hover:bg-brand-hover"
                  >
                    <span>开始本章隔周复答</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {spacedQueueSummary.dueNow.length > 0 ||
              spacedQueueSummary.upcoming.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-rule pt-3">
                  {[
                    ...spacedQueueSummary.dueNow,
                    ...spacedQueueSummary.upcoming,
                  ].map((item) => {
                    const isDue =
                      new Date(item.dueAt).getTime() <= Date.now();
                    const daysLeft = Math.max(
                      0,
                      Math.ceil(
                        (new Date(item.dueAt).getTime() - Date.now()) /
                          (24 * 60 * 60 * 1000)
                      )
                    );
                    return (
                      <button
                        key={item.chapterKey}
                        type="button"
                        onClick={() => jumpToDelayedReview(item.chapterKey)}
                        className={`inline-flex items-center gap-2 rounded-[6px] border px-3 py-1.5 text-[12px] transition ${
                          isDue
                            ? "border-caution/50 bg-caution-wash text-caution hover:opacity-90"
                            : "border-rule bg-paper text-ink hover:border-brand"
                        }`}
                      >
                        <span className="font-medium">
                          {item.chapterTitle}
                        </span>
                        <span className="font-numeric text-[11px] opacity-85">
                          {isDue ? "已到期 · 立即复答" : `${daysLeft} 天后到期`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-[13px] text-muted">
                  完成任意章节的首次迁移题后，系统会自动在 7 天后安排一次跨情境复答，帮你确认是否真正掌握了背后的因果机制。
                </p>
              )}
            </div>
          </header>

          {loading && !dataset && (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-[10px] bg-inset" />
              <div className="h-64 animate-pulse rounded-[10px] bg-inset" />
            </div>
          )}

          {error && !dataset && (
            <div className="rounded-[10px] border border-danger/30 bg-danger-wash p-6 text-danger">
              <div className="font-semibold">课程树加载失败</div>
              <p className="mt-1 text-[14px]">{error}</p>
            </div>
          )}

          {dataset && (
            <>
              {/* 6-Module Prerequisite Spine Map */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                    <GitBranch className="h-4 w-4 text-brand" />
                    <span>六大课程模块（点击筛选）</span>
                  </div>
                  {selectedModuleId !== "all" && (
                    <button
                      type="button"
                      onClick={() => setSelectedModuleId("all")}
                      className="text-[13px] font-medium text-brand hover:underline underline-offset-4"
                    >
                      查看全部 6 个模块
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {dataset.modules.map((mod) => {
                    const modChapters = chaptersByModule.get(mod.id) ?? [];
                    const selected = selectedModuleId === mod.id;
                    const hasPublished = modChapters.length > 0;

                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => {
                          setSelectedModuleId(selected ? "all" : mod.id);
                          if (modChapters.length > 0) {
                            setSelectedChapterKey(modChapters[0].chapterKey);
                          }
                        }}
                        className={`flex flex-col justify-between rounded-[10px] border p-4 text-left transition ${
                          selected
                            ? "border-brand bg-brand-wash/55"
                            : "border-rule bg-surface hover:border-brand/60"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-numeric font-semibold text-brand">
                              {mod.code} · 第 {mod.order} 阶
                            </span>
                            <span
                              className={`rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium ${
                                hasPublished
                                  ? "bg-brand-wash text-brand"
                                  : "bg-inset text-muted"
                              }`}
                            >
                              {hasPublished
                                ? `${modChapters.length} 篇已上线`
                                : "框架待编"}
                            </span>
                          </div>
                          <div className="font-editorial mt-1.5 text-[17px] font-bold text-ink">
                            {mod.title}
                          </div>
                          <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                            {mod.coreQuestion}
                          </p>
                        </div>

                        <div className="mt-3 border-t border-rule/70 pt-2 text-[11px] text-muted">
                          先修：
                          {mod.prerequisites.length === 0
                            ? "零门槛起点"
                            : mod.prerequisites
                                .map((pid) => moduleMap.get(pid)?.code ?? pid)
                                .join(" + ")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Chapter Selector Strip + Full Textbook Reader */}
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
                {/* Left Standing Chapter Rail */}
                <aside className="space-y-3">
                  <div className="text-[12px] font-semibold tracking-wider text-muted uppercase">
                    已上线章节（{visibleChapters.length}）
                  </div>
                  {visibleChapters.length === 0 ? (
                    <div className="rounded-[8px] bg-inset p-4 text-[14px] text-muted">
                      该模块正在编撰中，将随后续研报案例陆续上线。你可以先阅读相邻模块的已上线章节。
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleChapters.map((ch) => {
                        const isActive =
                          activeChapter?.chapterKey === ch.chapterKey;
                        const isCompanion =
                          Boolean(referenceChapterKey) &&
                          ch.chapterKey === referenceChapterKey;
                        const mod = moduleMap.get(ch.moduleId);
                        return (
                          <button
                            key={ch.chapterKey}
                            type="button"
                            onClick={() => setSelectedChapterKey(ch.chapterKey)}
                            className={`w-full rounded-[8px] border p-3.5 text-left transition ${
                              isActive
                                ? "border-brand bg-surface ring-1 ring-brand/40"
                                : isCompanion
                                  ? "border-brand/50 border-l-4 border-l-brand bg-brand-wash/35 hover:border-brand"
                                  : "border-rule bg-surface/60 hover:border-brand/50"
                            }`}
                          >
                            {isCompanion && (
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <span className="inline-flex items-center rounded-[4px] bg-brand px-2 py-0.5 text-[11px] font-semibold text-on-brand">
                                  {companionBadgeLabel}
                                </span>
                                {referenceBriefing && (
                                  <span className="font-numeric text-[11px] text-brand">
                                    {referenceBriefing.editionDate}
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-numeric font-semibold text-brand">
                                {ch.chapterNumber} · {mod?.code ?? ""}
                              </span>
                              <span className="text-muted">
                                {ch.source === "briefing_sync"
                                  ? "研报沉淀"
                                  : "常设精编"}
                              </span>
                            </div>
                            <div className="font-editorial mt-1 text-[15px] font-semibold leading-[1.4] text-ink">
                              {ch.title}
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted">
                              <span>约 {ch.readingMinutes} 分钟</span>
                              {ch.attachedCases.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span>
                                    {ch.attachedCases.length} 个研报案例
                                  </span>
                                </>
                              )}
                            </div>
                            {ch.attachedCases.length === 0 &&
                              ch.source === "builtin" && (
                                <div className="mt-1.5 text-[11px] leading-[1.45] text-muted/90">
                                  基础核心章，后续研报涉及同主题时会自动收入案例
                                </div>
                              )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </aside>

                {/* Right Textbook Chapter Reader */}
                {activeChapter && (
                  <article
                    id={`chapter:${activeChapter.chapterKey}`}
                    className={`scroll-mt-24 space-y-9 rounded-[12px] border bg-surface p-6 transition sm:p-8 ${
                      highlightAnchorId === `chapter:${activeChapter.chapterKey}`
                        ? "border-brand ring-2 ring-brand/35"
                        : "border-rule"
                    }`}
                  >
                    {/* Chapter Header */}
                    <header className="border-b border-rule pb-6">
                      <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                        <span className="font-numeric rounded-[4px] bg-brand-wash px-2 py-0.5 font-semibold text-brand">
                          {activeChapter.chapterNumber}
                        </span>
                        <span className="font-medium text-ink">
                          {moduleMap.get(activeChapter.moduleId)?.title}
                        </span>
                        <span>·</span>
                        <span>约 {activeChapter.readingMinutes} 分钟</span>
                        {activeChapter.prerequisites.length > 0 && (
                          <>
                            <span>·</span>
                            <span>
                              先修：
                              {activeChapter.prerequisites
                                .map(resolvePrerequisiteLabel)
                                .join(" / ")}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="font-editorial mt-3 text-[26px] font-bold leading-[1.25] text-ink sm:text-[32px]">
                        {activeChapter.title}
                      </h2>
                      <p className="reading-measure mt-2.5 text-[16px] leading-[1.75] text-muted">
                        {activeChapter.subtitle}
                      </p>
                      {stuckChapterSections.length > 0 && (
                        <details className="group mt-3" key={activeChapter.chapterKey}>
                          <summary className="inline-flex min-h-8 w-fit cursor-pointer list-none items-center gap-1.5 rounded-full bg-caution-wash px-2.5 text-[12px] font-medium text-caution hover:underline [&::-webkit-details-marker]:hidden">
                            待重读难点 · {stuckChapterSections.length} 节
                            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 group-open:rotate-180" />
                          </summary>
                          <ul className="mt-2 flex flex-wrap gap-2">
                            {stuckChapterSections.map((sec) => (
                              <li key={sec.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = document.getElementById(readerSectionId(activeChapter.chapterKey, sec.id));
                                    target?.focus({ preventScroll: true });
                                    target?.scrollIntoView({ block: "start" });
                                  }}
                                  className="rounded-[5px] border border-rule bg-paper px-2.5 py-1.5 text-[12px] text-brand hover:border-brand hover:underline"
                                >
                                  {sec.numberLabel} {sec.title}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      {/* Direct Companion Briefing Action Strip */}
                      {activeChapterMatchedEdition ? (
                        <div className="mt-4 flex flex-col gap-3 rounded-[10px] border border-brand/40 bg-brand-wash/45 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[12px]">
                              <span className="rounded-[4px] bg-brand px-2 py-0.5 font-semibold text-on-brand">
                                {activeChapterMatchedEdition.isCurrentReference
                                  ? companionBadgeLabel
                                  : `关联 ${activeChapterMatchedEdition.editionDate} 期研报`}
                              </span>
                              <span className="font-numeric text-muted">
                                {activeChapterMatchedEdition.editionDate}
                              </span>
                            </div>
                            <div className="mt-1 truncate text-[14px] font-medium text-ink">
                              {activeChapterMatchedEdition.headline}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToTarget({
                                  tab: "briefing",
                                  briefingId:
                                    activeChapterMatchedEdition.briefingId,
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                            >
                              <span>
                                {activeChapterMatchedEdition.isCurrentReference &&
                                isLatestBriefing
                                  ? "查看今日研报正文"
                                  : "查看对应研报正文"}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectBriefingId?.(
                                  activeChapterMatchedEdition.briefingId
                                );
                                setSubView("primer");
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] border border-brand/50 bg-surface px-3 text-[13px] font-medium text-brand transition hover:bg-brand-wash"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>查看本期逐段导读</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        activeChapter.source === "builtin" && (
                          <div className="mt-4 rounded-[8px] border border-rule bg-inset/70 px-4 py-2.5 text-[13px] text-muted">
                            基础核心章：后续每日研报涉及同一机制时，会自动将真实案例收入本章。
                          </div>
                        )
                      )}

                      {/* Reverse Bridge: Which Real-World Industries This Macro Chapter Hits First */}
                      {(() => {
                        const matchedIndustries = getIndustriesForMacroChapter(
                          activeChapter.chapterKey
                        );
                        if (matchedIndustries.length === 0) return null;
                        return (
                          <div className="mt-4 rounded-[10px] border border-rule bg-inset/60 px-4 py-3.5">
                            <div className="text-[12px] font-semibold text-brand">
                              落地到真实世界 · 这章宏观规律最先传导到哪些行业？
                            </div>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {matchedIndustries.map((ind) => (
                                <button
                                  key={ind.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedIndustryId(ind.id);
                                    setSubView("industries");
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-rule bg-surface px-3 py-1.5 text-[13px] font-medium text-ink transition hover:border-brand hover:bg-brand-wash/60 hover:text-brand"
                                >
                                  <span className="font-numeric text-[11px] text-brand">
                                    {ind.code}
                                  </span>
                                  <span>{ind.name}</span>
                                  <ArrowRight className="h-3 w-3 opacity-70" />
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Opening Puzzle + Core Thesis */}
                      <div className="mt-5 space-y-4 rounded-[10px] border-t-2 border-brand bg-inset p-5">
                        <div>
                          <div className="text-[12px] font-semibold tracking-wide text-brand uppercase">
                            核心谜题
                          </div>
                          <p className="reading-measure mt-1.5 text-[16px] leading-[1.8] text-ink">
                            <RichEditorialText text={activeChapter.corePuzzle} {...termTextProps} />
                          </p>
                        </div>
                        <div className="border-t border-rule pt-3.5">
                          <div className="text-[12px] font-semibold text-muted">
                            一句话底层本质
                          </div>
                          <p className="reading-measure mt-1 text-[15px] font-medium leading-[1.75] text-ink">
                            <RichEditorialText text={activeChapter.coreThesis} {...termTextProps} />
                          </p>
                        </div>
                      </div>

                      {/* Live FRED Verification Callout if linked */}
                      {activeChapter.relatedTrackRecordId && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-brand/30 bg-brand-wash/40 px-4 py-3 text-[14px]">
                          <div className="flex items-center gap-2 text-ink">
                            <Compass className="h-4 w-4 shrink-0 text-brand" />
                            <span>
                              本章配有一条<strong>可直连 FRED 官方数据核验</strong>的实战条目
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToTarget({ tab: "track-record" })
                            }
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline underline-offset-4"
                          >
                            <span>去「回访」核验</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </header>

                    {Boolean(activeChapter.prerequisiteBlocks?.length) && (
                      <details key={activeChapter.chapterKey} open className="group rounded-[10px] border border-rule bg-paper px-4 py-3 sm:px-5">
                        <summary className="flex min-h-8 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 text-ink [&::-webkit-details-marker]:hidden">
                          <span className="font-editorial text-[16px] font-semibold">
                            读前 60 秒：先备齐这 {activeChapter.prerequisiteBlocks?.length} 块基础积木
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-muted">
                            <span className="group-open:hidden">展开</span>
                            <span className="hidden group-open:inline">收起</span>
                            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 group-open:rotate-180" />
                          </span>
                        </summary>
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                          {activeChapter.prerequisiteBlocks?.map((block) => (
                            <div key={block.title} className="min-w-0 rounded-[7px] border border-rule bg-surface p-3.5">
                              <h3 className="font-editorial text-[15px] font-semibold text-ink">{block.title}</h3>
                              <p className="mt-1.5 text-[13px] leading-[1.7] text-ink">{block.plainExplanation}</p>
                              <p className="mt-2 border-t border-rule pt-2 text-[13px] leading-[1.7] text-muted">
                                <span className="font-medium text-brand">生活例子：</span>
                                {block.lifeExample}
                              </p>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    {/* Continuous Textbook Sections */}
                    <div className="space-y-9">
                      {activeChapter.sections.map((sec) => (
                        <section
                          key={`${activeChapter.chapterKey}::${sec.id}`}
                          id={readerSectionId(activeChapter.chapterKey, sec.id)}
                          tabIndex={-1}
                          className="reading-measure space-y-4"
                        >
                          <div>
                            <div className="flex items-start gap-2.5">
                              <span className="font-numeric mt-0.5 shrink-0 text-[14px] font-semibold text-brand">
                                {sec.numberLabel}
                              </span>
                              <h3 className="font-editorial min-w-0 text-[21px] font-bold leading-[1.35] wrap-anywhere text-ink">
                                {sec.title}
                              </h3>
                              {stuckChapterSections.includes(sec) && (
                                <span className="mt-0.5 shrink-0 whitespace-nowrap rounded-full bg-caution-wash px-2 py-0.5 text-[11px] font-medium text-caution">
                                  难点
                                </span>
                              )}
                            </div>
                            {sec.summaryLine && (
                              <p className="mt-1 text-[14px] text-muted">
                                <RichEditorialText text={sec.summaryLine} {...termTextProps} />
                              </p>
                            )}
                          </div>

                          <div className="space-y-3.5 text-[16px] leading-[1.85] text-ink">
                            {sec.paragraphs.map((p, idx) => (
                              <p key={idx}><RichEditorialText text={p} {...termTextProps} /></p>
                            ))}
                          </div>

                          {sec.plainAnalogy && (
                            <details className="group rounded-[8px] border border-rule bg-paper px-4 py-2.5">
                              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-brand hover:underline [&::-webkit-details-marker]:hidden">
                                觉得这段有点抽象？换个生活例子慢慢讲
                                <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
                              </summary>
                              <div className="mb-1 mt-2 space-y-2 rounded-[6px] bg-inset p-3.5 text-[14px] leading-[1.75] text-ink">
                                <h4 className="font-editorial text-[16px] font-semibold">{sec.plainAnalogy.title}</h4>
                                <p>{sec.plainAnalogy.story}</p>
                                <p className="border-t border-rule pt-2 text-muted">
                                  <span className="font-semibold text-brand">回到本节概念：</span>
                                  {sec.plainAnalogy.bridgeToFormal}
                                </p>
                              </div>
                            </details>
                          )}

                          {sec.formulaBlock && (
                            <div className="rounded-[8px] border border-rule bg-paper p-5">
                              <div className="text-[12px] font-semibold text-brand uppercase">
                                核心恒等式 · {sec.formulaBlock.title}
                              </div>
                              <FormulaMath formula={sec.formulaBlock.formula} displayMode className="mt-3 border-y border-rule" />
                              <dl className="mt-3 grid grid-cols-1 gap-2.5 text-[14px] sm:grid-cols-2">
                                {sec.formulaBlock.variableNotes.map((v, vi) => (
                                  <div
                                    key={vi}
                                    className="min-w-0 rounded-[6px] bg-inset px-3 py-2"
                                  >
                                    <dt className="overflow-x-auto font-semibold text-brand">
                                      <FormulaMath formula={v.symbol} displayMode={false} />
                                    </dt>
                                    <dd className="mt-0.5 text-ink">
                                      {v.meaning}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                              {sec.formulaBlock.boundaryNote && (
                                <p className="mt-3 text-[13px] text-caution">
                                  <span className="font-semibold">
                                    边界前提：
                                  </span>
                                  <RichEditorialText text={sec.formulaBlock.boundaryNote} {...termTextProps} />
                                </p>
                              )}
                            </div>
                          )}

                          {sec.workedExample && (
                            <div className="rounded-[8px] border border-rule bg-paper p-5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[13px] font-semibold text-brand">
                                  {sec.workedExample.title}
                                </span>
                                <span className="rounded-[4px] bg-inset px-2 py-0.5 text-[11px] text-muted">
                                  课堂假设算例
                                </span>
                              </div>
                              <p className="mt-2 text-[14px] text-muted">
                                {sec.workedExample.setup}
                              </p>
                              <div className="mt-3 overflow-x-auto">
                                <table className="w-full min-w-[440px] border-collapse text-left text-[13px]">
                                  <thead>
                                    <tr className="border-b-2 border-brand/40 text-muted">
                                      <th className="py-2 pr-3 font-semibold">
                                        情景
                                      </th>
                                      <th className="py-2 pr-3 font-semibold">
                                        输入
                                      </th>
                                      <th className="py-2 pr-3 font-semibold">
                                        结果
                                      </th>
                                      <th className="py-2 font-semibold">
                                        直观含义
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-rule">
                                    {sec.workedExample.rows.map((r, ri) => (
                                      <tr key={ri} className="align-top">
                                        <td className="py-2 pr-3 font-medium text-ink">
                                          {r.scenario}
                                        </td>
                                        <td className="font-numeric py-2 pr-3 text-muted">
                                          {r.inputs}
                                        </td>
                                        <td className="font-numeric py-2 pr-3 font-semibold text-brand">
                                          {r.result}
                                        </td>
                                        <td className="py-2 text-ink">
                                          {r.takeaway}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              <p className="mt-3 border-l-2 border-brand pl-3 text-[14px] text-ink">
                                {sec.workedExample.conclusion}
                              </p>
                            </div>
                          )}

                          {sec.comparisonTable && (
                            <div className="rounded-[8px] border border-rule bg-paper p-5">
                              <div className="text-[13px] font-semibold text-brand">
                                {sec.comparisonTable.title}
                              </div>
                              <div className="mt-3 overflow-x-auto">
                                <table className="w-full min-w-[460px] border-collapse text-left text-[13px] wrap-anywhere">
                                  <thead>
                                    <tr className="border-b-2 border-brand/40 text-muted">
                                      {sec.comparisonTable.columns.map(
                                        (col, ci) => (
                                          <th
                                            key={ci}
                                            className="py-2 pr-3 last:pr-0 font-semibold"
                                          >
                                            {col}
                                          </th>
                                        )
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-rule">
                                    {sec.comparisonTable.rows.map((row, ri) => (
                                      <tr key={ri} className="align-top">
                                        <td className="py-2 pr-3 font-medium text-ink">
                                          {row[0]}
                                        </td>
                                        <td className="py-2 pr-3 text-ink">
                                          {row[1]}
                                        </td>
                                        <td className="py-2 text-ink">
                                          {row[2]}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {sec.keyTakeaway && (
                            <div className="border-l-2 border-brand bg-brand-wash/35 py-2.5 pr-4 pl-3.5 text-[14px] leading-[1.7] text-ink">
                              <span className="font-semibold text-brand">
                                本节记住：
                              </span>
                              <RichEditorialText text={sec.keyTakeaway} {...termTextProps} />
                            </div>
                          )}
                          <SectionHelp
                            chapterTitle={activeChapter.title}
                            section={sec}
                            isStuck={stuckChapterSections.includes(sec)}
                            onToggleStuck={() => toggleStuckSection(activeChapter.chapterKey, sec.id)}
                          />
                        </section>
                      ))}
                    </div>

                    {/* Counterexample Boundary + Historical Anchor */}
                    <div className="grid grid-cols-1 gap-5 border-t border-rule pt-7 md:grid-cols-2">
                      {/* Strongest Counterexample */}
                      <div className="rounded-[10px] border border-caution/30 bg-caution-wash/55 p-5">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-caution uppercase">
                          <ShieldAlert className="h-4 w-4" />
                          <span>最强反例边界</span>
                        </div>
                        <h3 className="font-editorial mt-2 text-[18px] font-bold text-ink">
                          {activeChapter.counterexample.title}
                        </h3>
                        <p className="mt-2 text-[14px] leading-[1.7] text-muted">
                          <span className="font-semibold text-ink">
                            流行误断：
                          </span>
                          <RichEditorialText text={activeChapter.counterexample.commonClaim} {...termTextProps} />
                        </p>
                        <p className="mt-2 text-[14px] leading-[1.7] text-ink">
                          <span className="font-semibold text-caution">
                            失效机制：
                          </span>
                          <RichEditorialText text={activeChapter.counterexample.whyItFails} {...termTextProps} />
                        </p>
                        <p className="mt-2 border-t border-caution/20 pt-2 text-[13px] leading-[1.65] text-caution">
                          <span className="font-semibold">成立条件：</span>
                          <RichEditorialText text={activeChapter.counterexample.boundaryCondition} {...termTextProps} />
                        </p>
                      </div>

                      {/* Financial History Anchor */}
                      <div className="rounded-[10px] border border-rule bg-inset p-5">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand uppercase">
                          <History className="h-4 w-4" />
                          <span>
                            经典金融史对照 · {activeChapter.historicalAnchor.era}
                          </span>
                        </div>
                        <h3 className="font-editorial mt-2 text-[18px] font-bold text-ink">
                          {activeChapter.historicalAnchor.title}
                        </h3>
                        <p className="mt-2 text-[14px] leading-[1.7] text-ink">
                          <RichEditorialText text={activeChapter.historicalAnchor.whatHappened} {...termTextProps} />
                        </p>
                        <p className="mt-2 text-[14px] leading-[1.7] text-muted">
                          <span className="font-semibold text-ink">
                            底层教训：
                          </span>
                          <RichEditorialText text={activeChapter.historicalAnchor.mechanismLesson} {...termTextProps} />
                        </p>
                        <p className="mt-2 border-t border-rule pt-2 text-[13px] font-medium leading-[1.65] text-brand">
                          <RichEditorialText text={activeChapter.historicalAnchor.modernTakeaway} {...termTextProps} />
                        </p>
                      </div>
                    </div>

                    {/* Interactive Transfer Question (换素材迁移题) */}
                    <section className="rounded-[10px] border-t-2 border-brand bg-paper p-6">
                      <div className="reading-measure space-y-4">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand uppercase">
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {activeChapter.transferQuestion.contextLabel}
                          </span>
                        </div>
                        <p className="text-[15px] leading-[1.78] text-ink">
                          {activeChapter.transferQuestion.scenario}
                        </p>
                        <p className="text-[16px] font-semibold leading-[1.65] text-ink">
                          {activeChapter.transferQuestion.prompt}
                        </p>

                        <textarea
                          value={transferDrafts[activeChapter.chapterKey] ?? ""}
                          onChange={(e) =>
                            setTransferDrafts((prev) => ({
                              ...prev,
                              [activeChapter.chapterKey]: e.target.value,
                            }))
                          }
                          rows={3}
                          placeholder="换个场景，先用两三句话写下你的推导，再对照解析…"
                          className="w-full rounded-[6px] border border-control bg-surface p-3.5 text-[15px] leading-[1.7] text-ink placeholder:text-muted/70"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setTransferHintsOpen((prev) => ({
                                ...prev,
                                [activeChapter.chapterKey]:
                                  !prev[activeChapter.chapterKey],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"
                          >
                            <span>
                              {transferHintsOpen[activeChapter.chapterKey]
                                ? "收起思路提示"
                                : "看思路提示"}
                            </span>
                            {transferHintsOpen[activeChapter.chapterKey] ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={!transferDrafts[activeChapter.chapterKey]?.trim() && !transferRevealed[activeChapter.chapterKey]}
                            onClick={() => {
                              const nextVal =
                                !transferRevealed[activeChapter.chapterKey];
                              setTransferRevealed((prev) => ({
                                ...prev,
                                [activeChapter.chapterKey]: nextVal,
                              }));
                              if (nextVal) {
                                scheduleSpacedReview(activeChapter);
                                const completionId = "chapter:" + activeChapter.chapterKey;
                                if (!masteredLessonIds.includes(completionId)) onToggleMastered(completionId);
                              }
                            }}
                            className="inline-flex min-h-[38px] items-center rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                          >
                            {transferRevealed[activeChapter.chapterKey]
                              ? "收起迁移解析"
                              : "提交迁移题并看解析"}
                          </button>
                        </div>

                        {transferHintsOpen[activeChapter.chapterKey] && (
                          <div className="rounded-[6px] bg-inset px-4 py-2.5 text-[14px] text-muted">
                            <span className="font-semibold text-ink">
                              提示：
                            </span>
                            {activeChapter.transferQuestion.hint}
                          </div>
                        )}

                        {transferRevealed[activeChapter.chapterKey] && (
                          <div className="space-y-3 rounded-[8px] border-l-2 border-brand bg-inset p-4 text-[15px] leading-[1.8] text-ink">
                            <div>
                              <div className="text-[12px] font-semibold text-brand">
                                迁移参考解析
                              </div>
                              <p className="mt-1">
                                {activeChapter.transferQuestion.referenceAnswer}
                              </p>
                            </div>
                            <div className="border-t border-rule pt-2.5 text-[14px] font-medium">
                              <span className="text-brand">核心迁移原则：</span>
                              {activeChapter.transferQuestion.keyPrinciple}
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Delayed Spaced Transfer Review (隔周换素材迁移复答) */}
                    {activeChapter.delayedTransferQuestion && spacedReviews[activeChapter.chapterKey] && (() => {
                      const dq = activeChapter.delayedTransferQuestion;
                      const reviewRec = spacedReviews[activeChapter.chapterKey];
                      const isDelayedOpen = Boolean(
                        delayedOpenMap[activeChapter.chapterKey]
                      );
                      const isDelayedDone = Boolean(
                        reviewRec?.delayedCompletedAt
                      );
                      const isDueNow =
                        Boolean(reviewRec) &&
                        !isDelayedDone &&
                        new Date(reviewRec.dueAt).getTime() <= Date.now();
                      const daysLeft = reviewRec
                        ? Math.max(
                            0,
                            Math.ceil(
                              (new Date(reviewRec.dueAt).getTime() -
                                Date.now()) /
                                (24 * 60 * 60 * 1000)
                            )
                          )
                        : null;

                      return (
                        <section
                          id={"review:" + activeChapter.chapterKey}
                          className="scroll-mt-24 rounded-[10px] border border-brand/35 bg-inset/75 p-6"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                                <span className="inline-flex items-center gap-1 font-semibold text-brand uppercase">
                                  <CalendarClock className="h-3.5 w-3.5" />
                                  <span>{dq.contextLabel}</span>
                                </span>
                                {isDelayedDone ? (
                                  <span className="rounded-[4px] bg-brand-wash px-2 py-0.5 font-semibold text-brand">
                                    已完成隔周复答
                                  </span>
                                ) : isDueNow ? (
                                  <span className="rounded-[4px] bg-caution-wash px-2 py-0.5 font-semibold text-caution">
                                    已到期 · 建议立即复答
                                  </span>
                                ) : reviewRec ? (
                                  <span className="font-numeric rounded-[4px] bg-surface px-2 py-0.5 text-muted">
                                    约 {daysLeft} 天后可提交复答
                                  </span>
                                ) : (
                                  <span className="rounded-[4px] bg-surface px-2 py-0.5 text-muted">
                                    跨情境二次检验
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[13px] text-muted">
                                换到陌生国家与年代，检验你掌握的是否是底层机制，而不只是记住了原题答案。
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setDelayedOpenMap((prev) => ({
                                  ...prev,
                                  [activeChapter.chapterKey]: !isDelayedOpen,
                                }))
                              }
                              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                            >
                              <span>
                                {isDelayedOpen
                                  ? "收起隔周复答题"
                                  : "开始隔周复答"}
                              </span>
                              {isDelayedOpen ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </div>

                          {isDelayedOpen && (
                            <div className="reading-measure mt-5 space-y-4 border-t border-rule pt-5">
                              <p className="text-[15px] leading-[1.78] text-ink">
                                {dq.scenario}
                              </p>
                              <p className="text-[16px] font-semibold leading-[1.65] text-ink">
                                {dq.prompt}
                              </p>

                              <textarea
                                value={reviewRec.delayedDraft ?? ""}
                                readOnly={isDelayedDone}
                                onChange={(e) => updateDelayedDraft(activeChapter.chapterKey, e.target.value)}
                                rows={3}
                                placeholder="试着不翻回上文，用本章的核心逻辑与边界条件写出推导，输入后会自动保存…"
                                className="w-full rounded-[6px] border border-control bg-surface p-3.5 text-[15px] leading-[1.7] text-ink placeholder:text-muted/70"
                              />

                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDelayedHintMap((prev) => ({
                                      ...prev,
                                      [activeChapter.chapterKey]:
                                        !prev[activeChapter.chapterKey],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"
                                >
                                  <span>
                                    {delayedHintMap[activeChapter.chapterKey]
                                      ? "收起思路提示"
                                      : "看思路提示"}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!isDelayedDone && (!isDueNow || !reviewRec.delayedDraft?.trim())}
                                  onClick={() => {
                                    const nextRev =
                                      !delayedRevealedMap[
                                        activeChapter.chapterKey
                                      ];
                                    setDelayedRevealedMap((prev) => ({
                                      ...prev,
                                      [activeChapter.chapterKey]: nextRev,
                                    }));
                                    if (nextRev) {
                                      markDelayedReviewComplete(activeChapter.chapterKey);
                                    }
                                  }}
                                  className="inline-flex min-h-[38px] items-center rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                                >
                                  {delayedRevealedMap[activeChapter.chapterKey]
                                    ? "收起复答解析"
                                    : isDelayedDone ? "查看复答解析" : "提交复答并看解析"}
                                </button>
                              </div>

                              {delayedHintMap[activeChapter.chapterKey] && (
                                <div className="rounded-[6px] bg-paper px-4 py-2.5 text-[14px] text-muted">
                                  <span className="font-semibold text-ink">
                                    提示：
                                  </span>
                                  {dq.hint}
                                </div>
                              )}

                              {delayedRevealedMap[activeChapter.chapterKey] && (
                                <div className="space-y-3 rounded-[8px] border-l-2 border-brand bg-paper p-4 text-[15px] leading-[1.8] text-ink">
                                  <div>
                                    <div className="text-[12px] font-semibold text-brand">
                                      隔周复答参考解析
                                    </div>
                                    <p className="mt-1">{dq.referenceAnswer}</p>
                                  </div>
                                  <div className="border-t border-rule pt-2.5 text-[14px] font-medium">
                                    <span className="text-brand">
                                      跨情境核心原则：
                                    </span>
                                    {dq.keyPrinciple}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </section>
                      );
                    })()}

                    {/* Core Terms Mastery & Attached Briefing Cases */}
                    <footer className="space-y-5 border-t border-rule pt-6">
                      {activeChapter.terms.length > 0 && (
                        <div>
                          <div className="text-[12px] font-semibold text-muted uppercase">
                            本章核心术语掌握标记
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {activeChapter.terms.map((t) => {
                              const mastered = masteredLessonIds.includes(t.id);
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => onToggleMastered(t.id)}
                                  title={t.shortDefinition}
                                  className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[13px] font-medium transition ${
                                    mastered
                                      ? "border-brand bg-brand-wash text-brand"
                                      : "border-control bg-paper text-ink hover:border-brand"
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>{t.term}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {activeChapter.attachedCases.length > 0 && (
                        <div className="rounded-[8px] bg-inset p-4">
                          <div className="text-[12px] font-semibold text-muted">
                            本章收录的往期研报案例与证据快照（共 {activeChapter.attachedCases.length} 期，长期保留）
                          </div>
                          <div className="mt-3 space-y-3">
                            {activeChapter.attachedCases.map((c) => {
                              const stillInHotArchive = briefings.some(
                                (b) => b.id === c.briefingId
                              );
                              return (
                                <div
                                  key={c.briefingId}
                                  className="rounded-[8px] border border-rule bg-surface p-3.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                                    <span className="text-ink">
                                      <span className="font-numeric mr-2 font-medium text-brand">
                                        {c.editionDate}
                                      </span>
                                      {c.headline}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onJumpToTarget({
                                          tab: "briefing",
                                          briefingId: c.briefingId,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                                    >
                                      <span>
                                        {stillInHotArchive
                                          ? "回看该期研报"
                                          : "查看归档摘要"}
                                      </span>
                                      <ArrowRight className="h-3 w-3" />
                                    </button>
                                  </div>

                                  {c.evidenceSnapshot &&
                                    c.evidenceSnapshot.length > 0 && (
                                      <div className="mt-2.5 space-y-1.5 border-t border-rule pt-2.5 text-[12px] leading-[1.6] text-muted">
                                        <div className="font-semibold text-ink">
                                          同期证据快照：
                                        </div>
                                        {c.evidenceSnapshot.map((ev) => (
                                          <div
                                            key={ev.id}
                                            className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between"
                                          >
                                            <span className="min-w-0 flex-1 wrap-anywhere text-ink/90">
                                              {ev.metric && (
                                                <span className="font-numeric mr-1.5 font-semibold text-brand">
                                                  [{ev.metric}]
                                                </span>
                                              )}
                                              {ev.text}
                                            </span>
                                            {ev.url && (
                                              <a
                                                href={ev.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-w-0 max-w-full shrink-0 items-start gap-0.5 font-medium text-brand hover:underline underline-offset-4 sm:max-w-[40%]"
                                              >
                                                <span className="min-w-0 wrap-anywhere">
                                                  {ev.source || "官方原件"}
                                                </span>
                                                <ExternalLink className="mt-0.5 h-2.5 w-2.5 shrink-0" />
                                              </a>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {activeChapter.attachedCases.length === 0 && (
                        <div className="flex items-center gap-2 text-[13px] text-muted">
                          <AlertTriangle className="h-3.5 w-3.5 text-brand" />
                          <span>
                            后续每日研报涉及同一机制时，会自动将对应案例收录到本章。
                          </span>
                        </div>
                      )}
                    </footer>
                  </article>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {subView === "spine" && selectedTerm && (
        <TermPopover
          term={selectedTerm}
          cardRef={cardRef}
          mastered={selectedTermMastered}
          onToggleMastered={() => updateTermMastery({ [selectedTerm.term]: !selectedTermMastered })}
          onClose={closeTerm}
        />
      )}
    </div>
  );
}
