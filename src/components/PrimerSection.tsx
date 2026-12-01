"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Library,
  Sparkles,
  X,
} from "lucide-react";
import { ECONOMICS_GLOSSARY } from "@/lib/economics-glossary";
import type {
  DailyBriefing,
  EconomicsLesson,
  LessonDifficulty,
  NavTab,
  PrimerChapter,
  PrimerInlineTerm,
  PrimerTopicId,
} from "@/lib/types";
import { RichEditorialText } from "./RichEditorialText";
import { FormulaMath } from "./FormulaMath";

export interface CrossNavigationTarget {
  tab: NavTab;
  briefingId?: string;
  anchorId?: string;
}

interface PrimerSectionProps {
  briefings: DailyBriefing[];
  selectedBriefingId?: string | null;
  onSelectBriefingId?: (id: string) => void;
  highlightAnchorId?: string | null;
  masteredLessonIds: string[];
  onToggleMastered: (lessonId: string) => void;
  termMastery: Record<string, boolean>;
  onUpdateTermMastery: (patch: Record<string, boolean>) => void;
  onJumpToTarget: (target: CrossNavigationTarget) => void;
}

const LEVEL_BADGE: Record<LessonDifficulty, string> = {
  零基础: "bg-brand-wash text-brand",
  入门: "bg-gemini-wash text-gemini",
  进阶衔接: "bg-caution-wash text-caution",
};

const TOPIC_ORDER: Array<{ id: PrimerTopicId; label: string; desc: string }> = [
  {
    id: "inflation-policy",
    label: "通胀与货币政策",
    desc: "物价口径、央行反应函数与预期差的形成机制",
  },
  {
    id: "rates-valuation",
    label: "利率与资产定价",
    desc: "名义利率拆解、折现模型与久期/现金流博弈",
  },
  {
    id: "growth-credit",
    label: "增长、周期与信用",
    desc: "需求放缓辨析、信用利差与盈利修正信号",
  },
  {
    id: "fx-crossborder",
    label: "汇率与跨境资金",
    desc: "利差、套息平仓与全球流动性传导管道",
  },
  {
    id: "industry-earnings",
    label: "产业周期与盈利兑现",
    desc: "资本开支周期、产业链定价权与现金流转化",
  },
  {
    id: "market-microstructure",
    label: "预期定价与市场结构",
    desc: "仓位拥挤、空头回补与市场广度检验",
  },
];

interface CatalogEntry {
  chapterKey: string;
  chapter: PrimerChapter;
  latestBriefingId: string;
  latestEditionDate: string;
  attachedEditions: Array<{
    briefingId: string;
    editionDate: string;
    headline: string;
    reuseMode: "original" | "updated_case";
  }>;
}

interface GlossaryEntry {
  id: string;
  term: string;
  englishTerm?: string;
  shortDefinition: string;
  intuitionNote?: string;
  sourceLabel: string;
  briefingId: string;
  editionDate: string;
  anchorId?: string;
  isLegacy?: boolean;
}

interface LegacyAggregatedLesson extends EconomicsLesson {
  editionDate: string;
  briefingId: string;
  briefingHeadline: string;
}

type TermIdentity = Pick<PrimerInlineTerm, "id" | "term">;

export function useMergedEditorialTerms(chapterTerms?: PrimerInlineTerm[]) {
  return useMemo(() => {
    const byTerm = new Map<string, PrimerInlineTerm>();
    for (const term of [...(chapterTerms ?? []), ...ECONOMICS_GLOSSARY]) {
      if (!byTerm.has(term.term)) byTerm.set(term.term, term);
    }
    return [...byTerm.values()];
  }, [chapterTerms]);
}

export function useTermPopover() {
  const [term, setTerm] = useState<PrimerInlineTerm | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (term) cardRef.current?.focus({ preventScroll: true });
  }, [term]);

  const openTerm = (next: PrimerInlineTerm) => {
    const trigger = document.activeElement;
    triggerRef.current = trigger instanceof HTMLElement ? trigger : null;
    setTerm(next);
    if (term === next) cardRef.current?.focus({ preventScroll: true });
  };

  const closeTerm = () => {
    setTerm(null);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return { term, setTerm, cardRef, openTerm, closeTerm };
}

