"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Link2 } from "lucide-react";
import { INDUSTRY_ATLAS, type IndustryProfile } from "@/lib/industry-atlas-data";
import type { IndustryEvolutionDataset } from "@/lib/industry-atlas-store";
import { getInterlocksForIndustry, INDUSTRY_LABELS } from "@/lib/industry-interlocks";
import { lookupCompanyDirectory } from "@/lib/company-directory";
import type { BriefingEvidence, IndustryFeatureArticle, IndustryId } from "@/lib/types";
import { FormulaMath } from "./FormulaMath";
import { TermPopover, useMergedEditorialTerms, useTermPopover } from "./TermPopover";
import { RichEditorialText } from "./RichEditorialText";

export interface IndustryAtlasSectionProps {
  initialIndustryId?: string | null;
  initialArticleId?: string | null;
  termMastery: Record<string, boolean>;
  onToggleTermMastery: (term: string) => void;
  onOpenMacroChapter: (chapterKey: string) => void;
  onOpenEarningsLab: (ticker?: string, industryId?: IndustryId) => void;
  onOpenBriefing?: (briefingId: string) => void;
}

const MASTERY_KEY = "dailydesk:mastered-industries:v1";
const EMPTY_EVIDENCE = new Map<string, BriefingEvidence>();
const RATE_COLORS = {
  高: "bg-caution-wash text-caution",
  中: "bg-gemini-wash text-gemini",
  低: "bg-brand-wash text-brand",
};
const PROSE_CLASS = "text-[15px] leading-[1.85] text-ink";
const ARTICLE_PROSE_CLASS = "reading-measure text-[16px] leading-[1.85] text-ink";
const INDUSTRY_PILL_CLASS = "inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand";

function IndustryPillLabel({ industryId }: { industryId: IndustryId }) {
  const { code, name } = INDUSTRY_LABELS[industryId];
  return <><span className="font-numeric">{code}</span> {name}</>;
}

function FeatureArticleCard({ article, onOpen, archive = false }: {
  article: IndustryFeatureArticle;
  onOpen: (id: string) => void;
  archive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(article.id)}
      className="group flex h-full w-full flex-col gap-3 rounded-[8px] border border-rule bg-surface p-4 text-left transition hover:border-brand hover:bg-inset focus-visible:outline-2 focus-visible:outline-brand sm:p-5"
    >
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted">
        <span className={INDUSTRY_PILL_CLASS}><IndustryPillLabel industryId={article.industryId} /></span>
        <time dateTime={article.editionDate} className="font-numeric">{article.editionDate}</time>
        <span>约 {article.readingMinutes} 分钟</span>
      </span>
      <span className="font-editorial text-[19px] font-bold leading-snug text-ink group-hover:text-brand">{article.title}</span>
      <span className="line-clamp-2 text-[14px] leading-relaxed text-muted">{article.everydayHook}</span>
      <span className="mt-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand">
        {archive ? "行业特写 · 精读全文" : "开始精读"}
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </span>
    </button>
  );
}

function RateBadge({ rate, compact = false }: {
  rate: IndustryProfile["cycleDynamics"]["rateSensitivity"];
  compact?: boolean;
}) {
  return (
    <span className={`inline-flex w-fit shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-medium ${RATE_COLORS[rate]}`}>
      {compact ? rate : `利率敏感度 ${rate}`}
    </span>
  );
}

function AnatomySection({ number, title, children }: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-rule pt-6 sm:pt-7">
      <h4 className="flex items-baseline gap-3">
        <span className="font-numeric shrink-0 text-[13px] font-semibold text-brand">{number} ·</span>
        <span className="font-editorial text-[21px] font-bold leading-snug text-ink sm:text-[24px]">{title}</span>
      </h4>
      {children}
    </section>
  );
}

