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
import type { DailyBriefing } from "@/lib/types";
import type {
  CurriculumDataset,
  CurriculumModuleId,
  StandingCurriculumChapter,
} from "@/lib/curriculum-store";
import { SPACED_REVIEWS_STORAGE_KEY } from "@/lib/portfolio-context";
import { PrimerSection, type CrossNavigationTarget } from "./PrimerSection";

export interface SpacedReviewRecord {
  chapterKey: string;
  chapterTitle: string;
  firstCompletedAt: string;
  dueAt: string;
  delayedCompletedAt?: string;
  delayedDraft?: string;
}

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

const TRANSFER_DRAFTS_KEY = "dailydesk:transfer-drafts:v1";

export function CurriculumSection({
  briefings,
  selectedBriefingId,
  onSelectBriefingId,
  highlightAnchorId,
  masteredLessonIds,
  onToggleMastered,
  onJumpToTarget,
}: CurriculumSectionProps) {
  const isChapterDeepLink = Boolean(highlightAnchorId?.startsWith("chapter:"));
  const [subView, setSubView] = useState<"spine" | "primer">(
    highlightAnchorId && !isChapterDeepLink ? "primer" : "spine"
  );
  const [dataset, setDataset] = useState<CurriculumDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedModuleId, setSelectedModuleId] = useState<
    CurriculumModuleId | "all"
  >("all");
  const [selectedChapterKey, setSelectedChapterKey] = useState<string>(() =>
    highlightAnchorId?.startsWith("chapter:")
      ? highlightAnchorId.slice("chapter:".length)
      : "inflation-slowdown-real-rates"
  );
  const [userPickedChapter, setUserPickedChapter] = useState(isChapterDeepLink);

  // Interactive transfer question state keyed by chapterKey (persisted to localStorage!)
  const [transferDrafts, setTransferDrafts] = useState<Record<string, string>>(
    {}
  );
  const [draftsHydrated, setDraftsHydrated] = useState(false);
  const [transferHintsOpen, setTransferHintsOpen] = useState<
    Record<string, boolean>
  >({});
  const [transferRevealed, setTransferRevealed] = useState<
    Record<string, boolean>
  >({});

  // Spaced Transfer Review (隔周换素材复答) persisted under SPACED_REVIEWS_STORAGE_KEY
  const [spacedReviews, setSpacedReviews] = useState<
    Record<string, SpacedReviewRecord>
  >({});
  const [reviewsHydrated, setReviewsHydrated] = useState(false);
  const [delayedOpenMap, setDelayedOpenMap] = useState<Record<string, boolean>>(
    {}
  );
  const [delayedHintMap, setDelayedHintMap] = useState<Record<string, boolean>>(
    {}
  );
  const [delayedRevealedMap, setDelayedRevealedMap] = useState<
    Record<string, boolean>
  >({});

  // Hydrate transfer question drafts & spaced reviews from localStorage on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TRANSFER_DRAFTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setTransferDrafts(parsed as Record<string, string>);
        }
      }
      const rawReviews = window.localStorage.getItem(SPACED_REVIEWS_STORAGE_KEY);
      if (rawReviews) {
        const parsedReviews = JSON.parse(rawReviews);
        if (parsedReviews && typeof parsedReviews === "object") {
          setSpacedReviews(parsedReviews as Record<string, SpacedReviewRecord>);
        }
      }
    } catch {
      // ignore localStorage read errors
    } finally {
      setDraftsHydrated(true);
      setReviewsHydrated(true);
    }
  }, []);

  // Persist spaced reviews to localStorage
  useEffect(() => {
    if (!reviewsHydrated) return;
    try {
      window.localStorage.setItem(
        SPACED_REVIEWS_STORAGE_KEY,
        JSON.stringify(spacedReviews)
      );
    } catch {
      // ignore localStorage write errors
    }
  }, [spacedReviews, reviewsHydrated]);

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
    []
  );

  const updateDelayedDraft = useCallback(
    (ch: StandingCurriculumChapter, text: string) => {
      const now = new Date();
      setSpacedReviews((prev) => {
        const existing = prev[ch.chapterKey];
        return {
          ...prev,
          [ch.chapterKey]: {
            chapterKey: ch.chapterKey,
            chapterTitle: ch.title,
            firstCompletedAt: existing?.firstCompletedAt ?? now.toISOString(),
            dueAt:
              existing?.dueAt ??
              new Date(now.getTime() + SEVEN_DAYS_MS).toISOString(),
            delayedCompletedAt: existing?.delayedCompletedAt,
            delayedDraft: text,
          },
        };
      });
    },
    []
  );

  const markDelayedReviewComplete = useCallback(
    (ch: StandingCurriculumChapter) => {
      const nowIso = new Date().toISOString();
      setSpacedReviews((prev) => {
        const existing = prev[ch.chapterKey];
        return {
          ...prev,
          [ch.chapterKey]: {
            chapterKey: ch.chapterKey,
            chapterTitle: ch.title,
            firstCompletedAt: existing?.firstCompletedAt ?? nowIso,
            dueAt: existing?.dueAt ?? nowIso,
            delayedDraft: existing?.delayedDraft ?? "",
            delayedCompletedAt: nowIso,
          },
        };
      });
    },
    []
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
    setUserPickedChapter(true);
    setDelayedOpenMap((prev) => ({ ...prev, [chapterKey]: true }));
    window.setTimeout(() => {
      const el = document.getElementById("delayed-transfer-card");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  // Persist transfer question drafts to localStorage
  useEffect(() => {
    if (!draftsHydrated) return;
    try {
      window.localStorage.setItem(
        TRANSFER_DRAFTS_KEY,
        JSON.stringify(transferDrafts)
      );
    } catch {
      // ignore localStorage write errors
    }
  }, [transferDrafts, draftsHydrated]);

  // Handle deep-link anchors: "chapter:<key>" stays in spine & selects that chapter; other anchors jump to primer
  useEffect(() => {
    if (!highlightAnchorId) return;
    if (highlightAnchorId.startsWith("chapter:")) {
      const targetKey = highlightAnchorId.slice("chapter:".length).trim();
      if (targetKey) {
        setSubView("spine");
        setSelectedModuleId("all");
        setSelectedChapterKey(targetKey);
        setUserPickedChapter(true);
      }
      return;
    }
    setSubView("primer");
  }, [highlightAnchorId]);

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
      if (data.chapters.length > 0) {
        setSelectedChapterKey((prev) =>
          data.chapters.some((c) => c.chapterKey === prev)
            ? prev
            : data.chapters[0].chapterKey
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "暂时无法加载常设经济学课程树"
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

  // Default-select the companion chapter of today's/current briefing until user clicks another
  useEffect(() => {
    if (userPickedChapter || !dataset || !referenceChapterKey) return;
    if (dataset.chapters.some((c) => c.chapterKey === referenceChapterKey)) {
      setSelectedChapterKey(referenceChapterKey);
    }
  }, [dataset, referenceChapterKey, userPickedChapter]);

  const activeChapter = useMemo(() => {
    if (!dataset || dataset.chapters.length === 0) return null;
    return (
      dataset.chapters.find((c) => c.chapterKey === selectedChapterKey) ??
      visibleChapters[0] ??
      dataset.chapters[0]
    );
  }, [dataset, selectedChapterKey, visibleChapters]);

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
    <div className="space-y-8">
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
            <span>经济学体系课程树</span>
            {dataset && (
              <span className="font-numeric text-[12px] opacity-85">
                ({dataset.stats.publishedChapters} 章)
              </span>
            )}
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
            <span>本期配套前导章与术语表</span>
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
              <span>同步常设章</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onJumpToTarget({ tab: "track-record" })}
            className="inline-flex min-h-[36px] items-center gap-1 font-medium text-muted transition hover:text-brand hover:underline underline-offset-4"
          >
            <span>去观点回访验真</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* ==================== SUBVIEW 2: COMPANION DAILY PRIMER ==================== */}
      {subView === "primer" && (
        <PrimerSection
          briefings={briefings}
          selectedBriefingId={selectedBriefingId}
          onSelectBriefingId={onSelectBriefingId}
          highlightAnchorId={highlightAnchorId}
          masteredLessonIds={masteredLessonIds}
          onToggleMastered={onToggleMastered}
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
                独立常设课程库 · 永不随 120 期研报滚出丢失
              </span>
              {dataset && (
                <>
                  <span>·</span>
                  <span className="font-numeric">
                    {dataset.stats.totalModules} 大主干模块 /{" "}
                    {dataset.stats.publishedChapters} 篇已上线常设章 /{" "}
                    {dataset.stats.syncedBriefingCases} 关联实战案例
                  </span>
                </>
              )}
            </div>
            <h1 className="font-editorial mt-3 text-[28px] font-bold leading-[1.22] text-ink sm:text-[38px]">
              宏观与金融经济学体系课
            </h1>
            <p className="reading-measure mt-3 text-[16px] leading-[1.78] text-muted">
              按「先修因果链」组织的个人长期教材：先打通底层机制，再用<strong>换素材迁移题</strong>与<strong>隔周复答</strong>检验是否真懂、用<strong>最强反例边界</strong>防死背口诀、用<strong>经典金融史对照</strong>锚定真实周期。
            </p>

            {/* Spaced Transfer Review Queue Bar */}
            <div className="mt-5 rounded-[10px] border border-rule bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
                  <CalendarClock className="h-4 w-4 text-brand" />
                  <span className="font-semibold text-ink">
                    隔周换素材迁移复答队列
                  </span>
                  <span className="font-numeric rounded-[4px] bg-caution-wash px-2 py-0.5 text-[12px] font-medium text-caution">
                    已到期 {spacedQueueSummary.dueNow.length}
                  </span>
                  <span className="font-numeric rounded-[4px] bg-brand-wash px-2 py-0.5 text-[12px] font-medium text-brand">
                    待复答 {spacedQueueSummary.pendingCount}
                  </span>
                  <span className="font-numeric rounded-[4px] bg-inset px-2 py-0.5 text-[12px] text-muted">
                    已通过 {spacedQueueSummary.completed.length}
                  </span>
                </div>

                {activeChapter?.delayedTransferQuestion && (
                  <button
                    type="button"
                    onClick={() => jumpToDelayedReview(activeChapter.chapterKey)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[6px] bg-brand px-3 text-[12px] font-medium text-on-brand transition hover:bg-brand-hover"
                  >
                    <span>立即进入本章隔周复答检验</span>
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
                  完成任意常设章的首次「换素材迁移题」并揭晓解析后，系统将自动安排 7 天后的不同国家/年代隔周复答（也可随时点击右侧按钮提前演练）。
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
                    <span>六大模块先修主干（点击筛选模块）</span>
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
                            setUserPickedChapter(true);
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
                    已上线常设章节（{visibleChapters.length}）
                  </div>
                  {visibleChapters.length === 0 ? (
                    <div className="rounded-[8px] bg-inset p-4 text-[14px] text-muted">
                      该模块已纳入 6 阶课程主干，正随后续研报案例逐步精编上线。你可以先阅读相邻模块已上线章节。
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
                            onClick={() => {
                              setUserPickedChapter(true);
                              setSelectedChapterKey(ch.chapterKey);
                            }}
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
                                  常设基础骨架 · 后续 09:00 研报命中同主题将自动挂载真实案例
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
                              <span>切换本期逐段锚点导读</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        activeChapter.source === "builtin" && (
                          <div className="mt-4 rounded-[8px] border border-rule bg-inset/70 px-4 py-2.5 text-[13px] text-muted">
                            常设基础骨架 · 后续 09:00 研报命中同主题（
                            <code className="font-numeric text-ink">
                              {activeChapter.chapterKey}
                            </code>
                            ）将自动挂载真实案例
                          </div>
                        )
                      )}

                      {/* Opening Puzzle + Core Thesis */}
                      <div className="mt-5 space-y-4 rounded-[10px] border-t-2 border-brand bg-inset p-5">
                        <div>
                          <div className="text-[12px] font-semibold tracking-wide text-brand uppercase">
                            核心谜题
                          </div>
                          <p className="reading-measure mt-1.5 text-[16px] leading-[1.8] text-ink">
                            {activeChapter.corePuzzle}
                          </p>
                        </div>
                        <div className="border-t border-rule pt-3.5">
                          <div className="text-[12px] font-semibold text-muted">
                            一句话底层本质
                          </div>
                          <p className="reading-measure mt-1 text-[15px] font-medium leading-[1.75] text-ink">
                            {activeChapter.coreThesis}
                          </p>
                        </div>
                      </div>

                      {/* Live FRED Verification Callout if linked */}
                      {activeChapter.relatedTrackRecordId && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-brand/30 bg-brand-wash/40 px-4 py-3 text-[14px]">
                          <div className="flex items-center gap-2 text-ink">
                            <Compass className="h-4 w-4 shrink-0 text-brand" />
                            <span>
                              本章配套了一条<strong>可一键直连 FRED 官方数据核验</strong>的实战条目
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToTarget({ tab: "track-record" })
                            }
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline underline-offset-4"
                          >
                            <span>去「回访」立刻实测</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </header>

                    {/* Continuous Textbook Sections */}
                    <div className="space-y-9">
                      {activeChapter.sections.map((sec) => (
                        <section key={sec.id} className="reading-measure space-y-4">
                          <div>
                            <div className="flex items-baseline gap-2.5">
                              <span className="font-numeric text-[14px] font-semibold text-brand">
                                {sec.numberLabel}
                              </span>
                              <h3 className="font-editorial text-[21px] font-bold leading-[1.35] text-ink">
                                {sec.title}
                              </h3>
                            </div>
                            {sec.summaryLine && (
                              <p className="mt-1 text-[14px] text-muted">
                                {sec.summaryLine}
                              </p>
                            )}
                          </div>

                          <div className="space-y-3.5 text-[16px] leading-[1.85] text-ink">
                            {sec.paragraphs.map((p, idx) => (
                              <p key={idx}>{p}</p>
                            ))}
                          </div>

                          {sec.formulaBlock && (
                            <div className="rounded-[8px] border border-rule bg-paper p-5">
                              <div className="text-[12px] font-semibold text-brand uppercase">
                                核心恒等式 · {sec.formulaBlock.title}
                              </div>
                              <div className="font-editorial mt-2.5 border-y border-rule py-3 text-center text-[18px] font-semibold text-ink">
                                {sec.formulaBlock.formula}
                              </div>
                              <dl className="mt-3 grid grid-cols-1 gap-2.5 text-[14px] sm:grid-cols-2">
                                {sec.formulaBlock.variableNotes.map((v, vi) => (
                                  <div
                                    key={vi}
                                    className="rounded-[6px] bg-inset px-3 py-2"
                                  >
                                    <dt className="font-semibold text-brand">
                                      {v.symbol}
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
                                  {sec.formulaBlock.boundaryNote}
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
                                <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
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
                              {sec.keyTakeaway}
                            </div>
                          )}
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
                          {activeChapter.counterexample.commonClaim}
                        </p>
                        <p className="mt-2 text-[14px] leading-[1.7] text-ink">
                          <span className="font-semibold text-caution">
                            失效机制：
                          </span>
                          {activeChapter.counterexample.whyItFails}
                        </p>
                        <p className="mt-2 border-t border-caution/20 pt-2 text-[13px] leading-[1.65] text-caution">
                          <span className="font-semibold">成立条件：</span>
                          {activeChapter.counterexample.boundaryCondition}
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
                          {activeChapter.historicalAnchor.whatHappened}
                        </p>
                        <p className="mt-2 text-[14px] leading-[1.7] text-muted">
                          <span className="font-semibold text-ink">
                            底层教训：
                          </span>
                          {activeChapter.historicalAnchor.mechanismLesson}
                        </p>
                        <p className="mt-2 border-t border-rule pt-2 text-[13px] font-medium leading-[1.65] text-brand">
                          {activeChapter.historicalAnchor.modernTakeaway}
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
                          placeholder="换了国家/场景，先用 2~3 句话写下你的推导，再对照解析..."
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
                            onClick={() => {
                              const nextVal =
                                !transferRevealed[activeChapter.chapterKey];
                              setTransferRevealed((prev) => ({
                                ...prev,
                                [activeChapter.chapterKey]: nextVal,
                              }));
                              if (nextVal) {
                                scheduleSpacedReview(activeChapter);
                              }
                            }}
                            className="inline-flex min-h-[38px] items-center rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                          >
                            {transferRevealed[activeChapter.chapterKey]
                              ? "收起迁移解析"
                              : "揭晓参考解析（自动排入 7 日复答）"}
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
                    {activeChapter.delayedTransferQuestion && (() => {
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
                          id="delayed-transfer-card"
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
                                    已通过隔周复答 ✓
                                  </span>
                                ) : isDueNow ? (
                                  <span className="rounded-[4px] bg-caution-wash px-2 py-0.5 font-semibold text-caution">
                                    已到期 · 建议立即复答
                                  </span>
                                ) : reviewRec ? (
                                  <span className="font-numeric rounded-[4px] bg-surface px-2 py-0.5 text-muted">
                                    7 日计划：约 {daysLeft} 天后到期（可提前检验）
                                  </span>
                                ) : (
                                  <span className="rounded-[4px] bg-surface px-2 py-0.5 text-muted">
                                    换国家/年代二次检验
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[13px] text-muted">
                                用全新国家与历史年代的陌生素材，检验你是否真正掌握了本章因果模型，而非记住原题答案。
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
                                  : "立即进入隔周复答检验"}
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
                                value={reviewRec?.delayedDraft ?? ""}
                                onChange={(e) =>
                                  updateDelayedDraft(
                                    activeChapter,
                                    e.target.value
                                  )
                                }
                                rows={3}
                                placeholder="不翻回上文，用本章核心恒等式与边界条件写下你的跨情境推导（自动持久化）..."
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
                                      markDelayedReviewComplete(activeChapter);
                                    }
                                  }}
                                  className="inline-flex min-h-[38px] items-center rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                                >
                                  {delayedRevealedMap[activeChapter.chapterKey]
                                    ? "收起复答解析"
                                    : "揭晓复答解析 & 标记通过"}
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
                            本章沉淀的历史研报实战案例与冻结证据快照（
                            {activeChapter.attachedCases.length} 期 · 滚出 120 期热存档仍可回看）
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
                                          : "尝试打开该期（已归档）"}
                                      </span>
                                      <ArrowRight className="h-3 w-3" />
                                    </button>
                                  </div>

                                  {c.evidenceSnapshot &&
                                    c.evidenceSnapshot.length > 0 && (
                                      <div className="mt-2.5 space-y-1.5 border-t border-rule pt-2.5 text-[12px] leading-[1.6] text-muted">
                                        <div className="font-semibold text-ink">
                                          冻结证据快照（防 120 期断链）：
                                        </div>
                                        {c.evidenceSnapshot.map((ev) => (
                                          <div
                                            key={ev.id}
                                            className="flex flex-wrap items-baseline justify-between gap-2"
                                          >
                                            <span className="min-w-0 flex-1 text-ink/90">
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
                                                className="inline-flex shrink-0 items-center gap-0.5 font-medium text-brand hover:underline underline-offset-4"
                                              >
                                                <span>
                                                  {ev.source || "官方原件"}
                                                </span>
                                                <ExternalLink className="h-2.5 w-2.5" />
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
                            后续每日研报涉及该机制时，将自动按{" "}
                            <code className="font-numeric text-ink">
                              {activeChapter.chapterKey}
                            </code>{" "}
                            挂载新案例到本章。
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
    </div>
  );
}
