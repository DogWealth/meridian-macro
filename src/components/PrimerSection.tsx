"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import type {
  DailyBriefing,
  EconomicsLesson,
  LessonDifficulty,
  NavTab,
} from "@/lib/types";

interface PrimerSectionProps {
  briefings: DailyBriefing[];
  masteredLessonIds: string[];
  onToggleMastered: (lessonId: string) => void;
  onGoToBriefing: (briefingId?: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const LEVEL_BADGE: Record<LessonDifficulty, string> = {
  零基础: "bg-brand-wash text-brand",
  入门: "bg-gemini-wash text-gemini",
  进阶衔接: "bg-caution-wash text-caution",
};

interface AggregatedLesson extends EconomicsLesson {
  editionDate: string;
  briefingId: string;
  briefingHeadline: string;
}

export function PrimerSection({
  briefings,
  masteredLessonIds,
  onToggleMastered,
  onGoToBriefing,
}: PrimerSectionProps) {
  const [selectedBriefingId, setSelectedBriefingId] = useState<string | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"edition" | "library">("edition");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "unmastered" | "mastered"
  >("all");
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const activeBriefing = useMemo(() => {
    if (briefings.length === 0) return null;
    if (selectedBriefingId) {
      const found = briefings.find((b) => b.id === selectedBriefingId);
      if (found) return found;
    }
    return (
      briefings.find((b) => (b.economicsPrimer?.length ?? 0) > 0) ??
      briefings[0]
    );
  }, [briefings, selectedBriefingId]);

  const editionLessons: AggregatedLesson[] = useMemo(() => {
    if (!activeBriefing?.economicsPrimer) return [];
    return activeBriefing.economicsPrimer.map((lesson) => ({
      ...lesson,
      editionDate: activeBriefing.editionDate,
      briefingId: activeBriefing.id,
      briefingHeadline: activeBriefing.headline,
    }));
  }, [activeBriefing]);

  const allLibraryLessons: AggregatedLesson[] = useMemo(() => {
    const seen = new Set<string>();
    const list: AggregatedLesson[] = [];
    for (const b of briefings) {
      for (const lesson of b.economicsPrimer ?? []) {
        if (seen.has(lesson.id)) continue;
        seen.add(lesson.id);
        list.push({
          ...lesson,
          editionDate: b.editionDate,
          briefingId: b.id,
          briefingHeadline: b.headline,
        });
      }
    }
    return list;
  }, [briefings]);

  const displayLessons = useMemo(() => {
    const base = viewMode === "edition" ? editionLessons : allLibraryLessons;
    return base.filter((item) => {
      const done = masteredLessonIds.includes(item.id);
      if (filterStatus === "mastered") return done;
      if (filterStatus === "unmastered") return !done;
      return true;
    });
  }, [
    viewMode,
    editionLessons,
    allLibraryLessons,
    filterStatus,
    masteredLessonIds,
  ]);

  const editionMasteredCount = editionLessons.filter((l) =>
    masteredLessonIds.includes(l.id)
  ).length;
  const totalMasteredCount = allLibraryLessons.filter((l) =>
    masteredLessonIds.includes(l.id)
  ).length;

  const isExpanded = (id: string, idx: number) => {
    if (id in openIds) return openIds[id];
    return idx === 0;
  };

  const toggleExpanded = (id: string, idx: number) => {
    setOpenIds((prev) => ({
      ...prev,
      [id]: !(id in prev ? prev[id] : idx === 0),
    }));
  };

  return (
    <div className="space-y-10">
      {/* Editorial Masthead for Economics Primer */}
      <header className="border-b border-rule pb-7">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-brand">零基础经济学教室</span>
            <span>·</span>
            <span>建议先读 5 分钟，再看今日双 AI 研报</span>
          </div>

          {briefings.length > 1 && viewMode === "edition" && activeBriefing && (
            <select
              value={activeBriefing.id}
              onChange={(e) => {
                setSelectedBriefingId(e.target.value);
                setOpenIds({});
              }}
              aria-label="选择对应期数前导课"
              className="min-h-[38px] rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
            >
              {briefings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.editionDate} 期配套
                </option>
              ))}
            </select>
          )}
        </div>

        <h1 className="font-editorial mt-3 text-[30px] font-bold leading-[1.2] text-ink sm:text-[40px]">
          研报前导课
        </h1>

        <p className="reading-measure mt-4 text-[17px] leading-[1.75] text-muted">
          把今日研报中出现的所有经济学与金融学基础概念，用大白话、生活类比和三步逻辑讲透。不需要经济学背景，学完再切去读双 AI 深度拆解会非常顺滑。
        </p>

        {/* Progress & Mode Strip */}
        <div className="mt-7 flex flex-col gap-4 border-t-2 border-brand pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-5">
            <div>
              <div className="text-[12px] text-muted">
                {viewMode === "edition" ? "本期掌握进度" : "累计知识库掌握"}
              </div>
              <div className="font-numeric mt-0.5 text-[24px] font-medium text-ink">
                {viewMode === "edition"
                  ? `${editionMasteredCount} / ${editionLessons.length}`
                  : `${totalMasteredCount} / ${allLibraryLessons.length}`}
                <span className="ml-1.5 font-sans text-[13px] font-normal text-muted">
                  个概念
                </span>
              </div>
            </div>