export function IndustryAtlasSection({
  initialIndustryId,
  initialArticleId,
  termMastery,
  onToggleTermMastery,
  onOpenMacroChapter,
  onOpenEarningsLab,
  onOpenBriefing,
}: IndustryAtlasSectionProps) {
  const [selection, setSelection] = useState({
    initialIndustryId, initialArticleId, activeId: initialIndustryId, activeArticleId: initialArticleId,
  });
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [archiveState, setArchiveState] = useState<IndustryEvolutionDataset | "error" | null>(null);
  const readerRef = useRef<HTMLElement>(null);
  const atlasHeaderRef = useRef<HTMLElement>(null);
  const featureReaderRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<"atlas" | "industry" | null>(null);
  const { term: selectedTerm, setTerm, cardRef, openTerm, closeTerm } = useTermPopover();

  if (initialIndustryId !== selection.initialIndustryId || initialArticleId !== selection.initialArticleId) {
    setSelection({
      initialIndustryId,
      initialArticleId,
      activeId: initialIndustryId === selection.initialIndustryId ? selection.activeId : initialIndustryId,
      activeArticleId: initialArticleId !== selection.initialArticleId ? initialArticleId : null,
    });
    setTerm(null);
  }

  const industryCount = INDUSTRY_ATLAS.length;
  const activeIndex = Math.max(0, INDUSTRY_ATLAS.findIndex(({ id }) => id === selection.activeId));
  const activeIndustry = INDUSTRY_ATLAS[activeIndex];
  const nextIndustry = INDUSTRY_ATLAS[activeIndex + 1];
  const archive = archiveState === "error" ? null : archiveState;
  const allArticles = archive?.allArticles ?? [];
  const activeArticle = allArticles.find(({ id }) => id === selection.activeArticleId);
  const mergedTerms = useMergedEditorialTerms(activeArticle ? activeArticle.terms : activeIndustry?.terms);
  const termTextProps = {
    evidenceMap: EMPTY_EVIDENCE,
    terms: mergedTerms,
    activeTermId: selectedTerm?.id,
    onSelectTerm: openTerm,
  };

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(MASTERY_KEY);
      if (!stored) return;
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        setMasteredIds(INDUSTRY_ATLAS.filter(({ id }) => parsed.includes(id)).map(({ id }) => id));
      }
    } catch {
      // The reader can continue with session-only progress.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadArchive() {
      try {
        const response = await fetch("/api/industries", { signal: controller.signal });
        if (!response.ok) throw new Error(`Industry archive request failed (${response.status})`);
        const archive: IndustryEvolutionDataset = await response.json();
        if (!archive?.notesByIndustry || !archive.ripplesByIndustry || !archive.stats) {
          throw new Error("Industry archive response was incomplete");
        }
        if (!controller.signal.aborted) setArchiveState(archive);
      } catch {
        if (!controller.signal.aborted) setArchiveState("error");
      }
    }

    void loadArchive();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (activeArticle) {
      featureReaderRef.current?.focus({ preventScroll: true });
      featureReaderRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }

    if (returnFocus.current) {
      const target = returnFocus.current === "atlas" ? atlasHeaderRef.current : readerRef.current;
      returnFocus.current = null;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [activeArticle]);

  if (!activeIndustry) return null;

  const selectIndustry = (id: string) => {
    setTerm(null);
    setSelection({ ...selection, activeId: id, activeArticleId: null });
    if (activeArticle) {
      returnFocus.current = "industry";
      return;
    }
    readerRef.current?.focus({ preventScroll: true });
    readerRef.current?.scrollIntoView({ block: "start" });
  };

  const openArticle = (id: string) => {
    setTerm(null);
    setSelection({ ...selection, activeArticleId: id });
  };

  const returnToAtlas = () => {
    setTerm(null);
    returnFocus.current = "atlas";
    setSelection({ ...selection, activeArticleId: null });
  };

  const termPopover = selectedTerm && (
    <TermPopover
      term={selectedTerm}
      cardRef={cardRef}
      mastered={termMastery[selectedTerm.term] === true}
      onToggleMastered={() => onToggleTermMastery(selectedTerm.term)}
      onClose={closeTerm}
    />
  );

  if (activeArticle) {
    const { bridgeToBriefing, relatedIndustryIds, howToWatchInLife } = activeArticle;
    const briefingId = bridgeToBriefing?.briefingId;

    return (
      <article
        id={`industry-article:${activeArticle.id}`}
        ref={featureReaderRef}
        tabIndex={-1}
        aria-labelledby="industry-feature-title"
        className="mx-auto w-full max-w-[800px] scroll-mt-24 space-y-7 rounded-[12px] border border-rule bg-surface p-5 sm:space-y-9 sm:p-9"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule pb-3">
          <button
            type="button"
            onClick={returnToAtlas}
            className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline underline-offset-4"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            返回行业图谱
          </button>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-muted">
            <button
              type="button"
              onClick={() => selectIndustry(activeArticle.industryId)}
              className={`${INDUSTRY_PILL_CLASS} min-h-8 hover:underline underline-offset-4`}
            >
              <IndustryPillLabel industryId={activeArticle.industryId} />
            </button>
            <time dateTime={activeArticle.editionDate} className="font-numeric">{activeArticle.editionDate}</time>
            <span>约 {activeArticle.readingMinutes} 分钟</span>
          </div>
        </div>

        <header className="space-y-4">
          <h2 id="industry-feature-title" className="font-editorial text-[26px] font-bold leading-tight text-ink sm:text-[32px]">
            {activeArticle.title}
          </h2>
          <p className="reading-measure text-[16px] leading-relaxed text-muted sm:text-[18px]">
            <RichEditorialText text={activeArticle.subtitle} {...termTextProps} />
          </p>
          <div className="rounded-r-[8px] border-l-2 border-brand bg-brand-wash px-4 py-4 sm:p-5">
            <h3 className="text-[14px] font-semibold text-brand">从生活现场说起</h3>
            <p className={`mt-2 whitespace-pre-line ${ARTICLE_PROSE_CLASS}`}>
              <RichEditorialText text={activeArticle.everydayHook} {...termTextProps} />
            </p>
          </div>
        </header>

        {activeArticle.sections.map(({ id, heading, paragraphs, lifeAnalogy, formulaBlock, comparisonTable }, index) => (
          <section key={id} className="space-y-4 border-t border-rule pt-6">
            <h3 className="flex items-baseline gap-3">
              <span className="font-numeric shrink-0 text-[13px] font-semibold text-brand">{String(index + 1).padStart(2, "0")}</span>
              <span className="font-editorial text-[21px] font-bold leading-snug text-ink sm:text-[24px]">{heading}</span>
            </h3>
            {paragraphs.map((paragraph, paragraphIndex) => (
              <p key={paragraphIndex} className={ARTICLE_PROSE_CLASS}>
                <RichEditorialText text={paragraph} {...termTextProps} />
              </p>
            ))}
            {lifeAnalogy && (
              <aside className="rounded-r-[8px] border-l-2 border-brand bg-brand-wash px-4 py-3.5 sm:px-5">
                <h4 className="text-[13px] font-semibold text-brand">生活类比</h4>
                <p className={`mt-1 whitespace-pre-line ${ARTICLE_PROSE_CLASS}`}>
                  <RichEditorialText text={lifeAnalogy} {...termTextProps} />
                </p>
              </aside>
            )}
            {formulaBlock && (
              <div className="rounded-[8px] border border-rule bg-inset p-4 sm:p-5">
                <h4 className="text-[14px] font-semibold text-brand">
                  <RichEditorialText text={formulaBlock.title} {...termTextProps} />
                </h4>
                <FormulaMath formula={formulaBlock.formula} displayMode />
                {formulaBlock.variableNotes.length > 0 && (
                  <dl className="grid gap-x-6 gap-y-2 border-t border-rule pt-3 sm:grid-cols-2">
                    {formulaBlock.variableNotes.map(({ symbol, meaning }) => (
                      <div key={symbol} className="flex items-baseline gap-2.5 text-[14px] leading-relaxed">
                        <dt className="shrink-0 font-semibold text-ink"><FormulaMath formula={symbol} displayMode={false} /></dt>
                        <dd className="text-muted"><RichEditorialText text={meaning} {...termTextProps} /></dd>
                      </div>
                    ))}
                  </dl>
                )}
                {formulaBlock.boundaryNote && (
                  <p className="mt-3 text-[14px] leading-relaxed text-muted">
                    <RichEditorialText text={formulaBlock.boundaryNote} {...termTextProps} />
                  </p>
                )}
              </div>
            )}
            {comparisonTable && (
              <div className="overflow-x-auto rounded-[8px] border border-rule">
                <table className="w-full min-w-[460px] text-left text-[14px] leading-relaxed text-ink">
                  <caption className="bg-inset px-4 pt-3 text-left font-semibold text-brand">
                    <RichEditorialText text={comparisonTable.title} {...termTextProps} />
                  </caption>
                  <thead className="bg-inset text-muted">
                    <tr>
                      {comparisonTable.columns.map((column, columnIndex) => (
                        <th key={columnIndex} scope="col" className="px-4 py-3 font-semibold">
                          <RichEditorialText text={column} {...termTextProps} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonTable.rows.map(([label, ...cells], rowIndex) => (
                      <tr key={rowIndex} className="border-t border-rule align-top">
                        <th scope="row" className="px-4 py-3 font-medium"><RichEditorialText text={label} {...termTextProps} /></th>
                        {cells.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-4 py-3"><RichEditorialText text={cell} {...termTextProps} /></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        {howToWatchInLife.length > 0 && (
          <section className="space-y-4 border-t border-rule pt-6">
            <h3 className="font-editorial text-[21px] font-bold leading-snug text-ink sm:text-[24px]">普通人在生活里怎么提前嗅到拐点？</h3>
            <ul className="space-y-3">
              {howToWatchInLife.map(({ signal, whatItMeans, whereToSee }, index) => (
                <li key={index} className="rounded-[8px] border border-rule bg-inset p-4">
                  <h4 className="text-[15px] font-semibold text-ink"><RichEditorialText text={signal} {...termTextProps} /></h4>
                  <p className={`mt-1 ${ARTICLE_PROSE_CLASS}`}><RichEditorialText text={whatItMeans} {...termTextProps} /></p>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted">
                    <span className="font-semibold text-brand">去哪查：</span>
                    <RichEditorialText text={whereToSee} {...termTextProps} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(bridgeToBriefing || !!relatedIndustryIds?.length) && (
          <footer className="space-y-4 border-t border-rule pt-6">
            <h3 className="font-editorial text-[21px] font-bold leading-snug text-ink sm:text-[24px]">回到当期研报与延伸串读</h3>
            {bridgeToBriefing && (
              <div className="rounded-[8px] border border-rule bg-inset p-4">
                <p className={ARTICLE_PROSE_CLASS}><RichEditorialText text={bridgeToBriefing.note} {...termTextProps} /></p>
                {briefingId && onOpenBriefing && (
                  <button
                    type="button"
                    onClick={() => onOpenBriefing(briefingId)}
                    className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline underline-offset-4"
                  >
                    阅读对应研报 <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            {!!relatedIndustryIds?.length && (
              <ul className="flex flex-wrap gap-2">
                {relatedIndustryIds.map((id) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => selectIndustry(id)}
                      className={`${INDUSTRY_PILL_CLASS} min-h-9 hover:underline underline-offset-4`}
                    >
                      <IndustryPillLabel industryId={id} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </footer>
        )}

        {termPopover}
      </article>
    );
  }

  const {
    lifeAnchor, profitEngine, valueChain, cycleDynamics, usVsChina, keyMetrics,
    historicalLesson, relatedMacroChapters, relatedCompanies, selfCheckQuestion,
  } = activeIndustry;
  const isMastered = masteredIds.includes(activeIndustry.id);
  const industryId = activeIndustry.id as IndustryId;
  const { incoming, outgoing } = getInterlocksForIndustry(industryId);
  const notes = archive?.notesByIndustry[industryId] ?? [];
  const ripples = archive?.ripplesByIndustry[industryId] ?? [];
  const industryArticles = archive?.articlesByIndustry?.[industryId] ?? [];
  const totalNotes = archive?.stats.totalNotes ?? 0;

  const toggleMastery = () => {
    const next = isMastered
      ? masteredIds.filter((id) => id !== activeIndustry.id)
      : [...masteredIds, activeIndustry.id];
    setMasteredIds(next);
    try {
      window.localStorage.setItem(MASTERY_KEY, JSON.stringify(next));
    } catch {
      // Session progress remains available when storage is disabled.
    }
  };

  const chain = [
    { label: "上游", text: valueChain.upstream },
    { label: "中游", text: valueChain.midstream },
    { label: "下游", text: valueChain.downstream },
  ];

  const renderArchiveDetails = (fields: Array<{ label: string; text: string }>) => (
    <dl className="mt-3 space-y-1.5 text-[14px] leading-[1.75] text-ink">
      {fields.map(({ label, text }) => (
        <div key={label}>
          <dt className="inline mr-2 font-semibold text-brand">{label}</dt>
          <dd className="inline"><RichEditorialText text={text} {...termTextProps} /></dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="mx-auto grid max-w-[1040px] grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
      <header ref={atlasHeaderRef} tabIndex={-1} className="scroll-mt-24 border-b border-rule pb-5 lg:col-span-2">
        <h2 className="font-editorial text-[30px] font-bold leading-tight text-ink sm:text-[40px]">
          行业图谱 · {industryCount} 大实体底座
        </h2>
        <p className="reading-measure mt-2 text-[15px] leading-[1.8] text-muted sm:text-[16px]">
          每一条宏观数据的背后，都是实体行业的生产、消费与投资。沿着这 {industryCount} 个基础行业读下去，就能把冷冰冰的宏观数字，和企业的真实经营与财报一一对上号。
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-brand-wash px-3 py-1 text-[13px] font-medium text-brand">
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
            已读完 <span className="font-numeric">{masteredIds.length} / {industryCount}</span> 个行业
          </span>
          {totalNotes > 0 && (
            <span className="rounded-full border border-rule bg-inset px-3 py-1 text-[12px] font-medium text-muted">
              已沉淀 <span className="font-numeric font-semibold text-brand">{totalNotes}</span> 条研报深层档案
            </span>
          )}
          <button
            type="button"
            aria-expanded={overviewOpen}
            aria-controls="industry-atlas-overview"
            onClick={() => setOverviewOpen(!overviewOpen)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[5px] px-2 text-[13px] font-medium text-brand hover:bg-brand-wash"
          >
            {overviewOpen ? "收起全景总表" : `展开 ${industryCount} 行业全景总表`}
            <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${overviewOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </header>

      <div
        id="industry-atlas-overview"
        hidden={!overviewOpen}
        className="min-w-0 overflow-x-auto rounded-[10px] border border-rule bg-surface lg:col-span-2"
      >
        <table className="w-full min-w-[540px] text-left text-[13px]">
          <caption className="sr-only">{industryCount} 行业全景总表</caption>
          <thead className="bg-inset text-muted">
            <tr>
              <th scope="col" className="px-4 py-3.5">行业</th>
              <th scope="col" className="px-3 py-3.5">周期特征</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3.5">利率敏感度</th>
              <th scope="col" className="px-4 py-3.5">核心观测指标</th>
            </tr>
          </thead>
          <tbody>
            {INDUSTRY_ATLAS.map((industry) => (
              <tr
                key={industry.id}
                onClick={() => selectIndustry(industry.id)}
                className={`cursor-pointer border-t border-rule hover:bg-brand-wash ${industry.id === activeIndustry.id ? "bg-brand-wash/60" : ""}`}
              >
                <th scope="row" className="px-4 py-3 font-medium">
                  <button type="button" className="rounded-[4px] text-left font-semibold text-brand hover:underline underline-offset-4">
                    {industry.name}
                  </button>
                </th>
                <td className="px-3 py-3 text-ink">{industry.cycleDynamics.cycleType}</td>
                <td className="px-3 py-3"><RateBadge rate={industry.cycleDynamics.rateSensitivity} compact /></td>
                <td className="px-4 py-3 leading-relaxed text-muted">{industry.keyMetrics.map(({ name }) => name).join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {allArticles.length > 0 && (
        <section aria-labelledby="industry-feature-shelf" className="min-w-0 space-y-3 border-b border-rule pb-5 lg:col-span-2">
          <header className="space-y-1">
            <h3 id="industry-feature-shelf" className="font-editorial text-[21px] font-bold leading-snug text-ink sm:text-[24px]">
              行业深度特写 · 从生活现场看懂产业
            </h3>
            <p className="text-[13px] text-muted">每周一、周四 12:30 随近期研报热点更新</p>
          </header>
          <ul className="grid auto-cols-[min(85%,320px)] grid-flow-col gap-3 overflow-x-auto p-1 pb-2 lg:auto-cols-[calc((100%-1.5rem)/3)]">
            {allArticles.map((article) => (
              <li key={article.id} className="min-w-0"><FeatureArticleCard article={article} onOpen={openArticle} /></li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="选择行业" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {INDUSTRY_ATLAS.map((industry) => {
          const isActive = industry.id === activeIndustry.id;
          return (
            <button
              type="button"
              key={industry.id}
              aria-current={isActive ? "true" : undefined}
              onClick={() => selectIndustry(industry.id)}
              className={`min-w-0 rounded-[8px] border px-3 py-2.5 text-left transition ${
                isActive ? "border-brand bg-brand-wash" : "border-rule bg-surface hover:border-brand hover:bg-inset"
              }`}
            >
              <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="font-numeric text-[11px] font-semibold tracking-wide text-brand">{industry.code}</span>
                <RateBadge rate={industry.cycleDynamics.rateSensitivity} />
              </span>
              <span className="mt-1.5 flex items-baseline gap-1.5 text-[14px] font-semibold text-ink">
                <span>{industry.name}</span>
                {masteredIds.includes(industry.id) && (
                  <span className="inline-flex shrink-0 self-center text-brand">
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                    <span className="sr-only">已读完</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </nav>

      <article
        id={`industry:${activeIndustry.id}`}
        ref={readerRef}
        tabIndex={-1}
        aria-labelledby="industry-atlas-reader-title"
        className="min-w-0 scroll-mt-24 space-y-7 rounded-[12px] border border-rule bg-surface p-4 sm:space-y-8 sm:p-8"
      >
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted">
            <span className="font-numeric font-semibold text-brand">{activeIndustry.code}</span>
            <span lang="en">{activeIndustry.englishName}</span>
            <span aria-hidden="true">·</span>
            <span>约 {activeIndustry.readingMinutes} 分钟读完</span>
          </div>
          <h3 id="industry-atlas-reader-title" className="font-editorial text-[28px] font-bold leading-tight text-ink sm:text-[36px]">
            {activeIndustry.name}
          </h3>
          <p className="text-[16px] leading-relaxed text-muted">
            <RichEditorialText text={activeIndustry.tagline} {...termTextProps} />
          </p>
          <p className={`reading-measure ${PROSE_CLASS}`}>
            <RichEditorialText text={activeIndustry.worldRole} {...termTextProps} />
          </p>
          <div className="rounded-r-[8px] border-l-2 border-brand bg-brand-wash px-4 py-3.5 sm:p-5">
            <div className="text-[12px] font-semibold text-brand">60 秒生活切入</div>
            <h4 className="font-editorial mt-1 text-[18px] font-bold text-ink">
              <RichEditorialText text={lifeAnchor.title} {...termTextProps} />
            </h4>
            <p className={`reading-measure mt-1.5 whitespace-pre-line ${PROSE_CLASS}`}>
              <RichEditorialText text={lifeAnchor.story} {...termTextProps} />
            </p>
          </div>
        </header>

        <AnatomySection number="01" title="这门生意怎么赚钱">
          <p className={`reading-measure ${PROSE_CLASS}`}><RichEditorialText text={profitEngine.summary} {...termTextProps} /></p>
          <div className="rounded-[8px] border border-rule bg-inset p-4 sm:p-5">
            <h5 className="text-[14px] font-semibold text-brand">
              <RichEditorialText text={profitEngine.formulaTitle} {...termTextProps} />
            </h5>
            <div className="overflow-x-auto">
              <FormulaMath formula={profitEngine.formulaLatex} displayMode />
            </div>
            <dl className="grid gap-x-6 gap-y-2 border-t border-rule pt-3 sm:grid-cols-2">
              {profitEngine.variableNotes.map(({ symbol, meaning }) => (
                <div key={symbol} className="flex items-baseline gap-2.5 text-[13px] leading-relaxed">
                  <dt className="shrink-0 font-semibold text-ink"><FormulaMath formula={symbol} displayMode={false} /></dt>
                  <dd className="text-muted"><RichEditorialText text={meaning} {...termTextProps} /></dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-[8px] bg-caution-wash p-4">
            <h5 className="text-[13px] font-semibold text-caution">容易踩的利润陷阱</h5>
            <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={profitEngine.marginTrap} {...termTextProps} /></p>
          </div>
        </AnatomySection>

        <AnatomySection number="02" title="上下游谁说了算">
          <ol className="grid gap-5 md:grid-cols-3">
            {chain.map(({ label, text }, index) => (
              <li key={label} className="relative rounded-[8px] border border-rule bg-inset/60 p-4">
                <h5 className="text-[13px] font-semibold text-brand">{label}</h5>
                <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={text} {...termTextProps} /></p>
                {index < chain.length - 1 && (
                  <ArrowRight aria-hidden="true" className="absolute -bottom-[19px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-90 text-brand md:top-1/2 md:-right-[19px] md:bottom-auto md:left-auto md:translate-x-0 md:-translate-y-1/2 md:rotate-0" />
                )}
              </li>
            ))}
          </ol>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div className="border-l-2 border-brand pl-3">
              <dt className="text-[13px] font-semibold text-brand">谁有定价权</dt>
              <dd className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={valueChain.pricingPowerVerdict} {...termTextProps} /></dd>
            </div>
            <div className="border-l-2 border-caution pl-3">
              <dt className="text-[13px] font-semibold text-caution">谁最容易受挤压</dt>
              <dd className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={valueChain.whoGetsSqueezed} {...termTextProps} /></dd>
            </div>
          </dl>
        </AnatomySection>

        <AnatomySection number="03" title="周期怎么转">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-inset px-2.5 py-0.5 text-[12px] font-medium text-ink">
              <RichEditorialText text={cycleDynamics.cycleType} {...termTextProps} />
            </span>
            <RateBadge rate={cycleDynamics.rateSensitivity} />
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[
              { label: "利率怎么传导", text: cycleDynamics.rateLogic },
              { label: "通胀带来什么变化", text: cycleDynamics.inflationSensitivity },
              { label: "拐点先看哪些信号", text: cycleDynamics.earlySignals },
              { label: "从繁荣到退潮", text: cycleDynamics.boomToBustPattern },
            ].map(({ label, text }) => (
              <div key={label} className="rounded-[8px] border border-rule p-4">
                <dt className="text-[13px] font-semibold text-brand">{label}</dt>
                <dd className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={text} {...termTextProps} /></dd>
              </div>
            ))}
          </dl>
        </AnatomySection>

        <AnatomySection number="04" title="中美市场对照">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[8px] bg-gemini-wash p-4 sm:p-5">
              <h5 className="text-[14px] font-semibold text-gemini">美国市场</h5>
              <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={usVsChina.usModel} {...termTextProps} /></p>
            </div>
            <div className="rounded-[8px] bg-gpt-wash p-4 sm:p-5">
              <h5 className="text-[14px] font-semibold text-gpt">中国市场</h5>
              <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={usVsChina.chinaModel} {...termTextProps} /></p>
            </div>
          </div>
          <div className="border-l-2 border-brand pl-3">
            <h5 className="text-[13px] font-semibold text-brand">关键结构差异</h5>
            <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={usVsChina.keyStructuralDifference} {...termTextProps} /></p>
          </div>
        </AnatomySection>

        <AnatomySection number="05" title="读懂这个行业，盯紧这几项硬指标">
          <ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
            {keyMetrics.map((metric) => (
              <li key={metric.name} className="min-w-0 rounded-[8px] border border-rule bg-inset/50 p-4">
                <h5 className="font-editorial text-[18px] font-bold text-ink">
                  <RichEditorialText text={metric.name} {...termTextProps} />
                </h5>
                <p className={`mt-1 ${PROSE_CLASS}`}><RichEditorialText text={metric.whatItMeasures} {...termTextProps} /></p>
                <dl className="mt-3 space-y-2 border-t border-rule pt-3 text-[14px] leading-relaxed text-ink">
                  <div>
                    <dt className="inline pr-2 font-semibold text-brand">走强信号</dt>
                    <dd className="inline"><RichEditorialText text={metric.bullishSignal} {...termTextProps} /></dd>
                  </div>
                  <div>
                    <dt className="inline pr-2 font-semibold text-caution">风险信号</dt>
                    <dd className="inline"><RichEditorialText text={metric.warningSignal} {...termTextProps} /></dd>
                  </div>
                  <div>
                    <dt className="inline pr-2 font-semibold text-muted">去哪查</dt>
                    <dd className="inline"><RichEditorialText text={metric.whereToCheck} {...termTextProps} /></dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </AnatomySection>

        <AnatomySection number="06" title="历史镜鉴与随堂小测">
          <div className="rounded-[8px] border border-rule bg-inset/60 p-4 sm:p-5">
            <p className="font-numeric text-[12px] font-medium text-muted">{historicalLesson.era}</p>
            <h5 className="font-editorial mt-1 text-[19px] font-bold text-ink">
              <RichEditorialText text={historicalLesson.title} {...termTextProps} />
            </h5>
            <p className={`mt-2 ${PROSE_CLASS}`}><RichEditorialText text={historicalLesson.whatHappened} {...termTextProps} /></p>
            <p className={`mt-3 border-t border-rule pt-3 ${PROSE_CLASS}`}>
              <span className="mr-2 text-[13px] font-semibold text-brand">留下的启示</span>
              <RichEditorialText text={historicalLesson.lastingLesson} {...termTextProps} />
            </p>
          </div>
          <div key={activeIndustry.id} className="rounded-[8px] border border-rule p-4 sm:p-5">
            <h5 className="text-[13px] font-semibold text-brand">随堂小测</h5>
            <p className={`mt-1 font-medium ${PROSE_CLASS}`}><RichEditorialText text={selfCheckQuestion.question} {...termTextProps} /></p>
            <div className="mt-3 space-y-2">
              {[
                { label: "查看提示", text: selfCheckQuestion.hint },
                { label: "查看参考解析", text: selfCheckQuestion.answer },
              ].map(({ label, text }) => (
                <details key={label} className="group rounded-[6px] bg-inset px-3">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-medium text-brand [&::-webkit-details-marker]:hidden">
                    {label}
                    <ChevronDown aria-hidden="true" className="h-4 w-4 group-open:rotate-180" />
                  </summary>
                  <p className={`border-t border-rule py-2.5 ${PROSE_CLASS}`}><RichEditorialText text={text} {...termTextProps} /></p>
                </details>
              ))}
            </div>
          </div>
        </AnatomySection>

        <AnatomySection number="07" title="跨行业咬合网络：谁牵动它，它又波及谁">
          <div className="grid gap-5 sm:grid-cols-2">
            {([
              { title: "谁在牵动这个行业", edges: incoming, endpoint: "fromIndustryId", tone: "bg-gemini-wash text-gemini" },
              { title: "这个行业会波及谁", edges: outgoing, endpoint: "toIndustryId", tone: "bg-gpt-wash text-gpt" },
            ] as const).map(({ title, edges, endpoint, tone }) => (
              <div key={title} className="min-w-0">
                <h5 className={`rounded-[6px] px-3 py-2 text-[14px] font-semibold ${tone}`}>{title}</h5>
                <ul className="mt-2.5 space-y-2.5">
                  {edges.map((edge) => {
                    const relatedId = edge[endpoint];
                    const { code, name } = INDUSTRY_LABELS[relatedId];
                    return (
                      <li key={edge.id} className="min-w-0 rounded-[8px] border border-rule bg-inset/50 p-3.5">
                        <button
                          type="button"
                          onClick={() => selectIndustry(relatedId)}
                          className="inline-flex min-h-8 flex-wrap items-center gap-x-1.5 rounded-full bg-brand-wash px-2.5 py-1 text-left text-[12px] font-medium text-brand hover:underline underline-offset-4"
                        >
                          <span className="font-numeric text-[11px] font-semibold">{code}</span>
                          <span>{name}</span>
                        </button>
                        <h6 className="mt-2 text-[14px] font-semibold text-ink">{edge.channel}</h6>
                        <p className="mt-1 text-[14px] leading-[1.75] text-ink">
                          <RichEditorialText text={edge.physicalLogic} {...termTextProps} />
                        </p>
                        <p className="mt-2 border-t border-rule pt-2 text-[13px] leading-relaxed text-muted">
                          <span className="font-semibold text-brand">盯紧信号：</span>
                          <RichEditorialText text={edge.signalToWatch} {...termTextProps} />
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </AnatomySection>

        <AnatomySection number="08" title="每日研报沉淀的深层档案">
          {industryArticles.length > 0 && (
            <ul className="grid gap-3">
              {industryArticles.map((article) => (
                <li key={article.id}><FeatureArticleCard article={article} onOpen={openArticle} archive /></li>
              ))}
            </ul>
          )}
          {archiveState === null && <p role="status" className="text-[14px] text-muted">正在载入每日研报档案…</p>}
          {archiveState === "error" && <p role="status" className="text-[14px] text-muted">暂时无法载入每日研报档案，请稍后再试。</p>}
          {archive && notes.length === 0 && (
            <p className="rounded-[8px] bg-inset px-4 py-3 text-[14px] leading-relaxed text-muted">
              每天 09:00 的早报一旦捕捉到本行业的真实实物变化，就会自动把底层传导机制与关键数据归档于此，让这份行业图谱随时间越积越厚。
            </p>
          )}
          {notes.length > 0 && (
            <ul className="space-y-3">
              {notes.map((note) => (
                <li key={note.id} className="min-w-0 rounded-[8px] border border-rule bg-inset/50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                    <time dateTime={note.editionDate} className="font-numeric text-[12px] font-medium text-muted">
                      {note.editionDate}
                    </time>
                    {note.dataSnapshot && (
                      <span className="max-w-full break-words rounded-[6px] bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand">
                        {note.dataSnapshot}
                      </span>
                    )}
                  </div>
                  <h5 className="font-editorial mt-2 text-[18px] font-bold leading-snug text-ink">
                    <RichEditorialText text={note.headline} {...termTextProps} />
                  </h5>
                  {renderArchiveDetails([
                    { label: "实物信号", text: note.physicalSignal },
                    { label: "深层机制", text: note.deepMechanism },
                    { label: "跨行业影响", text: note.crossIndustryImpact },
                  ])}
                  {onOpenBriefing && (
                    <button
                      type="button"
                      onClick={() => onOpenBriefing(note.briefingId)}
                      className="mt-2 min-h-9 rounded-[4px] text-left text-[13px] font-semibold text-brand hover:underline underline-offset-4"
                    >
                      回看当日研报 →
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {ripples.length > 0 && (
            <div className="space-y-2.5">
              <h5 className="text-[14px] font-semibold text-muted">相关跨行业连锁反应</h5>
              <ul className="space-y-2.5">
                {ripples.map((ripple) => (
                  <li key={`${ripple.briefingId}:${ripple.id}`} className="min-w-0 rounded-[8px] border border-rule p-4">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[12px] text-muted">
                      <time dateTime={ripple.editionDate} className="font-numeric font-medium">{ripple.editionDate}</time>
                      <span>{INDUSTRY_LABELS[ripple.triggerIndustryId].name}</span>
                      <span>→</span>
                      <span>{ripple.affectedIndustryIds.map((id) => INDUSTRY_LABELS[id].name).join(" · ")}</span>
                    </div>
                    <h6 className="mt-1.5 text-[15px] font-semibold text-ink">{ripple.triggerLabel}</h6>
                    {renderArchiveDetails([
                      { label: "实物与商业卡点", text: ripple.physicalMechanism },
                      { label: "波及面", text: ripple.affectedSummary },
                      { label: "盘面映射", text: ripple.financialReadout },
                    ])}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </AnatomySection>

        <section className="space-y-4 border-t border-rule pt-6 sm:pt-7">
          <h4 className="font-editorial flex items-center gap-2.5 text-[21px] font-bold text-ink sm:text-[24px]">
            <Link2 aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-brand" />
            宏观课本 ↔ 财报实验室
          </h4>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <h5 className="text-[13px] font-semibold text-muted">关联宏观课本</h5>
              <ul className="mt-2 space-y-2">
                {relatedMacroChapters.map((link) => (
                  <li key={link.chapterKey} className="relative rounded-[8px] border border-rule bg-inset/50 p-3 hover:border-brand hover:bg-brand-wash">
                    <button
                      type="button"
                      onClick={() => onOpenMacroChapter(link.chapterKey)}
                      className="flex w-full items-center justify-between gap-2 rounded-[4px] text-left text-[14px] font-semibold text-brand after:absolute after:inset-0 after:rounded-[8px]"
                    >
                      {link.chapterLabel}
                      <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </button>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">
                      <RichEditorialText text={link.whyConnected} className="[&_button]:relative [&_button]:z-10" {...termTextProps} />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h5 className="text-[13px] font-semibold text-muted">代表公司与财报课</h5>
              <ul className="mt-2 flex flex-wrap items-start gap-2">
                {relatedCompanies.map((company) => {
                  const dir = lookupCompanyDirectory(company.ticker);
                  const actionLabel =
                    dir?.capability === "sec_live"
                      ? "去查 SEC 三表与赚钱拆解 →"
                      : dir?.capability === "cross_market_benchmark"
                        ? "去查官方年报与估值拆解 →"
                        : "去看公司赚钱档案与官方披露 →";
                  return (
                    <li key={company.ticker} className="max-w-full rounded-[8px] border border-rule bg-inset/50 px-3 py-2 text-[13px] leading-relaxed">
                      <span className="font-numeric font-semibold text-brand">{company.ticker}</span>
                      <span className="mx-1.5 text-muted" aria-hidden="true">·</span>
                      <span className="font-medium text-ink">{company.name}</span>
                      <span className="mx-1.5 text-muted" aria-hidden="true">·</span>
                      <span className="text-muted"><RichEditorialText text={company.roleInChain} {...termTextProps} /></span>
                      <button
                        type="button"
                        onClick={() => onOpenEarningsLab(company.ticker, activeIndustry.id as IndustryId)}
                        aria-label={`${company.ticker} ${company.name}，${actionLabel}`}
                        className="mt-1 block min-h-7 rounded-[4px] text-left font-medium text-brand hover:underline underline-offset-4"
                      >
                        {actionLabel}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-5">
          <button
            type="button"
            aria-pressed={isMastered}
            onClick={toggleMastery}
            className={`inline-flex min-h-10 items-center gap-2 rounded-[6px] px-3.5 text-[14px] font-medium transition ${
              isMastered ? "bg-brand-wash text-brand hover:bg-inset" : "bg-brand text-on-brand hover:bg-brand-hover"
            }`}
          >
            {isMastered && <Check aria-hidden="true" className="h-4 w-4" />}
            {isMastered ? "已读完这一行业" : "标记为已读完"}
          </button>
          <button
            type="button"
            disabled={!nextIndustry}
            onClick={() => nextIndustry && selectIndustry(nextIndustry.id)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[6px] border border-rule px-3.5 text-[14px] font-medium text-brand enabled:hover:border-brand enabled:hover:bg-brand-wash disabled:opacity-50"
          >
            下一行业 <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </footer>
      </article>

      {termPopover}
    </div>
  );
}
