"use client";

import React, { useMemo } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Factory,
  GitBranch,
  Layers,
  Sparkles,
} from "lucide-react";
import type {
  BriefingEvidence,
  BriefingULoop,
  CrossNavigationTarget,
  DailyBriefing,
  IndustryId,
  PrimerInlineTerm,
} from "@/lib/types";
import {
  getFlagshipCompaniesForIndustry,
  lookupCompanyDirectory,
} from "@/lib/company-directory";
import { RichEditorialText } from "./RichEditorialText";

const INDUSTRY_SHORT_NAMES: Record<IndustryId, { code: string; name: string }> = {
  "energy-power": { code: "I1", name: "能源与电力" },
  "semiconductors-ai": { code: "I2", name: "半导体与 AI 算力" },
  "internet-software-cloud": { code: "I3", name: "互联网、软件与云" },
  "banking-financials": { code: "I4", name: "银行与金融" },
  "property-infra-commodities": { code: "I5", name: "地产、基建与大宗商品" },
  "consumer-retail": { code: "I6", name: "消费与零售" },
  "manufacturing-auto-export": { code: "I7", name: "高端制造、汽车与出口" },
  "healthcare-utilities": { code: "I8", name: "医药与公用事业" },
};

function clipText(input: string | undefined | null, maxLen = 180): string {
  if (!input) return "";
  const clean = input.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).replace(/[，、；：,.;:\s]+$/, "")}…`;
}

function buildFallbackULoop(briefing: DailyBriefing): BriefingULoop {
  const marketFacts = briefing.verifiedFacts.filter((f) => f.kind === "market_move");
  const causeFacts = briefing.verifiedFacts.filter((f) => f.kind !== "market_move");
  const anchorFacts = [...marketFacts, ...causeFacts].slice(0, 3);

  const primaryRipple = briefing.industryRipples?.[0];
  const primaryDeepNote = briefing.industryDeepNotes?.[0];
  const primaryIndustryId: IndustryId | undefined =
    primaryRipple?.triggerIndustryId ?? primaryDeepNote?.industryId;
  const industryInfo = primaryIndustryId
    ? INDUSTRY_SHORT_NAMES[primaryIndustryId]
    : undefined;

  const companies = primaryIndustryId
    ? getFlagshipCompaniesForIndustry(primaryIndustryId, 2).map((c) => ({
        ticker: c.ticker,
        name: c.name,
        whyItMoves: c.howItMakesMoney,
      }))
    : [];

  const firstChain = briefing.transmissionChain[0];
  const leadDiv = briefing.divergences[0];
  const geminiView = briefing.views.find((v) => v.modelId === "gemini");
  const gptView = briefing.views.find((v) => v.modelId === "gpt");
  const firstWatch = briefing.watchList[0];

  const step1Summary =
    briefing.subtitle ||
    marketFacts[0]?.text ||
    briefing.headline;

  const step2Summary = primaryRipple
    ? `${primaryRipple.triggerLabel}。${clipText(primaryRipple.physicalMechanism, 140)}`
    : primaryDeepNote
      ? `${primaryDeepNote.headline}：${clipText(primaryDeepNote.physicalSignal, 140)}`
      : firstChain
        ? `${firstChain.actor}：${clipText(firstChain.action, 140)}`
        : clipText(causeFacts[0]?.text ?? briefing.headline, 150);

  const step3Summary =
    briefing.bottomLine?.verdictHeadline ||
    (firstChain
      ? `真正撬动全局的底层变量是「${firstChain.variable}」：${clipText(firstChain.condition || firstChain.action, 140)}`
      : clipText(causeFacts[0]?.text ?? briefing.subtitle, 150));

  const step4Summary =
    briefing.bottomLine?.reusablePlaybook.rule ||
    leadDiv?.keyAssumption ||
    geminiView?.headlineThesis ||
    "沿着物理约束、政策惯性与供需缺口，顺推下一阶段最可能发生的现实变化。";

  const step5Industry =
    primaryRipple?.affectedSummary ||
    primaryDeepNote?.crossIndustryImpact ||
    firstChain?.assetImpact ||
    "成本端与订单端分化：上游定价权更强或直接吃景气红利的环节扩张，成本转嫁困难的下游承压。";

  const step5Company =
    primaryRipple?.financialReadout ||
    briefing.bottomLine?.hardDataProof[0] ||
    "下一季财报重点盯龙头公司的营收增速、毛利率变化，以及经营现金流与资本开支的差额。";

  const step5Market =
    geminiView?.crossMarketImpact.usStocks ||
    briefing.bottomLine?.flipCondition ||
    "看核心资产价格是否已经提前透支预期，以及后续资金是否从龙头向更广板块扩散。";

  const step6Summary = firstWatch
    ? `接下来重点盯「${firstWatch.indicator}」（窗口：${firstWatch.dueDate}）：${clipText(firstWatch.triggerCondition, 110)} → ${clipText(firstWatch.implication, 100)}`
    : briefing.editorialOpenQuestion ||
      "把这一期右半边的推演放进回访验证台，等后续数据与季报揭晓究竟哪一环生效、哪一环反转。";

  return {
    step1Move: {
      summary: step1Summary,
      anchors: anchorFacts.map((f) => ({
        label: f.metricSpec?.label || f.metric || "核心数据",
        value: f.metricSpec?.value || f.metric || "见原文",
        note: f.metricSpec?.scope || clipText(f.text, 48),
        evidenceId: f.evidenceIds[0],
      })),
    },
    step2CompanyIndustry: {
      summary: step2Summary,
      industryId: primaryIndustryId,
      industryLabel: industryInfo ? `${industryInfo.code} ${industryInfo.name}` : undefined,
      companies,
    },
    step3WorldCause: {
      summary: step3Summary,
      mechanismLabel:
        briefing.primerChapter?.title ||
        briefing.concept?.term ||
        `${briefing.topic}底层规律`,
      chapterKey: briefing.primerChapter?.chapterKey,
    },
    step4NextCause: {
      horizon: "未来 1–6 个月",
      summary: step4Summary,
      geminiPath: leadDiv?.geminiPosition || geminiView?.headlineThesis,
      gptPath: leadDiv?.gptPosition || gptView?.headlineThesis,
    },
    step5ForwardImpact: {
      industry: step5Industry,
      company: step5Company,
      market: step5Market,
    },
    step6CheckChain: {
      summary: step6Summary,
      watchIds: briefing.watchList.slice(0, 3).map((w) => w.id),
    },
  };
}

interface CompanionArticleMini {
  id: string;
  industryId: IndustryId;
  title: string;
  readingMinutes: number;
}

export interface BriefingULoopTrackProps {
  briefing: DailyBriefing;
  evidenceMap: Map<string, BriefingEvidence>;
  terms?: PrimerInlineTerm[];
  activeTermId?: string | null;
  onSelectTerm?: (term: PrimerInlineTerm) => void;
  matchingArticles?: CompanionArticleMini[];
  deepDiveExpanded: boolean;
  onToggleDeepDive: () => void;
  onJumpToTarget: (target: CrossNavigationTarget) => void;
}

export function BriefingULoopTrack({
  briefing,
  evidenceMap,
  terms,
  activeTermId,
  onSelectTerm,
  matchingArticles = [],
  deepDiveExpanded,
  onToggleDeepDive,
  onJumpToTarget,
}: BriefingULoopTrackProps) {
  const uLoop = useMemo(
    () => briefing.uLoop ?? buildFallbackULoop(briefing),
    [briefing]
  );

  const returnToBriefing = {
    label: `返回今日推演（${briefing.editionDate}）`,
    tab: "briefing" as const,
    briefingId: briefing.id,
    anchorId: "u-loop",
  };

  const richProps = {
    evidenceMap,
    terms,
    activeTermId,
    onSelectTerm,
  };

  const hasDualPath = Boolean(
    uLoop.step4NextCause.geminiPath && uLoop.step4NextCause.gptPath
  );

  const primaryIndustryId = uLoop.step2CompanyIndustry.industryId;
  const primaryIndustryLabel =
    uLoop.step2CompanyIndustry.industryLabel ||
    (primaryIndustryId
      ? `${INDUSTRY_SHORT_NAMES[primaryIndustryId].code} ${INDUSTRY_SHORT_NAMES[primaryIndustryId].name}`
      : undefined);

  return (
    <section
      id="u-loop"
      aria-labelledby="u-loop-heading"
      className="mt-7 space-y-5 scroll-mt-24"
    >
      {/* U-Loop Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-brand/25 bg-brand-wash/45 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Compass aria-hidden="true" className="h-4 w-4 shrink-0 text-brand" />
          <div>
            <h2
              id="u-loop-heading"
              className="text-[14px] font-bold tracking-tight text-ink"
            >
              今日 U 型主课 · 从异动拆透世界，再顺推下一步
            </h2>
            <p className="text-[12px] text-muted">
              每步先看大白话结论，点带虚线的术语看白话释义，点卡片直接深钻公司、行业或规律。
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-brand">
          <span className="rounded-full bg-paper/90 px-2 py-0.5">
            左半边 1–3：由果溯因
          </span>
          <ArrowRight aria-hidden="true" className="h-3 w-3" />
          <span className="rounded-full bg-paper/90 px-2 py-0.5">
            右半边 4–6：顺推未来
          </span>
        </div>
      </div>

      {/* Left Wing: Steps 1 -> 3 (From Surface Move Down to World Cause) */}
      <div className="space-y-3.5">
        <div className="flex items-center gap-2 text-[12px] font-semibold tracking-wider text-muted uppercase">
          <ArrowDown aria-hidden="true" className="h-3.5 w-3.5 text-brand" />
          <span>左半边 · 从表象倒推，把世界拆透</span>
        </div>

        {/* Step 1: Today's Visible Move (Fruit) */}
        <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
              STEP 1
            </span>
            <h3 className="font-editorial text-[19px] font-bold text-ink">
              今日异动（果）
            </h3>
            <span className="text-[12px] text-muted">先看今天最显眼的变化</span>
          </div>

          <p className="mt-3 text-[15.5px] leading-[1.8] text-ink">
            <RichEditorialText text={uLoop.step1Move.summary} {...richProps} />
          </p>

          {uLoop.step1Move.anchors.length > 0 && (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              {uLoop.step1Move.anchors.map((anchor, i) => (
                <div
                  key={`${anchor.label}-${i}`}
                  className="rounded-[8px] border border-rule/80 bg-inset/60 px-3.5 py-2.5"
                >
                  <div className="text-[11.5px] font-medium text-muted">
                    {anchor.label}
                  </div>
                  <div className="font-numeric mt-0.5 text-[17px] font-bold text-ink">
                    {anchor.value}
                  </div>
                  {anchor.note && (
                    <div className="mt-1 line-clamp-2 text-[12px] leading-[1.45] text-muted">
                      {anchor.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Step 2: Drill into Company & Industry */}
        <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
              STEP 2
            </span>
            <h3 className="font-editorial text-[19px] font-bold text-ink">
              扒开公司与行业（向内钻）
            </h3>
            <span className="text-[12px] text-muted">
              到底是哪几家公司、哪个行业环节在动？
            </span>
          </div>

          <p className="mt-3 text-[15.5px] leading-[1.8] text-ink">
            <RichEditorialText
              text={uLoop.step2CompanyIndustry.summary}
              {...richProps}
            />
          </p>

          {/* Direct Drill-Down Cards: Companies & Industry */}
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {/* Industry direct card */}
            {primaryIndustryId && (
              <div className="flex flex-col justify-between rounded-[8px] border border-brand/30 bg-brand-wash/35 p-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                    <Factory aria-hidden="true" className="h-3.5 w-3.5" />
                    核心行业入口
                  </div>
                  <div className="font-editorial mt-1 text-[17px] font-bold text-ink">
                    {primaryIndustryLabel}
                  </div>
                  <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                    看清这门生意谁付钱、上下游谁卡谁脖子、龙头怎么赚钱。
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToTarget({
                        tab: "industries",
                        industryId: primaryIndustryId,
                        returnTo: returnToBriefing,
                      })
                    }
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3 py-1.5 text-[12.5px] font-semibold text-on-brand transition hover:bg-brand-hover"
                  >
                    不懂这行怎么赚钱？→ 行业画布
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  {matchingArticles[0] && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToTarget({
                          tab: "industries",
                          industryId: matchingArticles[0].industryId,
                          articleId: matchingArticles[0].id,
                          returnTo: returnToBriefing,
                        })
                      }
                      className="inline-flex min-h-9 items-center gap-1 rounded-[6px] border border-brand/40 bg-surface px-2.5 py-1.5 text-[12px] font-medium text-brand hover:bg-brand-wash"
                    >
                      本期配套行业长文（约 {matchingArticles[0].readingMinutes} 分钟）
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Representative company cards */}
            {uLoop.step2CompanyIndustry.companies.length > 0 && (
              <div className="space-y-2.5">
                {uLoop.step2CompanyIndustry.companies.map((comp) => {
                  const dir = lookupCompanyDirectory(comp.ticker);
                  const capLabel =
                    dir?.capability === "sec_live"
                      ? "站内 SEC 三表"
                      : dir?.capability === "cross_market_benchmark"
                        ? "年报反向估值"
                        : "公司赚钱档案";
                  return (
                    <div
                      key={comp.ticker}
                      className="rounded-[8px] border border-rule bg-inset/50 p-3.5 transition hover:border-brand/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Building2
                            aria-hidden="true"
                            className="h-3.5 w-3.5 text-brand"
                          />
                          <span className="font-numeric text-[13px] font-bold text-brand">
                            {comp.ticker}
                          </span>
                          <span className="text-[14px] font-semibold text-ink">
                            {comp.name}
                          </span>
                        </div>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                          {capLabel}
                        </span>
                      </div>
                      {comp.whyItMoves && (
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.6] text-muted">
                          <RichEditorialText text={comp.whyItMoves} {...richProps} />
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTarget({
                            tab: "industries",
                            sub: "company",
                            ticker: comp.ticker,
                            industryId: primaryIndustryId,
                            earningsView:
                              dir?.capability === "cross_market_benchmark"
                                ? "valuation"
                                : "filing_library",
                            returnTo: returnToBriefing,
                          })
                        }
                        className="mt-2 inline-flex min-h-8 items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline underline-offset-4"
                      >
                        点击看这家公司怎么赚钱 → 公司财报
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Step 3: Dig Down to World Cause */}
        <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
              STEP 3
            </span>
            <h3 className="font-editorial text-[19px] font-bold text-ink">
              挖到底层世界（找到今天的因）
            </h3>
            <span className="text-[12px] text-muted">
              是什么能源 / 产能 / 利率 / 政策慢变量触发了它？
            </span>
          </div>

          <p className="mt-3 text-[15.5px] leading-[1.8] text-ink">
            <RichEditorialText
              text={uLoop.step3WorldCause.summary}
              {...richProps}
            />
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-rule bg-inset/60 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-brand" />
              <div className="text-[13.5px]">
                <span className="text-muted">底层世界规律卡：</span>
                <span className="font-semibold text-ink">
                  {uLoop.step3WorldCause.mechanismLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onJumpToTarget({
                  tab: "primer",
                  briefingId: briefing.id,
                  anchorId: uLoop.step3WorldCause.chapterKey
                    ? `chapter:${uLoop.step3WorldCause.chapterKey}`
                    : briefing.primerChapter
                      ? "primer-top"
                      : undefined,
                  returnTo: returnToBriefing,
                })
              }
              className="inline-flex min-h-8 shrink-0 items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline underline-offset-4"
            >
              不懂这条规律？→ 世界规律课
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Turn & Right Wing: Steps 4 -> 6 (Project Forward by Real-World Logic) */}
      <div className="space-y-3.5 pt-1">
        <div className="flex items-center gap-2 text-[12px] font-semibold tracking-wider text-brand uppercase">
          <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
          <span>右半边 · 按现实逻辑顺推，看清下一步</span>
        </div>

        {/* Step 4: Project the Next World Cause (Inflection Point) */}
        <div className="rounded-[10px] border-2 border-brand/35 bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
                STEP 4 · 拐点
              </span>
              <h3 className="font-editorial text-[19px] font-bold text-ink">
                推演世界的下一步（找未来的因）
              </h3>
            </div>
            <span className="rounded-full bg-brand-wash px-2.5 py-0.5 text-[12px] font-semibold text-brand">
              {uLoop.step4NextCause.horizon}
            </span>
          </div>

          <p className="mt-3 text-[15.5px] leading-[1.8] text-ink">
            <RichEditorialText
              text={uLoop.step4NextCause.summary}
              {...richProps}
            />
          </p>

          {hasDualPath && (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-[8px] border border-gemini/30 bg-gemini-wash/40 p-3.5">
                <div className="text-[12px] font-bold text-gemini">
                  Gemini 逻辑路径
                </div>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-ink">
                  <RichEditorialText
                    text={uLoop.step4NextCause.geminiPath ?? ""}
                    {...richProps}
                  />
                </p>
              </div>
              <div className="rounded-[8px] border border-gpt/30 bg-gpt-wash/40 p-3.5">
                <div className="text-[12px] font-bold text-gpt">
                  GPT 逻辑路径
                </div>
                <p className="mt-1.5 text-[14px] leading-[1.7] text-ink">
                  <RichEditorialText
                    text={uLoop.step4NextCause.gptPath ?? ""}
                    {...richProps}
                  />
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Step 5: Roll Forward to Industry -> Company -> Market */}
        <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
              STEP 5
            </span>
            <h3 className="font-editorial text-[19px] font-bold text-ink">
              顺推回行业 → 公司账本 → 大盘（推之后的果）
            </h3>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-[8px] border border-rule/80 bg-inset/50 p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                <Layers aria-hidden="true" className="h-3.5 w-3.5" />
                行业层 · 谁扩谁挤
              </div>
              <p className="mt-1.5 text-[13.5px] leading-[1.7] text-ink">
                <RichEditorialText
                  text={uLoop.step5ForwardImpact.industry}
                  {...richProps}
                />
              </p>
            </div>

            <div className="rounded-[8px] border border-rule/80 bg-inset/50 p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                <Building2 aria-hidden="true" className="h-3.5 w-3.5" />
                公司层 · 财报盯什么
              </div>
              <p className="mt-1.5 text-[13.5px] leading-[1.7] text-ink">
                <RichEditorialText
                  text={uLoop.step5ForwardImpact.company}
                  {...richProps}
                />
              </p>
            </div>

            <div className="rounded-[8px] border border-rule/80 bg-inset/50 p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                <GitBranch aria-hidden="true" className="h-3.5 w-3.5" />
                大盘层 · 定价到哪了
              </div>
              <p className="mt-1.5 text-[13.5px] leading-[1.7] text-ink">
                <RichEditorialText
                  text={uLoop.step5ForwardImpact.market}
                  {...richProps}
                />
              </p>
            </div>
          </div>
        </div>

        {/* Step 6: Leave a Verifiable Logic Check Chain */}
        <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-numeric rounded-[5px] bg-brand px-2 py-0.5 text-[11px] font-bold text-on-brand">
                STEP 6
              </span>
              <h3 className="font-editorial text-[19px] font-bold text-ink">
                留下一条可回访的「逻辑检验链」
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                onJumpToTarget({
                  tab: "track-record",
                  returnTo: returnToBriefing,
                })
              }
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[6px] border border-brand/40 bg-brand-wash px-3 text-[12.5px] font-semibold text-brand transition hover:bg-brand hover:text-on-brand"
            >
              <ClipboardCheck aria-hidden="true" className="h-3.5 w-3.5" />
              去回访验证台跟踪 →
            </button>
          </div>
          <p className="mt-3 text-[15px] leading-[1.8] text-ink">
            <RichEditorialText
              text={uLoop.step6CheckChain.summary}
              {...richProps}
            />
          </p>
        </div>
      </div>

      {/* Collapsible Full Deep-Dive Drawer Trigger */}
      <div className="rounded-[10px] border border-rule bg-inset/70 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[14px] font-semibold text-ink">
              想刨根问底？展开本期完整双 AI 硬核证据、传导链与逐项交锋
            </div>
            <p className="mt-0.5 text-[12.5px] text-muted">
              含 {briefing.verifiedFacts.length} 条一手核验事实、
              {briefing.transmissionChain.length} 条传导机制、
              {briefing.divergences.length} 组双模型辩论与思考题。
            </p>
          </div>
          <button
            type="button"
            aria-expanded={deepDiveExpanded}
            onClick={onToggleDeepDive}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[6px] border border-control bg-surface px-4 text-[13px] font-semibold text-brand transition hover:border-brand hover:bg-brand-wash"
          >
            {deepDiveExpanded ? (
              <>
                收起深读区
                <ChevronUp aria-hidden="true" className="h-4 w-4" />
              </>
            ) : (
              <>
                展开深读区
                <ChevronDown aria-hidden="true" className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