export function TermPopover({
  term,
  cardRef,
  mastered,
  onToggleMastered,
  onClose,
}: {
  term: PrimerInlineTerm;
  cardRef: React.RefObject<HTMLElement | null>;
  mastered: boolean;
  onToggleMastered: () => void;
  onClose: () => void;
}) {
  return createPortal(
    <aside
      ref={cardRef}
      aria-labelledby="reader-term-title"
      aria-describedby="reader-term-definition"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto max-h-[45vh] max-w-xl overflow-y-auto overscroll-contain rounded-[10px] border border-rule bg-paper p-4 shadow-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="reader-term-title" className="font-editorial text-[18px] font-bold text-ink">{term.term}</h3>
          {term.englishTerm && <p className="mt-0.5 text-[12px] text-muted">{term.englishTerm}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭术语卡片"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[5px] text-muted hover:bg-inset hover:text-ink"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <p id="reader-term-definition" className="mt-2 text-[14px] leading-[1.7] text-ink">{term.shortDefinition}</p>
      {term.intuitionNote && (
        <p className="mt-2 rounded-[6px] bg-inset px-3 py-2 text-[13px] leading-[1.7] text-muted">
          <span className="font-semibold text-brand">生活直觉：</span>
          {term.intuitionNote}
        </p>
      )}
      <button
        type="button"
        aria-pressed={mastered}
        onClick={onToggleMastered}
        className="mt-3 min-h-8 rounded-[5px] border border-rule px-3 text-[13px] font-medium text-brand hover:border-brand hover:bg-brand-wash"
      >
        {mastered ? "已掌握 · 标回生词" : "我懂了"}
      </button>
    </aside>,
    document.body
  );
}

export function PrimerSection({
  briefings,
  selectedBriefingId,
  onSelectBriefingId,
  highlightAnchorId,
  masteredLessonIds,
  onToggleMastered,
  termMastery,
  onUpdateTermMastery,
  onJumpToTarget,
}: PrimerSectionProps) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null
  );
  const selectedId = selectedBriefingId ?? internalSelectedId;

  const [viewMode, setViewMode] = useState<"chapter" | "catalog" | "glossary">(
    "chapter"
  );
  const [filterStatus, setFilterStatus] = useState<
    "all" | "unmastered" | "mastered"
  >("all");
  const { term: activeTerm, setTerm, cardRef, openTerm, closeTerm } = useTermPopover();
  const [showAdvancedBox, setShowAdvancedBox] = useState(false);
  const [showReviewDetail, setShowReviewDetail] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>("chapter-top");
  const [legacyOpenIds, setLegacyOpenIds] = useState<Record<string, boolean>>(
    {}
  );

  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedId) {
      const found = briefings.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return (
      briefings.find(
        (b) => Boolean(b.primerChapter) || (b.economicsPrimer?.length ?? 0) > 0
      ) ?? briefings[0]
    );
  }, [briefings, selectedId]);

  const chapter = activeBriefing?.primerChapter ?? null;
  const mergedTerms = useMergedEditorialTerms(chapter?.terms);

  const evidenceMap = useMemo(() => {
    const map = new Map<string, DailyBriefing["evidence"][number]>();
    if (!activeBriefing) return map;
    for (const ev of activeBriefing.evidence) {
      map.set(ev.id, ev);
    }
    return map;
  }, [activeBriefing]);

  const termTextProps = { evidenceMap, terms: mergedTerms, activeTermId: activeTerm?.id, onSelectTerm: openTerm };
  const isTermMastered = useCallback(
    ({ id, term }: TermIdentity) => {
      const saved = termMastery[term];
      return typeof saved === "boolean" ? saved : masteredLessonIds.includes(id);
    },
    [masteredLessonIds, termMastery]
  );
  const isGlossaryEntryMastered = useCallback(
    (entry: GlossaryEntry) => entry.isLegacy ? masteredLessonIds.includes(entry.id) : isTermMastered(entry),
    [isTermMastered, masteredLessonIds]
  );

  useEffect(() => {
    setTerm(null);
  }, [activeBriefing?.id, viewMode, setTerm]);

  // Reset per-chapter transient UI when switching edition
  useEffect(() => {
    setShowAdvancedBox(false);
    setShowReviewDetail(false);
  }, [activeBriefing?.id, chapter]);

  // Ensure chapter view is shown if an anchor jump arrives
  useEffect(() => {
    if (highlightAnchorId) {
      setViewMode("chapter");
    }
  }, [highlightAnchorId]);

  const handleSelectEdition = (id: string) => {
    setInternalSelectedId(id);
    onSelectBriefingId?.(id);
    setLegacyOpenIds({});
  };

  // Standing Textbook Catalog grouped by topicId, deduplicated by chapterKey
  const catalogByTopic = useMemo(() => {
    const keyMap = new Map<string, CatalogEntry>();
    for (const b of briefings) {
      if (!b.primerChapter) continue;
      const ch = b.primerChapter;
      const existing = keyMap.get(ch.chapterKey);
      if (!existing) {
        keyMap.set(ch.chapterKey, {
          chapterKey: ch.chapterKey,
          chapter: ch,
          latestBriefingId: b.id,
          latestEditionDate: b.editionDate,
          attachedEditions: [
            {
              briefingId: b.id,
              editionDate: b.editionDate,
              headline: b.headline,
              reuseMode: ch.reuseMode,
            },
          ],
        });
      } else {
        existing.attachedEditions.push({
          briefingId: b.id,
          editionDate: b.editionDate,
          headline: b.headline,
          reuseMode: ch.reuseMode,
        });
      }
    }

    return TOPIC_ORDER.map((topic) => ({
      ...topic,
      entries: Array.from(keyMap.values()).filter(
        (e) => e.chapter.topicId === topic.id
      ),
    })).filter((g) => g.entries.length > 0);
  }, [briefings]);

  // Unified Glossary Index (new primerChapter.terms + legacy economicsPrimer cards)
  const glossaryEntries: GlossaryEntry[] = useMemo(() => {
    const seen = new Set<string>();
    const list: GlossaryEntry[] = [];

    for (const b of briefings) {
      if (b.primerChapter) {
        for (const t of b.primerChapter.terms) {
          if (seen.has(t.id)) continue;
          seen.add(t.id);
          list.push({
            id: t.id,
            term: t.term,
            englishTerm: t.englishTerm,
            shortDefinition: t.shortDefinition,
            intuitionNote: t.intuitionNote,
            sourceLabel: `${b.primerChapter.chapterNumber ?? b.editionDate} · ${b.primerChapter.title}`,
            briefingId: b.id,
            editionDate: b.editionDate,
            anchorId: b.primerChapter.sections[0]?.id,
          });
        }
      }
      for (const legacy of b.economicsPrimer ?? []) {
        if (seen.has(legacy.id)) continue;
        seen.add(legacy.id);
        list.push({
          id: legacy.id,
          term: legacy.term,
          englishTerm: legacy.englishTerm,
          shortDefinition: legacy.plainDefinition,
          intuitionNote: legacy.beginnerTrap,
          sourceLabel: `${b.editionDate} 期（词条版）`,
          briefingId: b.id,
          editionDate: b.editionDate,
          isLegacy: true,
        });
      }
    }
    return list;
  }, [briefings]);

  const filteredGlossary = useMemo(() => {
    return glossaryEntries.filter((g) => {
      const done = isGlossaryEntryMastered(g);
      if (filterStatus === "mastered") return done;
      if (filterStatus === "unmastered") return !done;
      return true;
    });
  }, [glossaryEntries, filterStatus, isGlossaryEntryMastered]);

  const legacyEditionLessons: LegacyAggregatedLesson[] = useMemo(() => {
    if (!activeBriefing?.economicsPrimer) return [];
    return activeBriefing.economicsPrimer.map((lesson) => ({
      ...lesson,
      editionDate: activeBriefing.editionDate,
      briefingId: activeBriefing.id,
      briefingHeadline: activeBriefing.headline,
    }));
  }, [activeBriefing]);

  const chapterToc = useMemo(() => {
    if (!chapter) return [];
    const items: Array<{ id: string; label: string }> = [
      { id: "chapter-top", label: "本章谜题" },
      ...chapter.sections.map((s) => ({
        id: s.id,
        label: `${s.numberLabel} ${s.title}`,
      })),
    ];
    if (chapter.caseStudy) {
      items.push({ id: "chapter-case", label: "回到本期案例" });
    }
    if (chapter.advancedBox) {
      items.push({ id: "chapter-advanced", label: "进阶专栏" });
    }
    items.push({ id: "chapter-bridge", label: "带着原理回研报" });
    return items;
  }, [chapter]);

  // Scrollspy for textbook TOC
  useEffect(() => {
    if (viewMode !== "chapter" || chapterToc.length === 0) return;
    const handleScroll = () => {
      let current = chapterToc[0].id;
      for (const item of chapterToc) {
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
  }, [viewMode, chapterToc]);

  const chapterMasteredCount = useMemo(() => {
    if (!chapter) return 0;
    return chapter.terms.filter(isTermMastered).length;
  }, [chapter, isTermMastered]);

  const totalMasteredCount = useMemo(
    () => glossaryEntries.filter(isGlossaryEntryMastered).length,
    [glossaryEntries, isGlossaryEntryMastered]
  );

  const setChapterTermsMastered = (terms: TermIdentity[], mastered: boolean) => {
    onUpdateTermMastery(Object.fromEntries(terms.map(({ term }) => [term, mastered])));
    for (const { id } of terms) {
      if (masteredLessonIds.includes(id) !== mastered) onToggleMastered(id);
    }
  };

  const toggleActiveTermMastered = () => {
    if (!activeTerm) return;
    const mastered = !isTermMastered(activeTerm);
    if (chapter?.terms.some((term) => term.id === activeTerm.id)) {
      setChapterTermsMastered([activeTerm], mastered);
    } else {
      onUpdateTermMastery({ [activeTerm.term]: mastered });
    }
  };

  const returnToBriefing = (anchorId: string) => {
    if (activeBriefing) onJumpToTarget({ tab: "briefing", briefingId: activeBriefing.id, anchorId });
  };
  const hasDebate = Boolean(activeBriefing && (activeBriefing.views.length || activeBriefing.divergences.length));
  const hasTransmission = Boolean(activeBriefing?.transmissionChain.length);

  return (
    <div className="relative xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,832px)_minmax(0,1fr)] xl:gap-6">
      {/* Left Balance Spacer */}
      <div className="hidden xl:block" aria-hidden="true" />

      {/* Center Textbook Reading Column */}
      <div className="mx-auto w-full max-w-[832px] space-y-9">
        {/* Top Mode & Edition Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setViewMode("chapter")}
              className={`relative min-h-[40px] pb-2 text-[14px] font-medium transition ${
                viewMode === "chapter"
                  ? "text-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              本期教材章
              {viewMode === "chapter" && (
                <span className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-brand" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("catalog")}
              className={`relative min-h-[40px] pb-2 text-[14px] font-medium transition ${
                viewMode === "catalog"
                  ? "text-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              讲义目录
              {catalogByTopic.length > 0 && (
                <span className="font-numeric ml-1 text-[12px] opacity-80">
                  ({catalogByTopic.reduce((a, g) => a + g.entries.length, 0)})
                </span>
              )}
              {viewMode === "catalog" && (
                <span className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-brand" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("glossary")}
              className={`relative min-h-[40px] pb-2 text-[14px] font-medium transition ${
                viewMode === "glossary"
                  ? "text-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              术语索引
              <span className="font-numeric ml-1 text-[12px] opacity-80">
                ({totalMasteredCount}/{glossaryEntries.length})
              </span>
              {viewMode === "glossary" && (
                <span className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-brand" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-3">
            {briefings.length > 1 && viewMode === "chapter" && activeBriefing && (
              <select
                value={activeBriefing.id}
                onChange={(e) => handleSelectEdition(e.target.value)}
                aria-label="选择对应期数前导课"
                className="min-h-[36px] rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
              >
                {briefings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.editionDate} 期
                    {b.primerChapter ? " · 教材章" : " · 词条版"}
                  </option>
                ))}
              </select>
            )}

            {activeBriefing && (
              <button
                type="button"
                onClick={() =>
                  onJumpToTarget({
                    tab: "briefing",
                    briefingId: activeBriefing.id,
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium text-brand hover:underline underline-offset-4"
              >
                <span>同期研报</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* ==================== MODE 1: TEXTBOOK CHAPTER VIEW ==================== */}
        {viewMode === "chapter" && activeBriefing && chapter && (
          <article className="space-y-11">
            {/* Chapter Masthead */}
            <header id="chapter-top" className="border-b border-rule pb-8">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="font-numeric font-semibold text-brand">
                  {chapter.chapterNumber || "Macro Primer"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-ink">
                  {chapter.topicLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-numeric">
                  配套 {activeBriefing.editionDate} 研报
                </span>
                <span aria-hidden="true">·</span>
                <span>约 {chapter.readingMinutes} 分钟</span>
                <span
                  className={`rounded-[4px] px-2 py-0.5 text-[12px] font-medium ${
                    chapter.reuseMode === "updated_case"
                      ? "bg-gemini-wash text-gemini"
                      : "bg-brand-wash text-brand"
                  }`}
                >
                  {chapter.reuseMode === "updated_case"
                    ? "常设理论章 · 更新本期案例"
                    : "新编教材章"}
                </span>
              </div>

              <h1 className="font-editorial mt-4 text-[30px] font-bold leading-[1.22] tracking-tight text-ink sm:text-[40px] [text-wrap:balance]">
                {chapter.title}
              </h1>

              {chapter.subtitle && (
                <p className="reading-measure mt-3.5 text-[17px] leading-[1.75] text-muted sm:text-[18px]">
                  {chapter.subtitle}
                </p>
              )}

              {/* GPT Review / Pending Status Strip */}
              <div className="mt-5">
                {chapter.review.status === "pending_review" ? (
                  <div className="rounded-[8px] border border-caution/30 bg-caution-wash px-4 py-3 text-[14px] leading-[1.65] text-caution">
                    <div className="flex items-center gap-2 font-semibold">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>
                        教材待审（研报已准时发布，GPT 严谨性复核完成后将自动勘误补发）
                      </span>
                    </div>
                    {chapter.review.errataNote && (
                      <p className="mt-1 text-[13px] opacity-90">
                        {chapter.review.errataNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                    <button
                      type="button"
                      onClick={() => setShowReviewDetail((v) => !v)}
                      aria-expanded={showReviewDetail}
                      className="inline-flex items-center gap-1.5 rounded-[5px] bg-brand-wash px-2.5 py-1 font-medium text-brand transition hover:opacity-90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {chapter.review.status === "verified"
                          ? `${chapter.review.reviewerLabel || "GPT-6.2 Sol"} 已审校公式、口径与反例`
                          : "单模型初稿"}
                      </span>
                      {showReviewDetail ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {chapter.sections.length >= 3 && (
                      <a
                        href={`#${chapter.sections[chapter.sections.length - 1].id}`}
                        className="inline-flex items-center gap-1 text-muted transition hover:text-brand hover:underline underline-offset-4"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>
                          已有基础？直跳{" "}
                          {chapter.sections[chapter.sections.length - 1].numberLabel}
                        </span>
                      </a>
                    )}
                  </div>
                )}

                {showReviewDetail && chapter.review.status !== "pending_review" && (
                  <div className="mt-3 rounded-[8px] border border-rule bg-surface px-4 py-3 text-[13px] leading-[1.65] text-muted">
                    {chapter.review.checkedItems &&
                      chapter.review.checkedItems.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {chapter.review.checkedItems.map((item, i) => (
                            <span
                              key={i}
                              className="rounded-[4px] bg-inset px-2 py-0.5 text-ink"
                            >
                              ✓ {item}
                            </span>
                          ))}
                        </div>
                      )}
                    {chapter.review.errataNote && (
                      <p className="mt-2 text-ink">
                        <span className="font-medium text-brand">
                          审校说明：
                        </span>
                        {chapter.review.errataNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Opening Puzzle Lead Box */}
              <div className="mt-7 rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:p-7">
                <div className="reading-measure">
                  <div className="text-[12px] font-semibold tracking-wider text-brand uppercase">
                    本章导言 · 从今日真实新闻的一个谜题出发
                  </div>
                  <p className="mt-3 text-[17px] leading-[1.82] text-ink">
                    <RichEditorialText text={chapter.puzzleLead} {...termTextProps} />
                  </p>

                  {chapter.learningGoals.length > 0 && (
                    <div className="mt-5 border-t border-rule pt-4">
                      <div className="text-[12px] font-semibold text-muted">
                        读完本章，你能独立回答：
                      </div>
                      <ul className="mt-2 space-y-1.5 text-[15px] leading-[1.7] text-ink">
                        {chapter.learningGoals.map((goal, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="font-numeric mt-0.5 text-[12px] font-semibold text-brand">
                              0{idx + 1}
                            </span>
                            <span>{goal}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {chapter.prerequisiteBlocks && chapter.prerequisiteBlocks.length > 0 && (
              <div key={activeBriefing.id} className="rounded-[10px] border border-rule bg-inset/70 p-4 sm:p-5">
                <h2 className="font-editorial text-[17px] font-semibold text-ink">读前 60 秒</h2>
                <div className="mt-3 grid items-start gap-2.5 sm:grid-cols-2">
                  {chapter.prerequisiteBlocks.map((block) => (
                    <details key={block.title} className="group min-w-0 rounded-[7px] border border-rule bg-surface px-3.5 py-2">
                      <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-[14px] font-medium text-brand [&::-webkit-details-marker]:hidden">
                        {block.title}
                        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
                      </summary>
                      <div className="space-y-2 pb-1 pt-1 text-[14px] leading-[1.7] text-ink">
                        <p><RichEditorialText text={block.plainExplanation} {...termTextProps} /></p>
                        <p className="border-t border-rule pt-2 text-muted">
                          <span className="font-medium text-brand">生活例子：</span>
                          <RichEditorialText text={block.lifeExample} {...termTextProps} />
                        </p>
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            )}

            {/* Continuous Textbook Sections (§1 -> §2 -> §3) */}
            <div className="space-y-12">
              {chapter.sections.map((sec) => {
                const isHighlighted = highlightAnchorId === sec.id;
                const caseLinks = [
                  ...activeBriefing.transmissionChain
                    .filter((item) => item.primerSectionId === sec.id)
                    .map((item) => ({ anchorId: "transmission", title: item.actor, hint: item.primerHint || item.variable })),
                  ...activeBriefing.divergences
                    .filter((item) => item.primerSectionId === sec.id)
                    .map((item) => ({ anchorId: "debate", title: item.dimension, hint: item.primerHint })),
                ];
                return (
                  <section
                    key={`${activeBriefing.id}:${sec.id}`}
                    id={sec.id}
                    className={`scroll-mt-24 transition ${
                      isHighlighted
                        ? "rounded-[10px] bg-brand-wash/40 p-5 ring-1 ring-brand/40 sm:p-6"
                        : ""
                    }`}
                  >
                    <div className="reading-measure">
                      <div className="flex items-start gap-3">
                        <span className="font-numeric mt-1 shrink-0 text-[15px] font-semibold text-brand">
                          {sec.numberLabel}
                        </span>
                        <h2 className="font-editorial min-w-0 text-[23px] font-bold leading-[1.35] wrap-anywhere text-ink sm:text-[27px]">
                          {sec.title}
                        </h2>
                      </div>
                      {sec.summaryLine && (
                        <p className="mt-2 text-[15px] leading-[1.65] text-muted">
                          <RichEditorialText text={sec.summaryLine} {...termTextProps} />
                        </p>
                      )}

                      {/* Continuous Narrative Prose */}
                      <div className="mt-5 space-y-4 text-[17px] leading-[1.85] text-ink">
                        {sec.paragraphs.map((para, pIdx) => (
                          <p key={pIdx}>
                            <RichEditorialText text={para} {...termTextProps} />
                          </p>
                        ))}
                      </div>

                      {sec.plainAnalogy && (
                        <details className="group mt-5 rounded-[8px] border border-rule bg-surface px-4 py-2.5">
                          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-brand hover:underline [&::-webkit-details-marker]:hidden">
                            觉得这段有点抽象？换个生活例子慢慢讲
                            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
                          </summary>
                          <div className="mb-1 mt-2 space-y-2 rounded-[6px] bg-inset p-3.5 text-[14px] leading-[1.75] text-ink">
                            <h3 className="font-editorial text-[16px] font-semibold">{sec.plainAnalogy.title}</h3>
                            <p><RichEditorialText text={sec.plainAnalogy.story} {...termTextProps} /></p>
                            <p className="border-t border-rule pt-2 text-muted">
                              <span className="font-semibold text-brand">回到本节概念：</span>
                              <RichEditorialText text={sec.plainAnalogy.bridgeToFormal} {...termTextProps} />
                            </p>
                          </div>
                        </details>
                      )}

                      {/* Optional Formula & Economic Identity Block */}
                      {sec.formulaBlock && (
                        <div className="mt-6 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                          <div className="text-[12px] font-semibold tracking-wide text-brand uppercase">
                            核心恒等式 · {sec.formulaBlock.title}
                          </div>
                          <FormulaMath formula={sec.formulaBlock.formula} displayMode className="mt-3 border-y border-rule" />
                          {sec.formulaBlock.variableNotes.length > 0 && (
                            <dl className="mt-4 grid grid-cols-1 gap-2.5 text-[14px] leading-[1.65] sm:grid-cols-2">
                              {sec.formulaBlock.variableNotes.map((v, vi) => (
                                <div key={vi} className="rounded-[6px] bg-inset px-3 py-2">
                                  <dt className="overflow-x-auto text-ink">
                                    <FormulaMath formula={v.symbol} displayMode={false} />
                                  </dt>
                                  <dd className="mt-0.5 text-ink">
                                    {v.meaning}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          {sec.formulaBlock.boundaryNote && (
                            <p className="mt-3.5 text-[13px] leading-[1.65] text-caution">
                              <span className="font-semibold">成立前提与边界：</span>
                              {sec.formulaBlock.boundaryNote}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Optional Worked Numerical Example */}
                      {sec.workedExample && (
                        <div className="mt-6 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-brand">
                              {sec.workedExample.title}
                            </span>
                            <span className="rounded-[4px] bg-inset px-2 py-0.5 text-[11px] font-medium text-muted">
                              课堂假设算例 · 非实时报价
                            </span>
                          </div>
                          <p className="mt-2.5 text-[15px] leading-[1.7] text-muted">
                            {sec.workedExample.setup}
                          </p>
                          <div className="mt-4 overflow-x-auto">
                            <table className="w-full min-w-[460px] border-collapse text-left text-[14px]">
                              <thead>
                                <tr className="border-b-2 border-brand/40 text-[12px] text-muted">
                                  <th className="py-2 pr-3 font-semibold">情景</th>
                                  <th className="py-2 pr-3 font-semibold">输入假设</th>
                                  <th className="py-2 pr-3 font-semibold">现值结果</th>
                                  <th className="py-2 font-semibold">直观含义</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-rule">
                                {sec.workedExample.rows.map((row, rIdx) => (
                                  <tr key={rIdx} className="align-top">
                                    <td className="py-2.5 pr-3 font-medium text-ink">
                                      {row.scenario}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-3 text-[13px] text-muted">
                                      {row.inputs}
                                    </td>
                                    <td className="font-numeric py-2.5 pr-3 font-semibold text-brand">
                                      {row.result}
                                    </td>
                                    <td className="py-2.5 text-ink">
                                      {row.takeaway}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <p className="mt-4 border-l-2 border-brand pl-3.5 text-[15px] leading-[1.7] text-ink">
                            {sec.workedExample.conclusion}
                          </p>
                        </div>
                      )}

                      {/* Optional Side-by-Side Comparison / Regime Table */}
                      {sec.comparisonTable && (
                        <div className="mt-6 rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                          <div className="text-[13px] font-semibold text-brand">
                            {sec.comparisonTable.title}
                          </div>
                          <div className="mt-3.5 overflow-x-auto">
                            <table className="w-full min-w-[480px] border-collapse text-left text-[14px] wrap-anywhere">
                              <thead>
                                <tr className="border-b-2 border-brand/40 text-[12px] text-muted">
                                  {sec.comparisonTable.columns.map((col, ci) => (
                                    <th
                                      key={ci}
                                      className="py-2 pr-3 last:pr-0 font-semibold"
                                    >
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-rule">
                                {sec.comparisonTable.rows.map((row, ri) => (
                                  <tr key={ri} className="align-top">
                                    <td className="py-2.5 pr-3 font-medium text-ink">
                                      {row[0]}
                                    </td>
                                    <td className="py-2.5 pr-3 text-ink">
                                      {row[1]}
                                    </td>
                                    <td className="py-2.5 text-ink">
                                      {row[2]}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Section Key Takeaway */}
                      {sec.keyTakeaway && (
                        <div className="mt-5 border-l-2 border-brand bg-brand-wash/35 py-3 pr-4 pl-4 text-[15px] leading-[1.75] text-ink">
                          <span className="font-semibold text-brand">
                            本节核心：
                          </span>
                          <RichEditorialText text={sec.keyTakeaway} {...termTextProps} />
                        </div>
                      )}

                      {caseLinks.length > 0 && (
                        <aside className="mt-6 rounded-[8px] border border-rule border-l-2 border-l-brand bg-inset/70 px-4 py-3.5 sm:px-5">
                          <h3 className="font-editorial text-[16px] font-semibold text-ink">
                            <span aria-hidden="true">🔎 </span>这一节用来解今天研报的哪一处？
                          </h3>
                          <ul className="mt-2 divide-y divide-rule">
                            {caseLinks.map(({ anchorId, title, hint }, index) => (
                              <li key={`${anchorId}:${index}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                                <div className="min-w-0 flex-[1_1_15rem]">
                                  <p className="text-[14px] font-medium text-ink">
                                    <span className="text-brand">{anchorId === "debate" ? "双模型交锋" : "宏观传导"}</span> · {title}
                                  </p>
                                  {hint && <p className="mt-1 text-[13px] leading-[1.65] text-muted">{hint}</p>}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => returnToBriefing(anchorId)}
                                  className="min-h-9 text-[13px] font-medium text-brand hover:underline underline-offset-4"
                                >
                                  回研报看这一处 →
                                </button>
                              </li>
                            ))}
                          </ul>
                        </aside>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Case Study: Apply the Chapter Back to Today's Frozen Packet */}
            {chapter.caseStudy && (
              <section
                id="chapter-case"
                className="scroll-mt-24 border-t border-rule pt-9"
              >
                <div className="reading-measure">
                  <div className="text-[12px] font-semibold tracking-wider text-brand uppercase">
                    本期案例回扣 · 用本章框架看 {activeBriefing.editionDate}
                  </div>
                  <h2 className="font-editorial mt-2 text-[22px] font-bold leading-[1.35] text-ink sm:text-[26px]">
                    {chapter.caseStudy.title}
                  </h2>
                  <div className="mt-4 space-y-4 text-[17px] leading-[1.85] text-ink">
                    {chapter.caseStudy.paragraphs.map((p, idx) => (
                      <p key={idx}>
                        <RichEditorialText text={p} {...termTextProps} />
                      </p>
                    ))}
                  </div>
                  {chapter.caseStudy.missingEvidenceNote && (
                    <div className="mt-5 rounded-[8px] bg-caution-wash px-4 py-3.5 text-[15px] leading-[1.75] text-caution">
                      <span className="font-semibold">
                        <AlertTriangle className="mr-1.5 inline h-4 w-4 align-text-bottom" />
                        本期证据边界（尚未证实的部分）：
                      </span>
                      {chapter.caseStudy.missingEvidenceNote}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Optional Collapsible Advanced Method Box */}
            {chapter.advancedBox && (
              <section
                id="chapter-advanced"
                className="scroll-mt-24 border-t border-rule pt-8"
              >
                <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
                  <button
                    type="button"
                    aria-expanded={showAdvancedBox}
                    onClick={() => setShowAdvancedBox((v) => !v)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-gemini uppercase">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>进阶专栏 · 方法与边界（选读）</span>
                      </div>
                      <h3 className="font-editorial mt-1 text-[20px] font-semibold text-ink">
                        {chapter.advancedBox.title}
                      </h3>
                      {chapter.advancedBox.subtitle && (
                        <p className="mt-0.5 text-[14px] text-muted">
                          {chapter.advancedBox.subtitle}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand">
                      <span>{showAdvancedBox ? "收起" : "展开深挖"}</span>
                      {showAdvancedBox ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {showAdvancedBox && (
                    <div className="reading-measure mt-5 space-y-4 border-t border-rule pt-5 text-[16px] leading-[1.82] text-ink">
                      {chapter.advancedBox.paragraphs.map((p, idx) => (
                        <p key={idx}>
                          <RichEditorialText text={p} {...termTextProps} />
                        </p>
                      ))}
                      {chapter.advancedBox.pitfallWarning && (
                        <div className="rounded-[6px] bg-caution-wash px-4 py-3 text-[15px] leading-[1.7] text-caution">
                          <span className="font-semibold">进阶误区提示：</span>
                          {chapter.advancedBox.pitfallWarning}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* End-of-Chapter Bridge to Briefing */}
            <section
              id="chapter-bridge"
              className="scroll-mt-24 rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold tracking-wider text-brand uppercase">
                    从教科书走向实战 · 带着问题进入同期研报
                  </div>
                  <h2 className="font-editorial mt-1.5 text-[22px] font-bold text-ink sm:text-[26px]">
                    《{activeBriefing.editionDate}》双 AI 研报检验清单
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToTarget({
                      tab: "briefing",
                      briefingId: activeBriefing.id,
                    })
                  }
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-[6px] bg-brand px-4 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
                >
                  <span>通读同期研报</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {chapter.terms.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-[13px]">
                  <div className="text-muted">
                    本章收录{" "}
                    <span className="font-numeric font-medium text-ink">{chapter.terms.length}</span>{" "}
                    个核心术语，已掌握{" "}
                    <span className="font-numeric font-medium text-brand">
                      {chapterMasteredCount} / {chapter.terms.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {chapterMasteredCount < chapter.terms.length && (
                      <button
                        type="button"
                        onClick={() => setChapterTermsMastered(chapter.terms, true)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3 font-medium text-ink transition hover:border-brand hover:text-brand"
                      >
                        <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        标记本章术语全部掌握
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode("glossary")}
                      className="min-h-[34px] px-2 font-medium text-brand hover:underline underline-offset-4"
                    >
                      去术语索引复习
                    </button>
                  </div>
                </div>
              )}

              {chapter.readingQuestions.length > 0 && (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {chapter.readingQuestions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() =>
                        onJumpToTarget({
                          tab: "briefing",
                          briefingId: activeBriefing.id,
                          anchorId: q.targetAnchor,
                        })
                      }
                      className="group flex flex-col justify-between rounded-[8px] border border-rule bg-surface p-5 text-left transition hover:border-brand"
                    >
                      <div>
                        <div className="font-numeric text-[12px] font-semibold text-brand">
                          问题 0{idx + 1}
                        </div>
                        <div className="mt-1.5 text-[16px] font-semibold leading-[1.55] text-ink group-hover:text-brand">
                          {q.question}
                        </div>
                        <p className="mt-2 text-[14px] leading-[1.65] text-muted">
                          {q.whyItMatters}
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand">
                        <span>{q.targetLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-6 rounded-[8px] border border-rule border-l-2 border-l-brand bg-surface p-4 sm:p-5">
                <h3 className="font-editorial text-[18px] font-semibold leading-[1.45] text-ink sm:text-[20px]">
                  这 {chapter.sections.length} 把钥匙已备齐：回今日研报拆案
                </h3>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button
                    type="button"
                    onClick={() => returnToBriefing(hasDebate ? "debate" : hasTransmission ? "transmission" : "hero")}
                    className="min-h-[42px] rounded-[6px] bg-brand px-4 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
                  >
                    {hasDebate ? "回研报看双模型交锋 →" : hasTransmission ? "回研报看宏观传导 →" : "通读同期研报 →"}
                  </button>
                  {hasDebate && hasTransmission && (
                    <button
                      type="button"
                      onClick={() => returnToBriefing("transmission")}
                      className="min-h-[42px] text-[14px] font-medium text-brand hover:underline underline-offset-4"
                    >
                      回看宏观传导 →
                    </button>
                  )}
                </div>
              </div>
            </section>
          </article>
        )}

        {/* ==================== MODE 1 FALLBACK: LEGACY EDITION CARDS ==================== */}
        {viewMode === "chapter" && activeBriefing && !chapter && (
          <div className="space-y-8">
            <header className="border-b border-rule pb-6">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="rounded-[4px] bg-inset px-2 py-0.5 font-medium text-muted">
                  往期词条卡版
                </span>
                <span>·</span>
                <span className="font-numeric">
                  {activeBriefing.editionDate} 期配套
                </span>
              </div>
              <h1 className="font-editorial mt-3 text-[28px] font-bold leading-[1.25] text-ink sm:text-[36px]">
                研报前导课 · {activeBriefing.editionDate}
              </h1>
              <p className="reading-measure mt-3 text-[15px] leading-[1.7] text-muted">
                该期为早期词条说明版（自 2026-11-28 起新期已升级为连续教材章节体）。对应研报：{activeBriefing.headline}
              </p>
            </header>

            {legacyEditionLessons.length === 0 ? (
              <div className="rounded-[10px] bg-inset p-10 text-center">
                <BookOpen className="mx-auto h-7 w-7 text-muted" />
                <p className="font-editorial mt-3 text-[20px] font-semibold text-ink">
                  本期暂未配置前导课内容
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {legacyEditionLessons.map((lesson, idx) => {
                  const mastered = masteredLessonIds.includes(lesson.id);
                  const open =
                    lesson.id in legacyOpenIds
                      ? legacyOpenIds[lesson.id]
                      : idx === 0;
                  return (
                    <article
                      key={`${lesson.briefingId}-${lesson.id}`}
                      className="rounded-[10px] border border-rule bg-surface p-6 sm:p-7"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
                          <span className="font-numeric font-medium text-muted">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`rounded-[4px] px-2 py-0.5 text-[12px] font-medium ${LEVEL_BADGE[lesson.level]}`}
                          >
                            {lesson.level}
                          </span>
                          {lesson.englishTerm && (
                            <span className="font-numeric text-muted">
                              {lesson.englishTerm}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleMastered(lesson.id)}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition ${
                            mastered
                              ? "border-brand bg-brand-wash text-brand"
                              : "border-control text-muted hover:bg-inset hover:text-ink"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{mastered ? "已掌握" : "标记已掌握"}</span>
                        </button>
                      </div>

                      <div className="reading-measure mt-4">
                        <h2 className="font-editorial text-[22px] font-semibold text-ink">
                          {lesson.term}
                        </h2>
                        <p className="mt-3 border-l-2 border-brand pl-3.5 text-[15px] leading-[1.7] text-brand">
                          <span className="font-semibold">本期关联：</span>
                          {lesson.whyInTodayBriefing}
                        </p>
                        <p className="mt-3.5 text-[16px] leading-[1.8] text-ink">
                          {lesson.plainDefinition}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setLegacyOpenIds((prev) => ({
                              ...prev,
                              [lesson.id]: !open,
                            }))
                          }
                          className="mt-3 inline-flex items-center gap-1 text-[14px] font-medium text-brand hover:underline underline-offset-4"
                        >
                          <span>{open ? "收起类比与步骤" : "展开类比与步骤"}</span>
                          {open ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>

                        {open && (
                          <div className="mt-4 space-y-4 border-t border-rule pt-4 text-[15px] leading-[1.75]">
                            <div className="rounded-[8px] bg-inset p-4 text-ink">
                              <div className="text-[12px] font-semibold text-brand">
                                生活类比
                              </div>
                              <p className="mt-1">{lesson.lifeAnalogy}</p>
                            </div>
                            {lesson.threeSteps.length > 0 && (
                              <ol className="space-y-2 text-ink">
                                {lesson.threeSteps.map((s, si) => (
                                  <li key={si} className="flex gap-2.5">
                                    <span className="font-numeric text-brand font-semibold">
                                      {si + 1}.
                                    </span>
                                    <span>{s}</span>
                                  </li>
                                ))}
                              </ol>
                            )}
                            {lesson.beginnerTrap && (
                              <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-caution">
                                <span className="font-semibold">常见误区：</span>
                                {lesson.beginnerTrap}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== MODE 2: STANDING TEXTBOOK CATALOG ==================== */}
        {viewMode === "catalog" && (
          <div className="space-y-8">
            <header className="border-b border-rule pb-6">
              <div className="flex items-center gap-2 text-[13px] font-medium text-brand">
                <Library className="h-4 w-4" />
                <span>个人宏观经济学讲义目录</span>
              </div>
              <h1 className="font-editorial mt-2 text-[28px] font-bold text-ink sm:text-[36px]">
                按经济学主线沉淀的常设章节
              </h1>
              <p className="reading-measure mt-3 text-[16px] leading-[1.75] text-muted">
                同一核心机制在后续研报中重复出现时，会复用已审校的理论章主干并挂载新案例，逐步形成你自己的宏观投资教材。
              </p>
            </header>

            {catalogByTopic.length === 0 ? (
              <div className="rounded-[10px] bg-inset p-10 text-center">
                <BookMarked className="mx-auto h-7 w-7 text-muted" />
                <p className="font-editorial mt-3 text-[20px] font-semibold text-ink">
                  教材章目录正在积累中
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                {catalogByTopic.map((group) => (
                  <section key={group.id} className="space-y-4">
                    <div className="border-b border-rule pb-2">
                      <h2 className="font-editorial text-[21px] font-bold text-ink">
                        {group.label}
                      </h2>
                      <p className="mt-0.5 text-[14px] text-muted">
                        {group.desc}
                      </p>
                    </div>
                    <div className="space-y-4">
                      {group.entries.map((entry) => (
                        <div
                          key={entry.chapterKey}
                          className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                                <span className="font-numeric font-semibold text-brand">
                                  {entry.chapter.chapterNumber || "Chapter"}
                                </span>
                                <span>·</span>
                                <span>
                                  挂载 {entry.attachedEditions.length} 期真实案例
                                </span>
                                <span>·</span>
                                <span>
                                  {entry.chapter.sections.length} 小节 /{" "}
                                  {entry.chapter.terms.length} 术语
                                </span>
                              </div>
                              <h3 className="font-editorial mt-1.5 text-[21px] font-semibold text-ink">
                                {entry.chapter.title}
                              </h3>
                              {entry.chapter.subtitle && (
                                <p className="mt-1.5 text-[14px] leading-[1.65] text-muted">
                                  {entry.chapter.subtitle}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectEdition(entry.latestBriefingId);
                                setViewMode("chapter");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                            >
                              <span>阅读本章</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Section outline */}
                          <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
                            {entry.chapter.sections.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  onJumpToTarget({
                                    tab: "primer",
                                    briefingId: entry.latestBriefingId,
                                    anchorId: s.id,
                                  });
                                  setViewMode("chapter");
                                }}
                                className="rounded-[5px] bg-inset px-2.5 py-1 text-ink transition hover:bg-brand-wash hover:text-brand"
                              >
                                <span className="font-numeric mr-1 text-brand">
                                  {s.numberLabel}
                                </span>
                                {s.title}
                              </button>
                            ))}
                          </div>

                          {/* Attached daily cases */}
                          <div className="mt-4 border-t border-rule pt-3 text-[13px]">
                            <div className="text-[12px] font-medium text-muted">
                              关联真实案例期数：
                            </div>
                            <div className="mt-1.5 space-y-1">
                              {entry.attachedEditions.map((ed) => (
                                <div
                                  key={ed.briefingId}
                                  className="flex flex-wrap items-center justify-between gap-2"
                                >
                                  <span className="text-ink">
                                    <span className="font-numeric mr-2 text-brand">
                                      {ed.editionDate}
                                    </span>
                                    {ed.headline}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onJumpToTarget({
                                        tab: "briefing",
                                        briefingId: ed.briefingId,
                                      })
                                    }
                                    className="text-[12px] font-medium text-brand hover:underline underline-offset-4"
                                  >
                                    看研报 →
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== MODE 3: GLOSSARY INDEX ==================== */}
        {viewMode === "glossary" && (
          <div className="space-y-7">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
              <div>
                <div className="text-[13px] font-medium text-brand">
                  跨期术语索引与掌握账本
                </div>
                <h1 className="font-editorial mt-1.5 text-[28px] font-bold text-ink sm:text-[34px]">
                  核心经济学与金融学术语
                </h1>
              </div>

              <div className="flex items-center gap-1.5 text-[13px]">
                {(
                  [
                    ["all", `全部 (${glossaryEntries.length})`],
                    [
                      "unmastered",
                      `待复习 (${glossaryEntries.length - totalMasteredCount})`,
                    ],
                    ["mastered", `已掌握 (${totalMasteredCount})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilterStatus(id)}
                    className={`min-h-[34px] rounded-[6px] px-3 font-medium transition ${
                      filterStatus === id
                        ? "bg-brand-wash text-brand"
                        : "text-muted hover:bg-inset hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </header>

            {filteredGlossary.length === 0 ? (
              <div className="rounded-[10px] bg-inset p-10 text-center text-[15px] text-muted">
                当前筛选条件下暂无术语记录。
              </div>
            ) : (
              <div className="divide-y divide-rule rounded-[10px] border border-rule bg-surface">
                {filteredGlossary.map((g) => {
                  const mastered = isGlossaryEntryMastered(g);
                  return (
                    <div key={g.id} className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="font-editorial text-[19px] font-semibold text-ink">
                              {g.term}
                            </h3>
                            {g.englishTerm && (
                              <span className="font-numeric text-[13px] text-muted">
                                {g.englishTerm}
                              </span>
                            )}
                          </div>
                          <p className="reading-measure mt-2 text-[15px] leading-[1.75] text-ink">
                            {g.shortDefinition}
                          </p>
                          {g.intuitionNote && (
                            <p className="reading-measure mt-1.5 text-[14px] leading-[1.65] text-muted">
                              {g.intuitionNote}
                            </p>
                          )}
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[12px] text-muted">
                            <span>出处：{g.sourceLabel}</span>
                            <button
                              type="button"
                              onClick={() => {
                                onJumpToTarget({
                                  tab: "primer",
                                  briefingId: g.briefingId,
                                  anchorId: g.anchorId,
                                });
                                setViewMode("chapter");
                              }}
                              className="font-medium text-brand hover:underline underline-offset-4"
                            >
                              回到所在章节 →
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-pressed={mastered}
                          onClick={() => {
                            if (g.isLegacy) onToggleMastered(g.id);
                            else setChapterTermsMastered([g], !mastered);
                          }}
                          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition ${
                            mastered
                              ? "border-brand bg-brand-wash text-brand"
                              : "border-control text-muted hover:bg-inset hover:text-ink"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{mastered ? "已掌握" : "标记掌握"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Sticky Textbook Margin Rail (>=1280px): Chapter TOC + Margin Glossary Note */}
      <aside className="hidden min-w-0 xl:block">
        {viewMode === "chapter" && chapter && (
          <div className="sticky top-28 space-y-8 wrap-anywhere">
            {/* Chapter Outline TOC */}
            <div>
              <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
                本章目录
              </div>
              <nav
                aria-label="本章目录"
                className="mt-3 space-y-1 border-l border-rule"
              >
                {chapterToc.map((item) => {
                  const active = activeSectionId === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      aria-current={active ? "location" : undefined}
                      className={`-ml-[1px] block border-l-2 py-1.5 pl-3 text-[13px] leading-[1.45] transition ${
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

            {/* Tufte-style Margin Term Note */}
            {chapter.terms.length > 0 && (
              <div className="border-t border-rule pt-6">
                <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
                  页边术语注
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {chapter.terms.map((t) => {
                    const selected = activeTerm?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openTerm(t)}
                        className={`min-w-0 max-w-full rounded-[4px] px-2 py-0.5 text-[12px] transition ${
                          selected
                            ? "bg-brand text-on-brand font-medium"
                            : "bg-inset text-muted hover:text-ink"
                        }`}
                      >
                        {t.term}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </aside>
      {viewMode === "chapter" && activeTerm && (
        <TermPopover
          term={activeTerm}
          cardRef={cardRef}
          mastered={isTermMastered(activeTerm)}
          onToggleMastered={toggleActiveTermMastered}
          onClose={closeTerm}
        />
      )}
    </div>
  );
}
