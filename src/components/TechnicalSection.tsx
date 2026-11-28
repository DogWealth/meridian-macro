"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Layers,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Scale,
  SkipForward,
} from "lucide-react";
import type {
  DailyBriefing,
  MultiTimeframeMarketStudy,
  StructureEvent,
  TechnicalBias,
  TimeframeKey,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";
import { formatPrice } from "@/lib/structure-engine";
import { StructureChart } from "./StructureChart";
import { OrderflowLab } from "./OrderflowLab";

interface TechnicalSectionProps {
  briefing: DailyBriefing | null;
  mtfStudies: MultiTimeframeMarketStudy[];
  mtfFetchedAt: string | null;
  loading: boolean;
  onRefreshMtf: () => void;
}

type MainView = "mtf_study" | "orderflow_lab";
type ChartWorkMode = "explore" | "replay_quiz";
type LensTab = "essence" | "pa" | "ict" | "orderflow";

const TF_ORDER: TimeframeKey[] = ["1W", "1D", "1H", "15m"];

const BIAS_BADGE: Record<TechnicalBias, { label: string; cls: string }> = {
  bullish: { label: "偏多结构", cls: "bg-brand-wash text-brand" },
  neutral: { label: "区间平衡", cls: "bg-inset text-muted" },
  bearish: { label: "偏空结构", cls: "bg-danger-wash text-danger" },
};

const ZONE_LABEL: Record<"premium" | "equilibrium" | "discount", string> = {
  premium: "溢价区（上半箱体）",
  equilibrium: "中轴平衡区",
  discount: "折价区（下半箱体）",
};

type BlindPickOption = "continuation" | "rejection" | "range";

const BLIND_PICK_LABEL: Record<BlindPickOption, string> = {
  continuation: "A. 顺着信号方向延续",
  rejection: "B. 假信号 / 反向收回反转",
  range: "C. 区间震荡整理，等待二次确认",
};

interface LockedFirstAnswer {
  pick: BlindPickOption;
  invalidationNote: string;
  tradeSide: "long" | "short";
  riskBudgetPct: number;
  entryPrice: number | null;
  stopPrice: number | null;
  oneWayCostBps: number;
  suggestedPositionPct: number | null;
  plannedStopLossPct: number | null;
  plannedCostDragPct: number | null;
}

interface ReplayStopSimulation {
  status: "no_stop_set" | "not_triggered" | "intrabar_stop" | "gap_through";
  hitBarTime: string | null;
  fillPrice: number | null;
  plannedBudgetLossPct: number | null;
  simulatedAccountLossPct: number | null;
  simulatedCostDragPct: number | null;
  gapExtraLossPct: number | null;
}

function formatPct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function TechnicalSection({
  briefing,
  mtfStudies,
  mtfFetchedAt,
  loading,
  onRefreshMtf,
}: TechnicalSectionProps) {
  const [mainView, setMainView] = useState<MainView>("mtf_study");
  const [showEssenceGuide, setShowEssenceGuide] = useState<boolean>(false);

  // Instrument & Timeframe state
  const [selectedSymbol, setSelectedSymbol] = useState<string>("SPY");
  const [selectedTf, setSelectedTf] = useState<TimeframeKey>("1H");
  const [chartMode, setChartMode] = useState<ChartWorkMode>("explore");
  const [activeLens, setActiveLens] = useState<LensTab>("essence");

  // Chart overlays
  const [showStructure, setShowStructure] = useState(true);
  const [showIctLiquidity, setShowIctLiquidity] = useState(true);
  const [showRangeLevels, setShowRangeLevels] = useState(true);
  const [showEma20, setShowEma20] = useState(false);

  // Selected structure event on chart
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  // Bar-by-bar blind replay quiz state
  const [replayCursor, setReplayCursor] = useState<number | null>(null);
  const [userPick, setUserPick] = useState<BlindPickOption | null>(null);
  const [userInvalidationNote, setUserInvalidationNote] = useState<string>("");
  const [lockedAnswer, setLockedAnswer] = useState<LockedFirstAnswer | null>(
    null
  );
  const [spotlightExpanded, setSpotlightExpanded] = useState<boolean>(true);

  // Pre-reveal position sizing, invalidation & cost discipline bar state
  const [disciplineBarOpen, setDisciplineBarOpen] = useState<boolean>(false);
  const [tradeSide, setTradeSide] = useState<"long" | "short">("long");
  const [riskBudgetPct, setRiskBudgetPct] = useState<number>(1.0);
  const [stopLossPriceInput, setStopLossPriceInput] = useState<string>("");
  const [oneWayCostBps, setOneWayCostBps] = useState<number>(8);

  const activeStudy = useMemo(() => {
    if (mtfStudies.length === 0) return null;
    return (
      mtfStudies.find((s) => s.symbol === selectedSymbol) ?? mtfStudies[0]
    );
  }, [mtfStudies, selectedSymbol]);

  const activeTfAnalysis = useMemo(() => {
    if (!activeStudy) return null;
    return (
      activeStudy.timeframes[selectedTf] ??
      activeStudy.timeframes["1H"] ??
      activeStudy.timeframes["1D"] ??
      activeStudy.timeframes["15m"] ??
      activeStudy.timeframes["1W"] ??
      null
    );
  }, [activeStudy, selectedTf]);

  // Reset event selection & replay state when switching symbol or timeframe
  useEffect(() => {
    if (!activeTfAnalysis) return;
    const latestEv =
      activeTfAnalysis.events[activeTfAnalysis.events.length - 1] ?? null;
    setSelectedEventId(latestEv?.id ?? null);
    if (chartMode === "replay_quiz" && activeStudy?.replayCase) {
      if (activeStudy.replayCase.timeframe === activeTfAnalysis.timeframe) {
        setReplayCursor(activeStudy.replayCase.freezeIdx);
        setUserPick(null);
        setUserInvalidationNote("");
        setStopLossPriceInput("");
        setLockedAnswer(null);
      } else {
        setChartMode("explore");
        setReplayCursor(null);
        setLockedAnswer(null);
      }
    }
  }, [activeStudy, activeTfAnalysis, chartMode]);

  const handleEnterReplayQuiz = useCallback(() => {
    if (!activeStudy?.replayCase) return;
    setSelectedTf(activeStudy.replayCase.timeframe);
    setChartMode("replay_quiz");
    setReplayCursor(activeStudy.replayCase.freezeIdx);
    setSelectedEventId(activeStudy.replayCase.targetEventId);
    setUserPick(null);
    setUserInvalidationNote("");
    setStopLossPriceInput("");
    setLockedAnswer(null);
  }, [activeStudy]);

  const handleSelectEvent = useCallback((ev: StructureEvent) => {
    setSelectedEventId(ev.id);
  }, []);

  const selectedEvent = useMemo(() => {
    if (!activeTfAnalysis) return null;
    const maxVisible =
      chartMode === "replay_quiz" && replayCursor !== null
        ? replayCursor
        : activeTfAnalysis.bars.length - 1;
    const eligible = activeTfAnalysis.events.filter(
      (e) => e.confirmedIdx <= maxVisible
    );
    return (
      eligible.find((e) => e.id === selectedEventId) ??
      eligible[eligible.length - 1] ??
      null
    );
  }, [activeTfAnalysis, selectedEventId, chartMode, replayCursor]);

  const replayCase = activeStudy?.replayCase ?? null;
  const replayFinished =
    chartMode === "replay_quiz" &&
    replayCase !== null &&
    replayCursor !== null &&
    replayCursor >= replayCase.revealEndIdx;

  // Deterministic pre-reveal position sizing, stop-out loss & friction calculation
  const freezeBarClose = useMemo(() => {
    if (!activeTfAnalysis || !replayCase) return null;
    const bar = activeTfAnalysis.bars[replayCase.freezeIdx];
    return bar ? bar.close : null;
  }, [activeTfAnalysis, replayCase]);

  const disciplineCalc = useMemo(() => {
    const roundTripCostPct = (Math.max(0, oneWayCostBps) * 2) / 100;
    const cleanRiskPct = Math.max(0.1, Math.min(10, riskBudgetPct || 0.1));
    if (freezeBarClose === null || freezeBarClose <= 0) {
      return {
        entryPrice: null as number | null,
        stopPrice: null as number | null,
        isStopValid: false,
        stopDirectionError: null as string | null,
        rawStopDistancePct: null as number | null,
        roundTripCostPct,
        effectiveStopDistancePct: null as number | null,
        suggestedPositionPct: null as number | null,
        stopOutAccountLossPct: null as number | null,
        costAccountDragPct: null as number | null,
        costShareOfRiskPct: null as number | null,
      };
    }

    const parsedStop = Number(stopLossPriceInput);
    const hasStop =
      stopLossPriceInput.trim() !== "" &&
      Number.isFinite(parsedStop) &&
      parsedStop > 0;

    if (!hasStop) {
      return {
        entryPrice: freezeBarClose,
        stopPrice: null,
        isStopValid: false,
        stopDirectionError: null,
        rawStopDistancePct: null,
        roundTripCostPct,
        effectiveStopDistancePct: null,
        suggestedPositionPct: null,
        stopOutAccountLossPct: null,
        costAccountDragPct: null,
        costShareOfRiskPct: null,
      };
    }

    if (tradeSide === "long" && parsedStop >= freezeBarClose) {
      return {
        entryPrice: freezeBarClose,
        stopPrice: parsedStop,
        isStopValid: false,
        stopDirectionError: `做多止损失效位应低于参考入场价 ${formatPrice(freezeBarClose)}`,
        rawStopDistancePct: null,
        roundTripCostPct,
        effectiveStopDistancePct: null,
        suggestedPositionPct: null,
        stopOutAccountLossPct: null,
        costAccountDragPct: null,
        costShareOfRiskPct: null,
      };
    }
    if (tradeSide === "short" && parsedStop <= freezeBarClose) {
      return {
        entryPrice: freezeBarClose,
        stopPrice: parsedStop,
        isStopValid: false,
        stopDirectionError: `做空止损失效位应高于参考入场价 ${formatPrice(freezeBarClose)}`,
        rawStopDistancePct: null,
        roundTripCostPct,
        effectiveStopDistancePct: null,
        suggestedPositionPct: null,
        stopOutAccountLossPct: null,
        costAccountDragPct: null,
        costShareOfRiskPct: null,
      };
    }

    const rawStopDistancePct =
      (Math.abs(freezeBarClose - parsedStop) / freezeBarClose) * 100;
    const effectiveStopDistancePct = rawStopDistancePct + roundTripCostPct;
    const suggestedPositionPct = Math.min(
      100,
      (cleanRiskPct / effectiveStopDistancePct) * 100
    );
    const stopOutAccountLossPct =
      (suggestedPositionPct * effectiveStopDistancePct) / 100;
    const costAccountDragPct =
      (suggestedPositionPct * roundTripCostPct) / 100;
    const costShareOfRiskPct =
      stopOutAccountLossPct > 0
        ? (costAccountDragPct / stopOutAccountLossPct) * 100
        : 0;

    return {
      entryPrice: freezeBarClose,
      stopPrice: parsedStop,
      isStopValid: true,
      stopDirectionError: null,
      rawStopDistancePct,
      roundTripCostPct,
      effectiveStopDistancePct,
      suggestedPositionPct,
      stopOutAccountLossPct,
      costAccountDragPct,
      costShareOfRiskPct,
    };
  }, [
    freezeBarClose,
    oneWayCostBps,
    riskBudgetPct,
    stopLossPriceInput,
    tradeSide,
  ]);

  const handleLockFirstAnswer = useCallback(() => {
    if (!userPick || disciplineCalc.stopDirectionError) return;
    setLockedAnswer({
      pick: userPick,
      invalidationNote: userInvalidationNote.trim(),
      tradeSide,
      riskBudgetPct,
      entryPrice: disciplineCalc.entryPrice,
      stopPrice: disciplineCalc.isStopValid ? disciplineCalc.stopPrice : null,
      oneWayCostBps,
      suggestedPositionPct: disciplineCalc.isStopValid
        ? disciplineCalc.suggestedPositionPct
        : null,
      plannedStopLossPct: disciplineCalc.isStopValid
        ? disciplineCalc.stopOutAccountLossPct
        : null,
      plannedCostDragPct: disciplineCalc.isStopValid
        ? disciplineCalc.costAccountDragPct
        : null,
    });
  }, [
    disciplineCalc,
    oneWayCostBps,
    riskBudgetPct,
    tradeSide,
    userInvalidationNote,
    userPick,
  ]);

  const handleResetBlindQuiz = useCallback(() => {
    if (!replayCase) return;
    setReplayCursor(replayCase.freezeIdx);
    setUserPick(null);
    setUserInvalidationNote("");
    setStopLossPriceInput("");
    setLockedAnswer(null);
  }, [replayCase]);

  // Honest stop-out simulation strictly over ALREADY REVEALED bars (freezeIdx + 1 .. replayCursor),
  // distinguishing planned stop budget vs simulated fill with opening gap-through detection.
  const replayStopSimulation = useMemo<ReplayStopSimulation>(() => {
    if (
      !lockedAnswer ||
      lockedAnswer.stopPrice === null ||
      lockedAnswer.entryPrice === null ||
      lockedAnswer.entryPrice <= 0 ||
      lockedAnswer.suggestedPositionPct === null ||
      lockedAnswer.plannedStopLossPct === null ||
      !activeTfAnalysis ||
      !replayCase ||
      replayCursor === null
    ) {
      return {
        status: "no_stop_set",
        hitBarTime: null,
        fillPrice: null,
        plannedBudgetLossPct: lockedAnswer?.plannedStopLossPct ?? null,
        simulatedAccountLossPct: null,
        simulatedCostDragPct: null,
        gapExtraLossPct: null,
      };
    }

    const revealedMaxIdx = Math.min(
      replayCursor,
      replayCase.revealEndIdx,
      activeTfAnalysis.bars.length - 1
    );
    const stopPrice = lockedAnswer.stopPrice;
    const entryPrice = lockedAnswer.entryPrice;
    const posPct = lockedAnswer.suggestedPositionPct;
    const roundTripCostPct = (Math.max(0, lockedAnswer.oneWayCostBps) * 2) / 100;
    const costDragPct = (posPct * roundTripCostPct) / 100;

    for (let idx = replayCase.freezeIdx + 1; idx <= revealedMaxIdx; idx++) {
      const b = activeTfAnalysis.bars[idx];
      const barTime = new Date(b.time * 1000)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ");

      const isGapThrough =
        lockedAnswer.tradeSide === "long"
          ? b.open < stopPrice
          : b.open > stopPrice;

      if (isGapThrough) {
        const actualRawLossPct =
          (Math.abs(entryPrice - b.open) / entryPrice) * 100;
        const simulatedAccountLossPct =
          (posPct * (actualRawLossPct + roundTripCostPct)) / 100;
        const gapExtraLossPct = Math.max(
          0,
          simulatedAccountLossPct - lockedAnswer.plannedStopLossPct
        );
        return {
          status: "gap_through",
          hitBarTime: barTime,
          fillPrice: b.open,
          plannedBudgetLossPct: lockedAnswer.plannedStopLossPct,
          simulatedAccountLossPct,
          simulatedCostDragPct: costDragPct,
          gapExtraLossPct,
        };
      }

      const isIntrabarHit =
        lockedAnswer.tradeSide === "long"
          ? b.low <= stopPrice
          : b.high >= stopPrice;

      if (isIntrabarHit) {
        return {
          status: "intrabar_stop",
          hitBarTime: barTime,
          fillPrice: stopPrice,
          plannedBudgetLossPct: lockedAnswer.plannedStopLossPct,
          simulatedAccountLossPct: lockedAnswer.plannedStopLossPct,
          simulatedCostDragPct: costDragPct,
          gapExtraLossPct: 0,
        };
      }
    }

    return {
      status: "not_triggered",
      hitBarTime: null,
      fillPrice: null,
      plannedBudgetLossPct: lockedAnswer.plannedStopLossPct,
      simulatedAccountLossPct: 0,
      simulatedCostDragPct: costDragPct,
      gapExtraLossPct: 0,
    };
  }, [activeTfAnalysis, lockedAnswer, replayCase, replayCursor]);

  const revealedBarCount =
    replayCase && replayCursor !== null
      ? Math.max(0, replayCursor - replayCase.freezeIdx)
      : 0;
  const totalRevealBars = replayCase
    ? Math.max(0, replayCase.revealEndIdx - replayCase.freezeIdx)
    : 0;
  const isFirstAnswerLocked = lockedAnswer !== null;

  return (
    <div className="space-y-9">
      {/* Editorial Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            PA 价格行为 × ICT 机构流动性 × 订单流微观本质
            {mtfFetchedAt
              ? ` · 多周期行情同步于 ${formatRelativeTime(mtfFetchedAt)}`
              : ""}
          </div>
          <h1 className="font-editorial mt-2 text-[30px] font-bold leading-[1.2] text-ink sm:text-[40px]">
            盘面技析
          </h1>
          <p className="reading-measure mt-3 text-[16px] leading-[1.75] text-muted">
            告别浅层指标堆砌：用<strong>四级多周期互动 K 线</strong>、<strong>无未来函数规则标注</strong>与<strong>实时盘口/足迹实验室</strong>，看穿不同流派背后的同一个市场本质。
          </p>
        </div>

        {/* Top 2-Mode Switcher + Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-control bg-surface p-1">
            <button
              type="button"
              onClick={() => setMainView("mtf_study")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[14px] font-medium transition ${
                mainView === "mtf_study"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Layers className="h-4 w-4" />
              多周期读图课
            </button>
            <button
              type="button"
              onClick={() => setMainView("orderflow_lab")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[14px] font-medium transition ${
                mainView === "orderflow_lab"
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Activity className="h-4 w-4" />
              实时订单流实验室
            </button>
          </div>

          {mainView === "mtf_study" && (
            <button
              type="button"
              onClick={onRefreshMtf}
              disabled={loading}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink transition hover:bg-inset disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              刷新多周期
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Unified First-Principles Cheat Sheet */}
      <section className="rounded-[10px] border border-rule bg-surface">
        <button
          type="button"
          onClick={() => setShowEssenceGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-inset/60"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-brand" />
            <div>
              <span className="text-[15px] font-semibold text-ink">
                新手必读：PA、ICT、订单流为什么其实在讲同一件事？
              </span>
              <span className="ml-2 hidden text-[13px] text-muted sm:inline">
                （展开查看四问统一本质对照表）
              </span>
            </div>
          </div>
          {showEssenceGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
          )}
        </button>

        {showEssenceGuide && (
          <div className="space-y-4 border-t border-rule px-5 py-5">
            <p className="reading-measure text-[15px] leading-[1.75] text-ink">
              <strong>第一性原理：</strong>
              每笔成交都有等量的买方与卖方。价格短期能推进多远，只取决于<strong>主动市价单有多急着成交 × 对手限价盘口有多厚（以及被吃掉后是补单还是撤单）</strong>。PA 和 ICT 经常是在给同一组 K 线起不同名字；订单流则是把 K 线内部拆开看逐价主动成交与盘口深度。
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px] leading-[1.65]">
                <thead>
                  <tr className="border-b border-rule text-muted">
                    <th className="py-2.5 pr-3 font-semibold">共同核心问题</th>
                    <th className="py-2.5 px-3 font-semibold">PA · 价格行为</th>
                    <th className="py-2.5 px-3 font-semibold">ICT · 机构流动性</th>
                    <th className="py-2.5 pl-3 font-semibold">订单流 · Orderflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule text-ink">
                  <tr>
                    <td className="py-3 pr-3 font-semibold text-brand">
                      1. 为什么盯这里？
                    </td>
                    <td className="py-3 px-3">前高/前低/箱体边界（曾转向处）</td>
                    <td className="py-3 px-3">
                      等高/等低（EQH/EQL）候选流动性池（聚集止损与突破单）
                    </td>
                    <td className="py-3 pl-3">
                      盘口可见的厚限价挂单墙（未触发的止损盘口不可见）
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-semibold text-brand">
                      2. 越过后发生了什么？
                    </td>
                    <td className="py-3 px-3">
                      看收盘：收回区间 = 假突破拒绝；站稳回踩 = 真突破
                    </td>
                    <td className="py-3 px-3">
                      刺穿后迅速收回 = 流动性扫过（Sweep）
                    </td>
                    <td className="py-3 pl-3">
                      主动单放量却推不动 + 对手盘口反复补单 = <strong>吸收（Absorption）</strong>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-semibold text-brand">
                      3. 怎么离开关键位？
                    </td>
                    <td className="py-3 px-3">
                      大实体推进、浅回撤、是否破掉受保护波段点
                    </td>
                    <td className="py-3 px-3">
                      顺势破位 BOS / 反向强力破位 MSS + 留下失衡缺口 FVG
                    </td>
                    <td className="py-3 pl-3">
                      足迹图出现 3× 对角堆叠失衡、Delta 扩张且对手盘口撤单变薄
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-semibold text-brand">
                      4. 局部信号有多重要？
                    </td>
                    <td className="py-3 px-3">
                      周/日线定大区间，1H/15m 找入场与失效位
                    </td>
                    <td className="py-3 px-3">
                      高周期 Premium/Discount 约束低周期；结合活跃时段
                    </td>
                    <td className="py-3 pl-3">
                      脱离高周期关键位置的单根足迹 Delta 没有方向意义
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* ================= VIEW 2: ORDERFLOW LAB ================= */}
      {mainView === "orderflow_lab" && <OrderflowLab />}

      {/* ================= VIEW 1: MULTI-TIMEFRAME STUDY ================= */}
      {mainView === "mtf_study" && (
        <>
          {/* Daily Dual-AI Multi-Timeframe Technical Spotlight */}
          {briefing?.technicalSpotlight && (
            <section className="rounded-[10px] border border-brand/40 bg-surface p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="rounded bg-brand px-2 py-0.5 font-semibold text-on-brand">
                      今日双 AI 盘面深度复盘特写 · {briefing.technicalSpotlight.editionDate}
                    </span>
                    <span className="font-numeric font-medium text-muted">
                      {briefing.technicalSpotlight.name}（{briefing.technicalSpotlight.symbol}）·{" "}
                      {briefing.technicalSpotlight.timeframe} · {briefing.technicalSpotlight.triggerLabel} @{" "}
                      {formatPrice(briefing.technicalSpotlight.triggerPrice)}
                    </span>
                  </div>
                  <h2 className="font-editorial text-[21px] font-bold leading-[1.35] text-ink sm:text-[24px]">
                    {briefing.technicalSpotlight.headline}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const sp = briefing.technicalSpotlight!;
                      setSelectedSymbol(sp.symbol);
                      setSelectedTf(sp.timeframe);
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-[6px] bg-brand-wash px-3 text-[12.5px] font-semibold text-brand hover:bg-brand hover:text-on-brand transition"
                  >
                    切到该标的图谱
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpotlightExpanded((v) => !v)}
                    className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-control bg-paper px-3 text-[12.5px] text-ink hover:bg-inset"
                  >
                    {spotlightExpanded ? "收起复盘" : "展开复盘"}
                  </button>
                </div>
              </div>

              {spotlightExpanded && (
                <div className="space-y-4 border-t border-rule pt-4">
                  <p className="text-[14.5px] leading-[1.7] text-ink">
                    <strong className="text-brand">高周期背景定位：</strong>
                    {briefing.technicalSpotlight.htfContext}
                  </p>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Gemini Side */}
                    <div className="rounded-[8px] border-t-2 border-gemini bg-inset p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-gemini">
                          Gemini · 位置→触发拆解
                        </span>
                        <span className="text-muted">PA × ICT 路径</span>
                      </div>
                      <p className="text-[14.5px] font-semibold text-ink">
                        {briefing.technicalSpotlight.geminiAnalysis.thesis}
                      </p>
                      <p className="text-[13.5px] leading-[1.68] text-ink">
                        {briefing.technicalSpotlight.geminiAnalysis.locationToTrigger}
                      </p>
                      <div className="space-y-1 text-[12.5px] leading-[1.6] text-muted">
                        <div>
                          <strong className="text-brand">延续条件：</strong>
                          {briefing.technicalSpotlight.geminiAnalysis.continuationCondition}
                        </div>
                        <div>
                          <strong className="text-danger">拒绝条件：</strong>
                          {briefing.technicalSpotlight.geminiAnalysis.rejectionCondition}
                        </div>
                        <div className="text-caution">
                          <strong>失效界线：</strong>
                          {briefing.technicalSpotlight.geminiAnalysis.invalidation}
                        </div>
                      </div>
                    </div>

                    {/* GPT Side */}
                    <div className="rounded-[8px] border-t-2 border-gpt bg-inset p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-gpt">
                          GPT-6.2 Sol (Max) · 反证与排雷
                        </span>
                        <span className="text-muted">独立盲审视角</span>
                      </div>
                      <p className="text-[14.5px] font-semibold text-ink">
                        {briefing.technicalSpotlight.gptReview.alternativeThesis}
                      </p>
                      <div className="space-y-1.5 text-[13px] leading-[1.65] text-ink">
                        <div>
                          <strong className="text-gpt">最强反证：</strong>
                          {briefing.technicalSpotlight.gptReview.strongestCounterEvidence}
                        </div>
                        <div className="text-muted">
                          <strong className="text-ink">缺失证据：</strong>
                          {briefing.technicalSpotlight.gptReview.missingEvidence}
                        </div>
                        <div className="text-caution">
                          <strong>失效界线：</strong>
                          {briefing.technicalSpotlight.gptReview.invalidation}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Single Key Divergence */}
                  <div className="rounded-[8px] border border-rule bg-paper p-4 text-[13.5px] leading-[1.68]">
                    <div className="font-semibold text-brand">
                      本期核心盘面分歧：{briefing.technicalSpotlight.keyDivergence.question}
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                      <div>
                        <strong className="text-gemini">Gemini：</strong>
                        {briefing.technicalSpotlight.keyDivergence.geminiSide}
                      </div>
                      <div>
                        <strong className="text-gpt">GPT：</strong>
                        {briefing.technicalSpotlight.keyDivergence.gptSide}
                      </div>
                    </div>
                    <div className="mt-2 border-t border-rule pt-2 text-[13px] text-ink">
                      <strong>决胜收盘验证：</strong>
                      {briefing.technicalSpotlight.keyDivergence.decidingBarCondition}
                    </div>
                  </div>

                  <div className="text-[12px] text-muted">
                    订单流证据边界：{briefing.technicalSpotlight.orderflowRealityNote}
                  </div>
                </div>
              )}
            </section>
          )}

          {loading && mtfStudies.length === 0 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-[8px] bg-inset"
                  />
                ))}
              </div>
              <div className="h-[420px] animate-pulse rounded-[10px] bg-inset" />
            </div>
          ) : !activeStudy || !activeTfAnalysis ? (
            <div className="rounded-[10px] bg-inset p-10 text-center">
              <p className="font-editorial text-[20px] font-semibold text-ink">
                暂时未能拉取到多周期行情数据
              </p>
              <button
                type="button"
                onClick={onRefreshMtf}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand"
              >
                重新拉取多周期数据
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {/* 5-Instrument Selector Strip */}
              <div
                role="group"
                aria-label="选择研究标的"
                className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-5"
              >
                {mtfStudies.map((st) => {
                  const selected = st.symbol === activeStudy.symbol;
                  return (
                    <button
                      key={st.symbol}
                      type="button"
                      onClick={() => {
                        setSelectedSymbol(st.symbol);
                        setChartMode("explore");
                        setReplayCursor(null);
                      }}
                      className={`flex flex-col items-start rounded-[8px] border p-3.5 text-left transition ${
                        selected
                          ? "border-brand bg-brand-wash"
                          : "border-rule bg-surface hover:bg-inset"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-muted">
                          {st.market} · {st.symbol.replace("-USDT-SWAP", "")}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            st.hasOrderflowData
                              ? "bg-brand text-on-brand"
                              : "bg-inset text-muted"
                          }`}
                        >
                          {st.hasOrderflowData ? "含实时订单流" : "四周期结构"}
                        </span>
                      </div>
                      <div className="mt-1 text-[15px] font-semibold text-ink">
                        {st.name}
                      </div>
                      <div className="font-numeric mt-1.5 flex items-baseline gap-2">
                        <span className="text-[19px] font-semibold text-ink">
                          {formatPrice(st.price)}
                        </span>
                        <span
                          className={`text-[12px] font-medium ${
                            (st.change1dPct ?? 0) >= 0
                              ? "text-brand"
                              : "text-danger"
                          }`}
                        >
                          {formatPct(st.change1dPct)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 4-Timeframe Top-Down Matrix Bar */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[13px] font-semibold text-ink">
                    第一步：自上而下四周期联看（先看大周期箱体，再看小周期结构与确认）
                  </div>
                  <div className="text-[12px] text-muted">
                    {activeStudy.orderflowSourceNote}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {TF_ORDER.map((tf) => {
                    const data = activeStudy.timeframes[tf];
                    const selected = activeTfAnalysis.timeframe === tf;
                    const badge = data
                      ? BIAS_BADGE[data.trendBias]
                      : BIAS_BADGE.neutral;
                    return (
                      <button
                        key={tf}
                        type="button"
                        disabled={!data}
                        onClick={() => {
                          setSelectedTf(tf);
                          if (
                            chartMode === "replay_quiz" &&
                            replayCase?.timeframe !== tf
                          ) {
                            setChartMode("explore");
                            setReplayCursor(null);
                          }
                        }}
                        className={`rounded-[8px] border p-3.5 text-left transition disabled:opacity-45 ${
                          selected
                            ? "border-brand bg-surface ring-1 ring-brand/40"
                            : "border-rule bg-inset/50 hover:bg-inset"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-numeric text-[15px] font-bold text-ink">
                            {tf}
                          </span>
                          <span
                            className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="mt-1 text-[12px] font-medium text-brand">
                          {data?.roleTitle ?? "暂无数据"}
                        </div>
                        {data && (
                          <div className="mt-1.5 text-[12px] text-muted">
                            {ZONE_LABEL[data.zoneStatus]} · 识别{" "}
                            <span className="font-numeric font-semibold text-ink">
                              {data.events.length}
                            </span>{" "}
                            个结构点
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Interactive Chart Controls + Mode Toggle */}
              <section className="space-y-4">
                <div className="flex flex-col gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-semibold text-muted">图层开关：</span>
                    {[
                      [
                        "PA 结构 (BOS/MSS)",
                        showStructure,
                        () => setShowStructure((v) => !v),
                      ],
                      [
                        "ICT 流动性/FVG/OB",
                        showIctLiquidity,
                        () => setShowIctLiquidity((v) => !v),
                      ],
                      [
                        "折溢价中轴",
                        showRangeLevels,
                        () => setShowRangeLevels((v) => !v),
                      ],
                      [
                        "辅助 EMA20",
                        showEma20,
                        () => setShowEma20((v) => !v),
                      ],
                    ].map(([label, enabled, toggle]) => (
                      <button
                        key={label as string}
                        type="button"
                        onClick={toggle as () => void}
                        className={`rounded-[5px] border px-2.5 py-1 font-medium transition ${
                          enabled
                            ? "border-brand bg-brand-wash text-brand"
                            : "border-rule bg-paper text-muted hover:text-ink"
                        }`}
                      >
                        {label as string}
                      </button>
                    ))}
                  </div>

                  {/* Explore vs Blind Replay Quiz */}
                  <div className="flex flex-wrap items-center gap-2">
                    {chartMode === "explore" ? (
                      <button
                        type="button"
                        disabled={!replayCase}
                        onClick={handleEnterReplayQuiz}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                      >
                        <Play className="h-3.5 w-3.5" />
                        进入逐根 K 线盲测跟练
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setChartMode("explore");
                          setReplayCursor(null);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-control bg-paper px-3.5 text-[13px] font-medium text-ink hover:bg-inset"
                      >
                        退出盲测 · 看完整图表
                      </button>
                    )}

                    {activeStudy.hasOrderflowData && (
                      <button
                        type="button"
                        onClick={() => setMainView("orderflow_lab")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-brand/50 bg-brand-wash px-3 text-[13px] font-medium text-brand hover:bg-brand hover:text-on-brand transition"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        打开实时盘口与足迹
                      </button>
                    )}
                  </div>
                </div>

                {/* Blind Replay Quiz Panel (Strictly No-Lookahead) */}
                {chartMode === "replay_quiz" && replayCase && replayCursor !== null && (
                  <div className="space-y-4 rounded-[10px] border-2 border-brand/60 bg-brand-wash/60 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-numeric text-[12px] font-semibold text-brand">
                          逐根盲测模式（严格无未来函数 · 先锁首答再揭晓）· 当前进度{" "}
                          {revealedBarCount} / {totalRevealBars} 根
                        </div>
                        <div className="text-[16px] font-semibold text-ink">
                          关键博弈位：{replayCase.keyLevelLabel}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isFirstAnswerLocked ? (
                          <button
                            type="button"
                            onClick={handleLockFirstAnswer}
                            disabled={
                              !userPick || Boolean(disciplineCalc.stopDirectionError)
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            锁定首答并开始揭晓
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setReplayCursor((c) =>
                                c !== null
                                  ? Math.min(replayCase.revealEndIdx, c + 1)
                                  : replayCase.freezeIdx
                              )
                            }
                            disabled={replayFinished}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-45"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                            揭晓下一根 K 线 (+1)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleResetBlindQuiz}
                          className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-control bg-surface px-3 text-[13px] text-ink hover:bg-inset"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          重置开始新盲测
                        </button>
                      </div>
                    </div>

                    <p className="text-[14.5px] leading-[1.7] text-ink">
                      {replayCase.promptQuestion}
                    </p>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {(
                        [
                          [
                            "continuation",
                            "A. 顺着信号方向延续",
                            replayCase.bullishCondition,
                          ],
                          [
                            "rejection",
                            "B. 假信号 / 反向收回反转",
                            replayCase.bearishCondition,
                          ],
                          [
                            "range",
                            "C. 区间震荡整理，等待二次确认",
                            "多空分歧未出清，继续围绕关键位拉锯",
                          ],
                        ] as const
                      ).map(([val, title, desc]) => (
                        <button
                          key={val}
                          type="button"
                          disabled={isFirstAnswerLocked}
                          onClick={() => setUserPick(val)}
                          className={`rounded-[8px] border p-3.5 text-left transition disabled:cursor-not-allowed ${
                            userPick === val
                              ? "border-brand bg-surface ring-1 ring-brand"
                              : isFirstAnswerLocked
                                ? "border-rule bg-surface/40 opacity-60"
                                : "border-rule bg-surface/80 hover:bg-surface"
                          }`}
                        >
                          <div className="text-[13.5px] font-semibold text-ink">
                            {title}
                          </div>
                          <div className="mt-1 text-[12px] leading-[1.55] text-muted">
                            {desc}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        disabled={isFirstAnswerLocked}
                        value={userInvalidationNote}
                        onChange={(e) => setUserInvalidationNote(e.target.value)}
                        placeholder="写一句你的「失效条件」（例如：实体收破哪一价位说明我看错了）…"
                        className="h-10 flex-1 rounded-[6px] border border-control bg-surface px-3 text-[13.5px] text-ink placeholder:text-muted focus:border-brand focus:outline-none disabled:opacity-65"
                      />
                    </div>

                    {!isFirstAnswerLocked && (
                      <div className="text-[12px] text-muted">
                        先在上方选择 A / B / C 方向判断（选填下方仓位与止损位），点击「锁定首答并开始揭晓」后才能逐根推进 K 线；锁定后首答不可篡改，避免事后诸葛亮。
                      </div>
                    )}

                    {/* Lightweight Collapsible Pre-Reveal Discipline Bar: Position Sizing, Invalidation & Trading Cost */}
                    <div className="rounded-[8px] border border-rule bg-surface">
                      <button
                        type="button"
                        onClick={() => setDisciplineBarOpen((v) => !v)}
                        className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-inset/60"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          <Scale className="h-3.5 w-3.5 text-brand" />
                          <span className="font-semibold text-ink">
                            揭晓前置纪律：仓位、失效位与交易成本
                            {isFirstAnswerLocked ? "（已锁定）" : ""}
                          </span>
                          <span className="font-numeric text-[11.5px] text-muted">
                            {disciplineCalc.isStopValid &&
                            disciplineCalc.stopOutAccountLossPct !== null
                              ? `建议仓位 ${disciplineCalc.suggestedPositionPct?.toFixed(1)}% · 计划止损预算 -${disciplineCalc.stopOutAccountLossPct.toFixed(2)}%（不含跳空穿仓）`
                              : `风险预算 ${riskBudgetPct.toFixed(1)}% · 单边成本 ${oneWayCostBps} bps（展开设定止损失效位）`}
                          </span>
                        </div>
                        {disciplineBarOpen ? (
                          <ChevronUp className="h-4 w-4 text-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted" />
                        )}
                      </button>

                      {disciplineBarOpen && (
                        <div className="space-y-3 border-t border-rule px-3.5 py-3 text-[12.5px]">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1">
                              <span className="text-[11.5px] font-medium text-muted">
                                计划方向 & 冻结参考价
                              </span>
                              <div className="flex items-center gap-1.5">
                                <div className="inline-flex rounded-[5px] border border-control bg-paper p-0.5 text-[11.5px]">
                                  {(
                                    [
                                      ["long", "做多"],
                                      ["short", "做空"],
                                    ] as const
                                  ).map(([side, label]) => (
                                    <button
                                      key={side}
                                      type="button"
                                      disabled={isFirstAnswerLocked}
                                      onClick={() => setTradeSide(side)}
                                      className={`rounded-[4px] px-2 py-0.5 font-medium transition disabled:opacity-60 ${
                                        tradeSide === side
                                          ? "bg-brand text-on-brand"
                                          : "text-muted hover:text-ink"
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                                <span className="font-numeric font-semibold text-ink">
                                  {freezeBarClose !== null
                                    ? formatPrice(freezeBarClose)
                                    : "—"}
                                </span>
                              </div>
                            </div>

                            <label className="space-y-1">
                              <div className="flex justify-between text-[11.5px]">
                                <span className="font-medium text-muted">
                                  单笔风险占比预算 (%)
                                </span>
                                <span className="font-numeric font-semibold text-brand">
                                  {riskBudgetPct.toFixed(1)}%
                                </span>
                              </div>
                              <input
                                type="number"
                                disabled={isFirstAnswerLocked}
                                min={0.1}
                                max={10}
                                step={0.25}
                                value={riskBudgetPct}
                                onChange={(e) =>
                                  setRiskBudgetPct(
                                    Math.max(0.1, Number(e.target.value) || 0.5)
                                  )
                                }
                                className="font-numeric h-8 w-full rounded-[5px] border border-control bg-paper px-2.5 text-[12.5px] text-ink disabled:opacity-60"
                              />
                            </label>

                            <label className="space-y-1">
                              <div className="flex items-center justify-between text-[11.5px]">
                                <span className="font-medium text-muted">
                                  止损失效价位
                                </span>
                                {freezeBarClose !== null && !isFirstAnswerLocked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const suggested =
                                        tradeSide === "long"
                                          ? freezeBarClose * 0.985
                                          : freezeBarClose * 1.015;
                                      setStopLossPriceInput(
                                        suggested.toFixed(
                                          freezeBarClose >= 100 ? 2 : 3
                                        )
                                      );
                                    }}
                                    className="text-[11px] font-medium text-brand hover:underline"
                                  >
                                    速填 ±1.5%
                                  </button>
                                )}
                              </div>
                              <input
                                type="number"
                                disabled={isFirstAnswerLocked}
                                step="any"
                                value={stopLossPriceInput}
                                onChange={(e) =>
                                  setStopLossPriceInput(e.target.value)
                                }
                                placeholder={
                                  freezeBarClose !== null
                                    ? `例：${formatPrice(
                                        tradeSide === "long"
                                          ? freezeBarClose * 0.985
                                          : freezeBarClose * 1.015
                                      )}`
                                    : "输入失效价位"
                                }
                                className="font-numeric h-8 w-full rounded-[5px] border border-control bg-paper px-2.5 text-[12.5px] text-ink disabled:opacity-60"
                              />
                            </label>

                            <label className="space-y-1">
                              <div className="flex justify-between text-[11.5px]">
                                <span className="font-medium text-muted">
                                  单边滑点+手续费 (bps)
                                </span>
                                <span className="font-numeric text-muted">
                                  双边 {(oneWayCostBps * 2).toFixed(0)} bps
                                </span>
                              </div>
                              <input
                                type="number"
                                disabled={isFirstAnswerLocked}
                                min={0}
                                max={100}
                                step={1}
                                value={oneWayCostBps}
                                onChange={(e) =>
                                  setOneWayCostBps(
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                className="font-numeric h-8 w-full rounded-[5px] border border-control bg-paper px-2.5 text-[12.5px] text-ink disabled:opacity-60"
                              />
                            </label>
                          </div>

                          {disciplineCalc.stopDirectionError ? (
                            <div className="rounded-[6px] bg-caution-wash px-3 py-2 text-[12px] text-caution">
                              {disciplineCalc.stopDirectionError}
                            </div>
                          ) : disciplineCalc.isStopValid &&
                            disciplineCalc.rawStopDistancePct !== null &&
                            disciplineCalc.suggestedPositionPct !== null &&
                            disciplineCalc.stopOutAccountLossPct !== null &&
                            disciplineCalc.costAccountDragPct !== null &&
                            disciplineCalc.costShareOfRiskPct !== null ? (
                            <div className="grid grid-cols-2 gap-2 rounded-[6px] bg-inset p-3 sm:grid-cols-4 font-numeric">
                              <div>
                                <div className="text-[11px] text-muted">
                                  价格止损距离
                                </div>
                                <div className="font-semibold text-ink">
                                  {disciplineCalc.rawStopDistancePct.toFixed(2)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-muted">
                                  反推最大仓位（无杠杆）
                                </div>
                                <div className="font-semibold text-brand">
                                  {disciplineCalc.suggestedPositionPct.toFixed(1)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-muted">
                                  计划止损预算（无跳空假设）
                                </div>
                                <div className="font-bold text-danger">
                                  -{disciplineCalc.stopOutAccountLossPct.toFixed(2)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-[11px] text-muted">
                                  其中常规双边摩擦
                                </div>
                                <div
                                  className={`font-semibold ${
                                    disciplineCalc.costShareOfRiskPct >= 15
                                      ? "text-caution"
                                      : "text-ink"
                                  }`}
                                >
                                  -{disciplineCalc.costAccountDragPct.toFixed(2)}%（占预算{" "}
                                  {disciplineCalc.costShareOfRiskPct.toFixed(0)}%）
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[12px] text-muted">
                              输入「止损失效价位」后，自动核算含双边滑点/手续费的反推仓位与计划止损预算（注：若后续发生开盘跳空穿仓，实际模拟亏损可能超过计划预算）。
                            </div>
                          )}

                          {riskBudgetPct > 2 && (
                            <div className="rounded-[6px] bg-caution-wash px-3 py-1.5 text-[11.5px] text-caution">
                              纪律提醒：单笔风险预算高于 2% 时，连续 5 次止损就会导致账户回撤超 10%，新手建议控制在 0.5%–1.5%。
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Locked First Answer vs Live Revealed Progression Comparison */}
                    {isFirstAnswerLocked && lockedAnswer && (
                      <div className="grid grid-cols-1 gap-3 rounded-[8px] border border-brand/40 bg-surface p-4 md:grid-cols-2">
                        <div className="space-y-1.5 text-[12.5px]">
                          <div className="flex items-center gap-1.5 font-semibold text-brand">
                            <Lock className="h-3.5 w-3.5" />
                            <span>已锁定首答（揭晓期间不可篡改）</span>
                          </div>
                          <div className="text-ink">
                            方向判断：
                            <strong>{BLIND_PICK_LABEL[lockedAnswer.pick]}</strong>
                          </div>
                          {lockedAnswer.stopPrice !== null &&
                          lockedAnswer.plannedStopLossPct !== null ? (
                            <div className="font-numeric text-muted">
                              {lockedAnswer.tradeSide === "long" ? "做多" : "做空"}参考入场{" "}
                              {lockedAnswer.entryPrice !== null
                                ? formatPrice(lockedAnswer.entryPrice)
                                : "—"}{" "}
                              · 止损位 {formatPrice(lockedAnswer.stopPrice)} · 仓位{" "}
                              {lockedAnswer.suggestedPositionPct?.toFixed(1)}% ·{" "}
                              <span className="text-ink">
                                计划止损预算 -
                                {lockedAnswer.plannedStopLossPct.toFixed(2)}%
                              </span>
                            </div>
                          ) : (
                            <div className="text-muted">
                              未预设数字止损价位（仅记录方向判断）
                            </div>
                          )}
                          {lockedAnswer.invalidationNote && (
                            <div className="text-muted">
                              文字失效条件：「{lockedAnswer.invalidationNote}」
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5 border-t border-rule pt-2.5 text-[12.5px] md:border-l md:border-t-0 md:pl-4 md:pt-0">
                          <div className="font-semibold text-ink">
                            后续实盘演进（已揭晓 {revealedBarCount} /{" "}
                            {totalRevealBars} 根）
                          </div>
                          {revealedBarCount === 0 ? (
                            <div className="text-muted">
                              点击右上角「揭晓下一根 K 线 (+1)」逐根验证你的首答与止损执行情况。
                            </div>
                          ) : replayStopSimulation.status === "gap_through" &&
                            replayStopSimulation.fillPrice !== null &&
                            replayStopSimulation.simulatedAccountLossPct !== null &&
                            replayStopSimulation.plannedBudgetLossPct !== null ? (
                            <div className="rounded-[6px] bg-danger-wash px-3 py-2 text-[12px] leading-[1.6] text-danger">
                              <strong>
                                发生开盘跳空穿仓，实际模拟亏损已超过计划止损预算（市价止损无法锁死跳空风险）！
                              </strong>
                              <div className="font-numeric mt-0.5 text-ink">
                                {replayStopSimulation.hitBarTime} 开盘价{" "}
                                {formatPrice(replayStopSimulation.fillPrice)} 直接越过止损{" "}
                                {formatPrice(lockedAnswer.stopPrice!)}：模拟成交损耗{" "}
                                <strong className="text-danger">
                                  -{replayStopSimulation.simulatedAccountLossPct.toFixed(2)}%
                                </strong>{" "}
                                vs 计划止损预算 -
                                {replayStopSimulation.plannedBudgetLossPct.toFixed(2)}%（跳空额外穿仓损耗 +
                                {replayStopSimulation.gapExtraLossPct?.toFixed(2)}%）。
                              </div>
                            </div>
                          ) : replayStopSimulation.status === "intrabar_stop" &&
                            replayStopSimulation.simulatedAccountLossPct !== null &&
                            replayStopSimulation.plannedBudgetLossPct !== null ? (
                            <div className="rounded-[6px] bg-caution-wash px-3 py-2 text-[12px] leading-[1.6] text-caution">
                              <strong>
                                盘中触及止损位（{replayStopSimulation.hitBarTime}）：
                              </strong>
                              按止损价 + 双边摩擦估算模拟成交损耗约{" "}
                              <span className="font-numeric font-bold">
                                -{replayStopSimulation.simulatedAccountLossPct.toFixed(2)}%
                              </span>
                              （对照计划预算 -
                              {replayStopSimulation.plannedBudgetLossPct.toFixed(2)}%；实盘仍受快速滑点影响）。
                            </div>
                          ) : replayStopSimulation.status === "not_triggered" ? (
                            <div className="text-brand">
                              截至当前已揭晓 K 线，尚未触及你锁定的止损价位{" "}
                              <span className="font-numeric font-semibold">
                                {formatPrice(lockedAnswer.stopPrice!)}
                              </span>
                              。
                            </div>
                          ) : (
                            <div className="text-muted">
                              未设定止损价，仅对照 K 线走势检验方向判断。
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {replayFinished && lockedAnswer && (
                      <div className="space-y-3 rounded-[8px] border border-rule bg-surface p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-brand px-2 py-0.5 text-[12px] font-semibold text-on-brand">
                            揭晓复盘
                          </span>
                          <span className="text-[13px] font-medium text-ink">
                            你锁定的首答（{BLIND_PICK_LABEL[lockedAnswer.pick]}）：
                            {lockedAnswer.pick === replayCase.expectedOutcome
                              ? "与后续走势一致！"
                              : "与后续演变不同——重点复盘失效条件为何重要"}
                          </span>
                        </div>
                        <p className="text-[14.5px] leading-[1.7] text-ink">
                          {replayCase.outcomeSummary}
                        </p>
                        <div className="rounded-[6px] bg-caution-wash px-3.5 py-2.5 text-[13.5px] text-caution">
                          <strong>标准失效条件参考：</strong>
                          {replayCase.invalidationRule}
                        </div>

                        {/* Post-Reveal Position & Cost Discipline Review */}
                        <div className="rounded-[6px] border border-rule bg-inset px-3.5 py-2.5 text-[12.5px] leading-[1.65] text-ink space-y-1">
                          <div className="font-semibold text-brand">
                            计划止损预算 vs 模拟成交损耗复盘：
                          </div>
                          {replayStopSimulation.status === "gap_through" &&
                          replayStopSimulation.fillPrice !== null &&
                          replayStopSimulation.simulatedAccountLossPct !== null &&
                          replayStopSimulation.plannedBudgetLossPct !== null ? (
                            <p className="text-danger font-medium">
                              发生开盘跳空穿仓（{replayStopSimulation.hitBarTime} 开盘{" "}
                              <span className="font-numeric">
                                {formatPrice(replayStopSimulation.fillPrice)}
                              </span>
                              ），实际模拟亏损{" "}
                              <span className="font-numeric font-bold">
                                -{replayStopSimulation.simulatedAccountLossPct.toFixed(2)}%
                              </span>{" "}
                              已超过计划止损预算{" "}
                              <span className="font-numeric">
                                -{replayStopSimulation.plannedBudgetLossPct.toFixed(2)}%
                              </span>
                              （市价止损无法锁死跳空风险；重大财报/宏观数据前应主动控仓而非盲信止损单）。
                            </p>
                          ) : replayStopSimulation.status === "intrabar_stop" &&
                            replayStopSimulation.simulatedAccountLossPct !== null ? (
                            <p>
                              后续 K 线在 {replayStopSimulation.hitBarTime} 盘中触及你锁定的止损位{" "}
                              <span className="font-numeric font-semibold">
                                {formatPrice(lockedAnswer.stopPrice!)}
                              </span>
                              ，模拟成交损耗约{" "}
                              <span className="font-numeric font-semibold text-danger">
                                -{replayStopSimulation.simulatedAccountLossPct.toFixed(2)}%
                              </span>
                              （含常规双边成本 -
                              {replayStopSimulation.simulatedCostDragPct?.toFixed(2)}%）。记住：该模拟假设连续成交，遇到极端流动性骤降时实盘滑点仍可能放大。
                            </p>
                          ) : replayStopSimulation.status === "not_triggered" &&
                            lockedAnswer.plannedStopLossPct !== null ? (
                            <p>
                              全部揭晓区间内未触及你锁定的止损位{" "}
                              <span className="font-numeric font-semibold">
                                {formatPrice(lockedAnswer.stopPrice!)}
                              </span>
                              。注意：你设定的计划止损预算（
                              <span className="font-numeric">
                                -{lockedAnswer.plannedStopLossPct.toFixed(2)}%
                              </span>
                              ）仅在连续行情、无大幅跳空时近似成立，不可视为绝对亏损上限。
                            </p>
                          ) : (
                            <p className="text-muted">
                              本次锁定首答未填写数字止损失效位。真实交易中，若揭晓前未算清「计划止损预算 + 双边滑点摩擦 + 隔夜跳空风险」，单次极端反向波动即可抹平多笔盈利。
                            </p>
                          )}
                          {lockedAnswer.invalidationNote && (
                            <div className="text-[12px] text-muted">
                              你锁定的文字失效条件：「{lockedAnswer.invalidationNote}」
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TradingView Lightweight Charts Structure Plot */}
                <StructureChart
                  bars={activeTfAnalysis.bars}
                  events={activeTfAnalysis.events}
                  timeframe={activeTfAnalysis.timeframe}
                  rangeHigh={activeTfAnalysis.rangeHigh}
                  rangeLow={activeTfAnalysis.rangeLow}
                  equilibrium={activeTfAnalysis.equilibrium}
                  visibleEndIdx={
                    chartMode === "replay_quiz" ? replayCursor : null
                  }
                  selectedEventId={selectedEvent?.id ?? null}
                  onSelectEvent={handleSelectEvent}
                  showStructure={showStructure}
                  showIctLiquidity={showIctLiquidity}
                  showRangeLevels={showRangeLevels}
                  showEma20={showEma20}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
                  <span>{activeTfAnalysis.summary}</span>
                  <span>{activeTfAnalysis.dataCoverageNote}</span>
                </div>
              </section>

              {/* Unified 3-School Essence Panel for Selected Event / Study */}
              <section className="space-y-5 border-t border-rule pt-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="text-[12px] font-semibold tracking-wide text-brand">
                      同图三派本质拆解 · 拒绝割裂黑话
                    </div>
                    <h2 className="font-editorial mt-1 text-[23px] font-bold text-ink sm:text-[27px]">
                      {selectedEvent
                        ? selectedEvent.title
                        : activeStudy.unifiedLesson.headline}
                    </h2>
                  </div>

                  {/* Lens Switcher */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["essence", "底层共同本质"],
                        ["pa", "PA 价格行为"],
                        ["ict", "ICT 流动性"],
                        ["orderflow", "订单流视角"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveLens(id)}
                        className={`rounded-[6px] border px-3 py-1.5 text-[13px] font-medium transition ${
                          activeLens === id
                            ? "border-brand bg-brand text-on-brand"
                            : "border-rule bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Focused Reading Card */}
                <article className="rounded-[10px] bg-inset p-6 sm:p-8">
                  <div className="reading-measure space-y-4">
                    {activeLens === "essence" && (
                      <>
                        <div className="text-[13px] font-semibold text-brand">
                          底层微观机制（PA / ICT / 订单流的共同交集）
                        </div>
                        <p className="text-[17px] leading-[1.82] text-ink">
                          {selectedEvent
                            ? selectedEvent.essenceSummary
                            : activeStudy.unifiedLesson.underlyingEssence}
                        </p>
                      </>
                    )}
                    {activeLens === "pa" && (
                      <>
                        <div className="text-[13px] font-semibold text-brand">
                          PA · Price Action 价格行为读法
                        </div>
                        <p className="text-[17px] leading-[1.82] text-ink">
                          {selectedEvent
                            ? selectedEvent.paView
                            : activeStudy.unifiedLesson.paLens}
                        </p>
                      </>
                    )}
                    {activeLens === "ict" && (
                      <>
                        <div className="text-[13px] font-semibold text-brand">
                          ICT · 流动性与失衡读法
                        </div>
                        <p className="text-[17px] leading-[1.82] text-ink">
                          {selectedEvent
                            ? selectedEvent.ictView
                            : activeStudy.unifiedLesson.ictLens}
                        </p>
                      </>
                    )}
                    {activeLens === "orderflow" && (
                      <>
                        <div className="text-[13px] font-semibold text-brand">
                          订单流 · 逐价成交与盘口证据核验
                        </div>
                        <p className="text-[17px] leading-[1.82] text-ink">
                          {selectedEvent
                            ? selectedEvent.orderflowView
                            : activeStudy.unifiedLesson.orderflowLens}
                        </p>
                      </>
                    )}

                    {/* All-3 quick comparison strip underneath */}
                    <div className="grid grid-cols-1 gap-3 border-t border-rule pt-5 md:grid-cols-3">
                      <div className="rounded-[8px] bg-surface p-3.5">
                        <div className="text-[12px] font-semibold text-ink">
                          PA 关注点
                        </div>
                        <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                          {selectedEvent
                            ? selectedEvent.paView
                            : activeStudy.unifiedLesson.paLens}
                        </p>
                      </div>
                      <div className="rounded-[8px] bg-surface p-3.5">
                        <div className="text-[12px] font-semibold text-ink">
                          ICT 关注点
                        </div>
                        <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                          {selectedEvent
                            ? selectedEvent.ictView
                            : activeStudy.unifiedLesson.ictLens}
                        </p>
                      </div>
                      <div className="rounded-[8px] bg-surface p-3.5">
                        <div className="text-[12px] font-semibold text-ink">
                          订单流核验点
                        </div>
                        <p className="mt-1 text-[13px] leading-[1.6] text-muted">
                          {selectedEvent
                            ? selectedEvent.orderflowView
                            : activeStudy.unifiedLesson.orderflowLens}
                        </p>
                      </div>
                    </div>

                    {/* Key levels & Invalidation */}
                    <div className="space-y-3 border-t border-rule pt-4 text-[14.5px] leading-[1.75]">
                      <div>
                        <span className="font-semibold text-muted">
                          多周期关键观察位：
                        </span>
                        <span className="font-numeric text-ink">
                          {activeStudy.unifiedLesson.keyLevels}
                        </span>
                      </div>
                      <div className="rounded-[6px] bg-caution-wash px-4 py-3 text-caution">
                        <span className="font-semibold">失效条件（先定止损边界）：</span>
                        {selectedEvent
                          ? selectedEvent.invalidation
                          : activeStudy.unifiedLesson.invalidation}
                      </div>
                      <p className="text-[13.5px] text-muted">
                        <strong className="text-ink">新手防坑提醒：</strong>
                        {activeStudy.unifiedLesson.commonPitfall}
                      </p>
                    </div>
                  </div>
                </article>
              </section>

              {/* Curated Daily Briefing Archive Snapshot (strictly time-stamped, never mixed with live candles) */}
              {briefing?.technicalAnalysis &&
                briefing.technicalAnalysis.length > 0 && (
                  <details className="rounded-[10px] border border-rule bg-surface px-5 py-4">
                    <summary className="cursor-pointer text-[14px] font-semibold text-ink">
                      展开本期早报（{briefing.editionDate}）冻结日线双 AI 摘要（独立快照，不与上方实时多周期混用）
                    </summary>
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                      {briefing.technicalAnalysis.map((item) => (
                        <div
                          key={item.symbol}
                          className="rounded-[8px] bg-inset p-4 text-[13.5px] leading-[1.65]"
                        >
                          <div className="flex items-center justify-between font-semibold text-ink">
                            <span>
                              {item.name}（{item.symbol}）
                            </span>
                            <span className="font-numeric text-muted">
                              {item.asOfDate} · 收 {item.close.toFixed(2)}
                            </span>
                          </div>
                          <p className="mt-2 text-muted">{item.synthesis}</p>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