            {activeBriefing && viewMode === "edition" && (
              <div className="hidden border-l border-rule pl-5 sm:block">
                <div className="text-[12px] text-muted">对应今日研报主事件</div>
                <div className="mt-0.5 max-w-sm truncate text-[14px] font-medium text-ink">
                  {activeBriefing.headline}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onGoToBriefing(activeBriefing?.id)}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
          >
            <span>读完去看今日研报</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mode & Mastery Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-3">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setViewMode("edition")}
            className={`relative min-h-[40px] pb-2 text-[14px] font-medium transition ${
              viewMode === "edition"
                ? "text-brand"
                : "text-muted hover:text-ink"
            }`}
          >
            本期配套（{editionLessons.length}）
            {viewMode === "edition" && (
              <span className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-brand" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("library")}
            className={`relative min-h-[40px] pb-2 text-[14px] font-medium transition ${
              viewMode === "library"
                ? "text-brand"
                : "text-muted hover:text-ink"
            }`}
          >
            全部知识库（{allLibraryLessons.length}）
            {viewMode === "library" && (
              <span className="absolute right-0 bottom-[-13px] left-0 h-[2px] bg-brand" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 text-[13px]">
          {(
            [
              ["all", "全部"],
              ["unmastered", "待学习"],
              ["mastered", "已掌握"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterStatus(id)}
              className={`min-h-[36px] rounded-[6px] px-3 font-medium transition ${
                filterStatus === id
                  ? "bg-brand-wash text-brand"
                  : "text-muted hover:bg-inset hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Lessons List */}
      {displayLessons.length === 0 ? (
        <div className="rounded-[10px] bg-inset p-10 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-muted" />
          <p className="font-editorial mt-3 text-[20px] font-semibold text-ink">
            {filterStatus === "unmastered"
              ? "太棒了，这一组经济学概念你已经全部掌握！"
              : "当前期数暂未配置前导课卡片"}
          </p>
          <p className="mt-2 text-[15px] text-muted">
            {filterStatus === "unmastered"
              ? "现在可以直接去读今日双 AI 研报检验理解。"
              : "可以切换其他期数，或等待每日 09:00 自动出刊生成新课。"}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {displayLessons.map((lesson, idx) => {
            const mastered = masteredLessonIds.includes(lesson.id);
            const open = isExpanded(lesson.id, idx);

            return (
              <article
                key={`${lesson.briefingId}-${lesson.id}`}
                className="rounded-[10px] border border-rule bg-surface p-6 transition sm:p-8"
              >
                {/* Top Meta Row */}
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
                    {viewMode === "library" && (
                      <span className="text-muted">
                        · {lesson.editionDate} 期
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-pressed={mastered}
                    onClick={() => onToggleMastered(lesson.id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition ${
                      mastered
                        ? "border-brand bg-brand-wash text-brand"
                        : "border-control text-muted hover:bg-inset hover:text-ink"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{mastered ? "已掌握" : "标记已掌握"}</span>
                  </button>
                </div>

                {/* Term Heading & Anchor */}
                <div className="reading-measure mt-4">
                  <h2 className="font-editorial text-[24px] font-semibold leading-[1.35] text-ink sm:text-[28px]">
                    {lesson.term}
                  </h2>

                  <p className="mt-3 border-l-2 border-brand pl-4 text-[15px] leading-[1.7] text-brand">
                    <span className="font-semibold">今日研报为什么提它：</span>
                    {lesson.whyInTodayBriefing}
                  </p>

                  <p className="mt-4 text-[17px] leading-[1.8] text-ink">
                    {lesson.plainDefinition}
                  </p>

                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => toggleExpanded(lesson.id, idx)}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 text-[14px] font-medium text-brand hover:underline underline-offset-4"
                  >
                    <span>
                      {open
                        ? "收起生活类比与三步拆解"
                        : "展开生活类比、三步逻辑与小白避坑"}
                    </span>
                    {open ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {open && (
                    <div className="mt-5 space-y-6 border-t border-rule pt-6">
                      {/* Life Analogy */}
                      <div className="rounded-[10px] bg-inset p-5">
                        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>生活化类比（一秒听懂）</span>
                        </div>
                        <p className="mt-2 text-[16px] leading-[1.8] text-ink">
                          {lesson.lifeAnalogy}
                        </p>
                      </div>

                      {/* 3-Step Plain Mechanism */}
                      {lesson.threeSteps.length > 0 && (
                        <div>
                          <div className="text-[13px] font-semibold text-muted">
                            三步看懂它如何影响世界与市场
                          </div>
                          <ol className="mt-3 space-y-3">
                            {lesson.threeSteps.map((step, sIdx) => (
                              <li
                                key={sIdx}
                                className="flex items-start gap-3 text-[16px] leading-[1.75] text-ink"
                              >
                                <span className="font-numeric mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-wash text-[12px] font-semibold text-brand">
                                  {sIdx + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}

                      {/* Beginner Trap */}
                      {lesson.beginnerTrap && (
                        <div className="rounded-[6px] bg-caution-wash px-4 py-3.5 text-[15px] leading-[1.75] text-caution">
                          <span className="font-semibold">小白最容易想反的坑：</span>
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

      {/* Bottom CTA to Jump Straight to Today's Briefing */}
      {activeBriefing && editionLessons.length > 0 && (
        <section className="flex flex-col items-start justify-between gap-4 rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:flex-row sm:items-center sm:p-7">
          <div>
            <div className="text-[13px] font-medium text-brand">
              前导热身完成
            </div>
            <div className="font-editorial mt-1 text-[20px] font-semibold text-ink">
              带着这 {editionLessons.length} 个基础概念，去读《
              {activeBriefing.editionDate}》双 AI 研报
            </div>
          </div>
          <button
            type="button"
            onClick={() => onGoToBriefing(activeBriefing.id)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
          >
            <span>进入今日研报</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      )}
    </div>
  );
}
