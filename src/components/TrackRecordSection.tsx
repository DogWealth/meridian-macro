"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  ExternalLink,
  HelpCircle,
  History,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { DailyBriefing } from "@/lib/types";
import type {
  ManualVerificationInput,
  TrackRecordVerdict,
} from "@/lib/macro-verifier";
import type {
  MistakeCategory,
  TrackRecordDataset,
  TrackRecordItem,
  TrackRecordVerifierKind,
} from "@/lib/track-record-store";
import type { CrossNavigationTarget } from "./PrimerSection";

export interface TrackRecordSectionProps {
  briefings: DailyBriefing[];
  onJumpToTarget: (target: CrossNavigationTarget) => void;
  onNotify?: (message: string) => void;
  onStatsChange?: (stats: {
    total: number;
    pending: number;
    confirmed: number;
    falsified: number;
  }) => void;
}

const VERDICT_META: Record<
  TrackRecordVerdict,
  { label: string; style: string }
> = {
  pending: { label: "待验证", style: "bg-caution-wash text-caution" },
  confirmed: { label: "已证实", style: "bg-brand-wash text-brand" },
  falsified: { label: "已证伪", style: "bg-danger-wash text-danger" },
  premise_untriggered: {
    label: "前提未触发",
    style: "bg-gemini-wash text-gemini",
  },
  insufficient_evidence: {
    label: "证据不足",
    style: "bg-inset text-muted",
  },
};

const MISTAKE_CATEGORIES: MistakeCategory[] = [
  "",
  "基数效应误判",
  "忽略预期差",
  "混淆名义与实际利率",
  "忽略政策反应函数",
  "口径或周期错配",
  "判断成立值得复用",
];

interface ManualDraftState extends Omit<ManualVerificationInput, "status"> {
  status: "" | TrackRecordVerdict;
}

export function TrackRecordSection({
  briefings,
  onJumpToTarget,
  onNotify,
  onStatsChange,
}: TrackRecordSectionProps) {
  const [dataset, setDataset] = useState<TrackRecordDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<"all" | TrackRecordVerdict>(
    "all"
  );
  const [originFilter, setOriginFilter] = useState<
    "all" | "fred" | "briefing_watch" | "user_manual"
  >("all");

  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [savingReflectionId, setSavingReflectionId] = useState<string | null>(
    null
  );
  const [historyOpenMap, setHistoryOpenMap] = useState<Record<string, boolean>>(
    {}
  );
  const [reflectionDrafts, setReflectionDrafts] = useState<
    Record<string, { mistakeCategory: MistakeCategory; lessonLearned: string }>
  >({});

  // New locked hypothesis form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newHypothesis, setNewHypothesis] = useState("");
  const [newPremise, setNewPremise] = useState("");
  const [newCriterion, setNewCriterion] = useState("");
  const [newFalsification, setNewFalsification] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newVerifierKind, setNewVerifierKind] =
    useState<TrackRecordVerifierKind>("fred_us_cpi_dfii10");
  const [newExpectedDir, setNewExpectedDir] = useState<"down" | "up">("down");
  const [newTargetMonth, setNewTargetMonth] = useState("");
  const [newEventDate, setNewEventDate] = useState("");

  // Structured manual verification drawer per record (status starts empty for pending!)
  const [manualOpenId, setManualOpenId] = useState<string | null>(null);
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualDraft, setManualDraft] = useState<ManualDraftState>({
    status: "",
    sourceName: "中国国家统计局月度 CPI 公告 / 官方发布",
    sourceUrl: "",
    frequencyAndUnit: "月度同比（%）",
    asOfDate: new Date().toISOString().slice(0, 10),
    premiseObserved: "",
    outcomeObserved: "",
    observedMetricLabel: "",
    observedMetricValue: "",
    verdictExplanation: "",
    revisionNote: "",
  });

  const emitStats = useCallback(
    (stats?: TrackRecordDataset["stats"]) => {
      if (!stats || !onStatsChange) return;
      onStatsChange({
        total: stats.total,
        pending: stats.pending,
        confirmed: stats.confirmed,
        falsified: stats.falsified,
      });
    },
    [onStatsChange]
  );

  const handleAuthError = useCallback(
    (msg?: string) => {
      const text =
        msg ||
        "当前为只读模式。请先点击右上角「口令解锁」输入口令，再进行核验或保存。";
      setAuthBanner(text);
      onNotify?.(text);
    },
    [onNotify]
  );

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/track-record", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as TrackRecordDataset;
      setDataset(data);
      emitStats(data.stats);
      const drafts: Record<
        string,
        { mistakeCategory: MistakeCategory; lessonLearned: string }
      > = {};
      for (const r of data.records) {
        drafts[r.id] = {
          mistakeCategory: r.userReflection.mistakeCategory ?? "",
          lessonLearned: r.userReflection.lessonLearned ?? "",
        };
      }
      setReflectionDrafts(drafts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "暂未加载到回访账本"
      );
    } finally {
      setLoading(false);
    }
  }, [emitStats]);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords, briefings.length]);

  const filteredRecords = useMemo(() => {
    if (!dataset) return [];
    return dataset.records.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (originFilter === "fred") {
        return r.verifier.kind === "fred_us_cpi_dfii10";
      }
      if (originFilter !== "all" && r.origin !== originFilter) return false;
      return true;
    });
  }, [dataset, statusFilter, originFilter]);

  const handleRunLiveVerify = async (
    record: TrackRecordItem,
    forceRefresh = false
  ) => {
    setVerifyingId(record.id);
    setAuthBanner(null);
    try {
      const res = await fetch("/api/track-record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          id: record.id,
          forceRefresh,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        record?: TrackRecordItem;
        stats?: TrackRecordDataset["stats"];
        error?: string;
      };
      if (res.status === 401) {
        handleAuthError(data.error);
        return;
      }
      if (!res.ok || !data.record) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setDataset((prev) =>
        prev
          ? {
              ...prev,
              stats: data.stats ?? prev.stats,
              records: prev.records.map((item) =>
                item.id === data.record!.id ? data.record! : item
              ),
            }
          : prev
      );
      if (data.stats) emitStats(data.stats);
      onNotify?.(
        `核验完成：${VERDICT_META[data.record.status].label}（截至 ${data.record.verification?.asOfDate ?? "最新"}）`
      );
    } catch (err) {
      onNotify?.(
        `核验失败：${err instanceof Error ? err.message : "网络或服务异常"}`
      );
    } finally {
      setVerifyingId(null);
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBanner(null);
    if (
      !newTitle.trim() ||
      !newHypothesis.trim() ||
      !newPremise.trim() ||
      !newCriterion.trim()
    ) {
      onNotify?.("请填写完整的标题、核心假设、触发前提与判据");
      return;
    }
    if (
      newVerifierKind === "fred_us_cpi_dfii10" &&
      (!newTargetMonth.trim() || !newEventDate.trim())
    ) {
      onNotify?.(
        "使用 FRED 自动核验时，需填写目标 CPI 月份（如 2026-11）和官方发布日（如 2026-12-10）"
      );
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/track-record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          hypothesis: newHypothesis,
          premise: newPremise,
          criterion: newCriterion,
          falsificationRule: newFalsification,
          dueDate: newDueDate || newEventDate || "下一次官方数据发布窗口",
          verifierKind: newVerifierKind,
          expectedDirection: newExpectedDir,
          targetMonth: newTargetMonth || undefined,
          eventDate: newEventDate || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        record?: TrackRecordItem;
        stats?: TrackRecordDataset["stats"];
        error?: string;
      };
      if (res.status === 401) {
        handleAuthError(data.error);
        return;
      }
      if (!res.ok || !data.record) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setDataset((prev) =>
        prev
          ? {
              ...prev,
              stats: data.stats ?? prev.stats,
              records: [data.record!, ...prev.records],
            }
          : prev
      );
      if (data.stats) emitStats(data.stats);
      setReflectionDrafts((prev) => ({
        ...prev,
        [data.record!.id]: { mistakeCategory: "", lessonLearned: "" },
      }));
      setNewTitle("");
      setNewHypothesis("");
      setNewPremise("");
      setNewCriterion("");
      setNewFalsification("");
      setNewDueDate("");
      setNewTargetMonth("");
      setNewEventDate("");
      setShowCreateForm(false);
      onNotify?.("判断已锁定并写入回访账本");
    } catch (err) {
      onNotify?.(
        `创建失败：${err instanceof Error ? err.message : "请求失败"}`
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSaveReflection = async (id: string) => {
    const draft = reflectionDrafts[id];
    if (!draft) return;
    setSavingReflectionId(id);
    setAuthBanner(null);
    try {
      const res = await fetch("/api/track-record", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          mistakeCategory: draft.mistakeCategory,
          lessonLearned: draft.lessonLearned,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        record?: TrackRecordItem;
        error?: string;
      };
      if (res.status === 401) {
        handleAuthError(data.error);
        return;
      }
      if (!res.ok || !data.record) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setDataset((prev) =>
        prev
          ? {
              ...prev,
              records: prev.records.map((r) =>
                r.id === data.record!.id ? data.record! : r
              ),
            }
          : prev
      );
      onNotify?.("复盘笔记已保存");
    } catch (err) {
      onNotify?.(
        `保存反思失败：${err instanceof Error ? err.message : "请求失败"}`
      );
    } finally {
      setSavingReflectionId(null);
    }
  };

  const handleSubmitManualVerify = async (id: string) => {
    setManualError(null);
    setAuthBanner(null);
    if (!manualDraft.status) {
      setManualError("请先选择本次核验结论");
      return;
    }
    if (
      !manualDraft.premiseObserved.trim() ||
      !manualDraft.outcomeObserved.trim()
    ) {
      setManualError("请补全前提事实与实际结果记录");
      return;
    }
    if (
      manualDraft.status === "confirmed" ||
      manualDraft.status === "falsified"
    ) {
      const hasValidUrl = Boolean(
        manualDraft.sourceUrl &&
          /^https?:\/\/\S+/i.test(manualDraft.sourceUrl.trim())
      );
      const hasDetailedSummary =
        manualDraft.verdictExplanation.trim().length >= 8;
      if (!hasValidUrl && !hasDetailedSummary) {
        setManualError(
          "选择「已证实」或「已证伪」时，请附上官方原文链接，或写明不少于 8 字的核对说明"
        );
        return;
      }
    }

    setManualSubmitting(true);
    try {
      const payload: ManualVerificationInput = {
        ...manualDraft,
        status: manualDraft.status,
      };
      const res = await fetch("/api/track-record", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          manualVerification: payload,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        record?: TrackRecordItem;
        stats?: TrackRecordDataset["stats"];
        error?: string;
      };
      if (res.status === 401) {
        handleAuthError(data.error);
        return;
      }
      if (!res.ok || !data.record) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setDataset((prev) =>
        prev
          ? {
              ...prev,
              stats: data.stats ?? prev.stats,
              records: prev.records.map((r) =>
                r.id === data.record!.id ? data.record! : r
              ),
            }
          : prev
      );
      if (data.stats) emitStats(data.stats);
      setManualOpenId(null);
      onNotify?.(
        `核对结果已记录：${VERDICT_META[data.record.status].label}`
      );
    } catch (err) {
      setManualError(err instanceof Error ? err.message : "保存核对失败");
    } finally {
      setManualSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1000px] space-y-8">
      {/* Read-Only / 401 Auth Prompt Banner */}
      {authBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-caution/40 bg-caution-wash px-4 py-3 text-[14px] text-caution">
          <div className="flex items-center gap-2 font-medium">
            <Lock className="h-4 w-4 shrink-0" />
            <span>{authBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setAuthBanner(null)}
            className="text-[12px] font-semibold underline underline-offset-4"
          >
            知道了
          </button>
        </div>
      )}

      {/* Masthead */}
      <header className="border-b border-rule pb-7">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-brand" />
            <span className="font-medium text-brand">
              观点到期核验与复盘账本
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void fetchRecords()}
              disabled={loading}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-brand hover:underline underline-offset-4 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>刷新账本</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              <span>{showCreateForm ? "收起表单" : "锁定个人判断"}</span>
            </button>
          </div>
        </div>

        <h1 className="font-editorial mt-3 text-[28px] font-bold leading-[1.22] text-ink sm:text-[38px]">
          观点回访与错题账本
        </h1>
        <p className="reading-measure mt-3 text-[16px] leading-[1.78] text-muted">
          把每日研报的观察清单与你的个人判断提前<strong>锁死原话并写明复查窗口</strong>。到期后对照 FRED 或官方发布原件逐项核验，留存每次历史记录，避免事后改口。
        </p>

        {/* Stats Strip */}
        {dataset && (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t-2 border-brand pt-5 sm:grid-cols-6">
            {[
              { label: "全部锁定", val: dataset.stats.total, cls: "text-ink" },
              {
                label: "待验证",
                val: dataset.stats.pending,
                cls: "text-caution",
              },
              {
                label: "已证实",
                val: dataset.stats.confirmed,
                cls: "text-brand",
              },
              {
                label: "已证伪",
                val: dataset.stats.falsified,
                cls: "text-danger",
              },
              {
                label: "前提未触发",
                val: dataset.stats.premiseUntriggered,
                cls: "text-gemini",
              },
              {
                label: "证据不足",
                val: dataset.stats.insufficientEvidence,
                cls: "text-muted",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-[8px] border border-rule bg-surface px-3.5 py-3"
              >
                <div className="text-[12px] text-muted">{s.label}</div>
                <div
                  className={`font-numeric mt-0.5 text-[24px] font-semibold ${s.cls}`}
                >
                  {s.val}
                </div>
              </div>
            ))}
          </div>
        )}
      </header>

      {/* New Locked Hypothesis Form */}
      {showCreateForm && (
        <form
          onSubmit={(e) => void handleCreateRecord(e)}
          className="space-y-4 rounded-[10px] border border-brand/40 bg-surface p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Lock className="h-4 w-4 text-brand" />
              <span>记录新判断（提交后原话锁定）</span>
            </div>
            <span className="text-[12px] text-muted">
              支持 FRED 自动核验，也可手动对照官方公告入账
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="block text-[13px] font-medium text-ink">
                判断标题 *
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="例如：若美国 2026-11 CPI 同比放缓，2026-12-10 发布日 DFII10 是否回落？"
                className="mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink">
                核验方式
              </label>
              <select
                value={newVerifierKind}
                onChange={(e) =>
                  setNewVerifierKind(e.target.value as TrackRecordVerifierKind)
                }
                className="mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink"
              >
                <option value="fred_us_cpi_dfii10">
                  FRED 自动核验（美国 CPI 与 10 年期实际利率）
                </option>
                <option value="cn_nbs_cpi_manual">
                  中国国家统计局 CPI（对照官方公告核对）
                </option>
                <option value="manual_rule">
                  其他官方指标（手动核对）
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink">
                计划复查窗口
              </label>
              <input
                type="text"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                placeholder="例如：2026-12-10 CPI 发布日"
                className="mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink"
              />
            </div>

            {newVerifierKind === "fred_us_cpi_dfii10" && (
              <>
                <div>
                  <label className="block text-[13px] font-medium text-ink">
                    预期 DFII10 变化方向
                  </label>
                  <select
                    value={newExpectedDir}
                    onChange={(e) =>
                      setNewExpectedDir(e.target.value as "down" | "up")
                    }
                    className="mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink"
                  >
                    <option value="down">下行（≤ -1 bp）</option>
                    <option value="up">上行（≥ +1 bp）</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[12px] font-medium text-ink">
                      目标 CPI 月份（必填）*
                    </label>
                    <input
                      type="text"
                      required
                      value={newTargetMonth}
                      onChange={(e) => setNewTargetMonth(e.target.value)}
                      placeholder="2026-11"
                      className="font-numeric mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-ink">
                      对应发布日（必填）*
                    </label>
                    <input
                      type="text"
                      required
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      placeholder="2026-12-10"
                      className="font-numeric mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[13px] text-ink"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="md:col-span-2">
              <label className="block text-[13px] font-medium text-ink">
                核心假设（你的原始观点）*
              </label>
              <textarea
                required
                rows={2}
                value={newHypothesis}
                onChange={(e) => setNewHypothesis(e.target.value)}
                placeholder="写清具体逻辑，避免笼统看涨或看跌…"
                className="mt-1.5 w-full rounded-[6px] border border-control bg-paper p-3 text-[14px] text-ink"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink">
                触发前提（未触发则不计错）*
              </label>
              <textarea
                required
                rows={2}
                value={newPremise}
                onChange={(e) => setNewPremise(e.target.value)}
                placeholder="例如：官方 CPI 同比相对上月下降超过 0.02 pp"
                className="mt-1.5 w-full rounded-[6px] border border-control bg-paper p-3 text-[14px] text-ink"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink">
                验证判据（看到什么算对）*
              </label>
              <textarea
                required
                rows={2}
                value={newCriterion}
                onChange={(e) => setNewCriterion(e.target.value)}
                placeholder="例如：发布日 DFII10 相对前交易日下行 ≥ 1 bp"
                className="mt-1.5 w-full rounded-[6px] border border-control bg-paper p-3 text-[14px] text-ink"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[13px] font-medium text-ink">
                证伪条件（出现什么结果即承认判断失误）
              </label>
              <input
                type="text"
                value={newFalsification}
                onChange={(e) => setNewFalsification(e.target.value)}
                placeholder="例如：前提成立但 DFII10 反向走高或走平，则说明忽略了基数效应或名义利率粘性"
                className="mt-1.5 min-h-[40px] w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[40px] rounded-[6px] border border-control px-4 text-[13px] text-muted hover:text-ink"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] bg-brand px-5 text-[13px] font-medium text-on-brand hover:bg-brand-hover disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{creating ? "保存中…" : "锁定并保存"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "全部状态"],
              ["pending", "待验证"],
              ["confirmed", "已证实"],
              ["falsified", "已证伪"],
              ["premise_untriggered", "前提未触发"],
              ["insufficient_evidence", "证据不足"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`min-h-[34px] rounded-[6px] px-3 font-medium transition ${
                statusFilter === id
                  ? "bg-brand-wash text-brand"
                  : "text-muted hover:bg-inset hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              ["all", "全部来源"],
              ["fred", "FRED 自动核验"],
              ["briefing_watch", "研报观察清单"],
              ["user_manual", "个人锁定"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setOriginFilter(id)}
              className={`min-h-[32px] rounded-[6px] px-2.5 text-[12px] font-medium transition ${
                originFilter === id
                  ? "bg-inset text-ink font-semibold"
                  : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading / Error */}
      {loading && !dataset && (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-[10px] bg-inset" />
          <div className="h-44 animate-pulse rounded-[10px] bg-inset" />
        </div>
      )}

      {error && !dataset && (
        <div className="rounded-[10px] border border-danger/30 bg-danger-wash p-6 text-danger">
          {error}
        </div>
      )}

      {/* Records List */}
      {dataset && filteredRecords.length === 0 && (
        <div className="rounded-[10px] bg-inset p-10 text-center text-[15px] text-muted">
          当前筛选条件下暂无回访记录。
        </div>
      )}

      {dataset && filteredRecords.length > 0 && (
        <div className="space-y-6">
          {filteredRecords.map((record) => {
            const meta = VERDICT_META[record.status] ?? VERDICT_META.pending;
            const isFred = record.verifier.kind === "fred_us_cpi_dfii10";
            const isVerifying = verifyingId === record.id;
            const draft = reflectionDrafts[record.id] ?? {
              mistakeCategory: record.userReflection.mistakeCategory ?? "",
              lessonLearned: record.userReflection.lessonLearned ?? "",
            };
            const isManualOpen = manualOpenId === record.id;
            const historyList = record.verificationHistory ?? [];
            const showHistory = Boolean(historyOpenMap[record.id]);

            return (
              <article
                key={record.id}
                id={`track-record:${record.id}`}
                className="scroll-mt-24 rounded-[12px] border border-rule bg-surface p-6 sm:p-7 target:border-brand"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span
                        className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-semibold ${meta.style}`}
                      >
                        {record.status === "confirmed" && (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {record.status === "falsified" && (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {record.status === "pending" && (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {record.status === "premise_untriggered" && (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {record.status === "insufficient_evidence" && (
                          <HelpCircle className="h-3.5 w-3.5" />
                        )}
                        <span>{meta.label}</span>
                      </span>

                      <span className="rounded-[4px] bg-inset px-2 py-0.5 text-muted">
                        {record.origin === "builtin_demo"
                          ? record.verifier.kind === "fred_us_cpi_dfii10"
                            ? "美国 FRED 核验示例"
                            : "中国官方数据示例"
                          : record.origin === "briefing_watch"
                            ? `研报观察清单 · ${record.editionDate ?? ""}`
                            : "个人记录"}
                      </span>

                      <span className="font-numeric text-muted">
                        锁定于 {record.lockedAt.slice(0, 10)}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="text-muted">复查：{record.dueDate}</span>
                    </div>

                    <h2 className="font-editorial mt-2 text-[21px] font-bold leading-[1.35] text-ink sm:text-[23px]">
                      {record.title}
                    </h2>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isFred && (
                      <button
                        type="button"
                        disabled={isVerifying}
                        onClick={() =>
                          void handleRunLiveVerify(
                            record,
                            Boolean(record.verification)
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-50"
                      >
                        <ShieldCheck
                          className={`h-4 w-4 ${isVerifying ? "animate-pulse" : ""}`}
                        />
                        <span>
                          {isVerifying
                            ? "正在获取 FRED 数据…"
                            : record.verification
                              ? "重新拉取 FRED 核验"
                              : "直连 FRED 核验"}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setManualError(null);
                        if (isManualOpen) {
                          setManualOpenId(null);
                        } else {
                          setManualOpenId(record.id);
                          setManualDraft({
                            // NEVER pre-select "confirmed" for pending items!
                            status:
                              record.status === "pending" ? "" : record.status,
                            sourceName: record.verifier.dataSourceLabel,
                            sourceUrl:
                              record.verification?.sourceUrls[0] ??
                              record.verifier.officialLinks?.[0]?.url ??
                              "",
                            frequencyAndUnit:
                              record.verifier.kind === "cn_nbs_cpi_manual"
                                ? "中国国家统计局月度 CPI 同比/环比（%）"
                                : "官方发布口径",
                            asOfDate: new Date().toISOString().slice(0, 10),
                            premiseObserved:
                              record.verification?.premiseObserved ?? "",
                            outcomeObserved:
                              record.verification?.outcomeObserved ?? "",
                            observedMetricLabel:
                              record.verification?.numbers[0]?.label ?? "",
                            observedMetricValue:
                              record.verification?.numbers[0]?.value ?? "",
                            verdictExplanation:
                              record.verification?.verdictExplanation ?? "",
                            revisionNote:
                              record.verification?.revisionNote ?? "",
                          });
                        }
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-[6px] border border-control px-3 text-[13px] font-medium text-ink transition hover:bg-inset"
                    >
                      <span>{isManualOpen ? "收起手动核对" : "手动核对"}</span>
                    </button>
                  </div>
                </div>

                {/* Cross-links back to Briefing or exact Standing Curriculum Chapter */}
                {(record.briefingId || record.chapterKey) && (
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px]">
                    {record.briefingId && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTarget({
                            tab: "briefing",
                            briefingId: record.briefingId,
                            anchorId: "watch",
                          })
                        }
                        className="inline-flex items-center gap-1 font-medium text-brand hover:underline underline-offset-4"
                      >
                        <span>回看对应研报观察清单</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {record.chapterKey && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTarget({
                            tab: "primer",
                            anchorId: `chapter:${record.chapterKey}`,
                          })
                        }
                        className="inline-flex items-center gap-1 font-medium text-muted hover:text-brand hover:underline underline-offset-4"
                      >
                        <span>回看配套课程章</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}

                {/* Original Locked Statement vs Real Verification Side-by-Side */}
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Left: Immutable Locked Statement */}
                  <div className="rounded-[10px] border border-rule bg-paper p-4.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-muted uppercase">
                      <Lock className="h-3.5 w-3.5 text-brand" />
                      <span>原始判断（已锁定）</span>
                    </div>
                    <dl className="mt-3 space-y-2.5 text-[14px] leading-[1.7]">
                      <div>
                        <dt className="text-[12px] font-semibold text-muted">
                          核心假设
                        </dt>
                        <dd className="text-ink">
                          {record.lockedStatement.hypothesis}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-muted">
                          触发前提
                        </dt>
                        <dd className="text-ink">
                          {record.lockedStatement.premise}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-brand">
                          验证判据
                        </dt>
                        <dd className="text-ink">
                          {record.lockedStatement.criterion}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[12px] font-semibold text-caution">
                          证伪规则
                        </dt>
                        <dd className="text-muted">
                          {record.lockedStatement.falsificationRule}
                        </dd>
                      </div>
                      <div className="border-t border-rule pt-2 text-[12px] text-muted">
                        <div>核验源：{record.verifier.dataSourceLabel}</div>
                        {record.verifier.officialLinks &&
                          record.verifier.officialLinks.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-3">
                              {record.verifier.officialLinks.map((lnk, li) => (
                                <a
                                  key={li}
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-brand hover:underline underline-offset-4"
                                >
                                  <span>{lnk.label}</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ))}
                            </div>
                          )}
                      </div>
                    </dl>
                  </div>

                  {/* Right: Real Observed Verification Result + Append-Only History */}
                  <div className="rounded-[10px] border border-rule bg-inset p-4.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-semibold text-brand uppercase">
                        核验数据与结论
                      </span>
                      {record.verification && (
                        <span className="font-numeric text-muted">
                          事件日 {record.verification.asOfDate} ·{" "}
                          {record.verification.cacheMode === "live"
                            ? "实时数据"
                            : record.verification.cacheMode === "cache"
                              ? "近期缓存"
                              : record.verification.cacheMode === "stale_cache"
                                ? "历史缓存"
                                : "手动录入"}
                        </span>
                      )}
                    </div>

                    {!record.verification ? (
                      <div className="mt-4 space-y-2 text-[14px] leading-[1.7] text-muted">
                        <p>尚未执行核验。</p>
                        {isFred ? (
                          <p>
                            点击右上角「直连 FRED 核验」，系统会按对应窗口（
                            <code className="font-numeric text-ink">
                              {record.verifier.targetMonth}
                            </code>
                            ，发布日{" "}
                            <code className="font-numeric text-ink">
                              {record.verifier.eventDate}
                            </code>
                            ）拉取 FRED 官方数据自动复算，并留存核验记录。
                          </p>
                        ) : (
                          <p>
                            该条目对应跨市场或中国官方发布数据，可点击「手动核对」，对照原文录入结果。
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3 text-[14px] leading-[1.7]">
                        {record.verification.numbers.length > 0 && (
                          <div className="space-y-2">
                            {record.verification.numbers.map((num, ni) => (
                              <div
                                key={ni}
                                className="rounded-[6px] border border-rule bg-surface px-3 py-2"
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="text-[12px] text-muted">
                                    {num.label}
                                  </span>
                                  <span className="font-numeric text-[15px] font-semibold text-brand">
                                    {num.value}
                                  </span>
                                </div>
                                {num.note && (
                                  <div className="mt-0.5 text-[12px] text-muted">
                                    {num.note}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div>
                          <span className="font-semibold text-ink">
                            前提核对：
                          </span>
                          <span className="text-ink">
                            {record.verification.premiseObserved}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-ink">
                            结果核对：
                          </span>
                          <span className="text-ink">
                            {record.verification.outcomeObserved}
                          </span>
                        </div>
                        <p className="rounded-[6px] border-l-2 border-brand bg-surface px-3 py-2 text-ink">
                          {record.verification.verdictExplanation}
                        </p>

                        {record.verification.unverifiableReason && (
                          <p className="rounded-[6px] bg-caution-wash px-3 py-2 text-[13px] text-caution">
                            无法核验说明：{record.verification.unverifiableReason}
                          </p>
                        )}

                        <div className="space-y-1 border-t border-rule pt-2 text-[12px] text-muted">
                          <div>
                            来源：{record.verification.source}（
                            {record.verification.frequencyAndUnit}）
                          </div>
                          <div>口径与修订：{record.verification.revisionNote}</div>
                          {record.verification.sourceUrls.length > 0 && (
                            <div className="flex flex-wrap gap-3 pt-1">
                              {record.verification.sourceUrls.map((url, ui) => (
                                <a
                                  key={ui}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-brand hover:underline underline-offset-4"
                                >
                                  <span>官方原件 #{ui + 1}</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Append-Only Verification History */}
                        {historyList.length > 1 && (
                          <div className="border-t border-rule pt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setHistoryOpenMap((prev) => ({
                                  ...prev,
                                  [record.id]: !prev[record.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand hover:underline underline-offset-4"
                            >
                              <History className="h-3.5 w-3.5" />
                              <span>
                                历史核验记录（共 {historyList.length} 次，完整留档）
                              </span>
                              {showHistory ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                            {showHistory && (
                              <div className="mt-2 space-y-2">
                                {[...historyList]
                                  .reverse()
                                  .map((snap, sIdx) => (
                                    <div
                                      key={`${snap.verifiedAt}-${sIdx}`}
                                      className="rounded-[6px] border border-rule bg-paper px-3 py-2 text-[12px]"
                                    >
                                      <div className="font-numeric flex justify-between text-muted">
                                        <span>
                                          #{historyList.length - sIdx} ·{" "}
                                          {snap.verifiedAt.slice(0, 19).replace("T", " ")}
                                        </span>
                                        <span>
                                          {snap.cacheMode === "live"
                                            ? "实时数据"
                                            : snap.cacheMode === "cache"
                                              ? "近期缓存"
                                              : snap.cacheMode === "stale_cache"
                                                ? "历史缓存"
                                                : "手动录入"}
                                        </span>
                                      </div>
                                      <div className="mt-1 text-ink">
                                        {snap.outcomeObserved}
                                      </div>
                                      <div className="mt-0.5 text-muted">
                                        {snap.revisionNote}
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Structured Manual / China NBS CPI Verification Drawer */}
                {isManualOpen && (
                  <div className="mt-4 space-y-3 rounded-[10px] border border-brand/30 bg-paper p-5">
                    <div className="text-[13px] font-semibold text-brand">
                      录入官方数据核对
                    </div>
                    {manualError && (
                      <div className="rounded-[6px] bg-danger-wash px-3 py-2 text-[13px] font-medium text-danger">
                        {manualError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[12px] font-medium text-ink">
                          核验结论（必选）*
                        </label>
                        <select
                          value={manualDraft.status}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              status: e.target.value as
                                | ""
                                | TrackRecordVerdict,
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        >
                          <option value="">请选择核验结论</option>
                          <option value="confirmed">已证实</option>
                          <option value="falsified">已证伪</option>
                          <option value="premise_untriggered">前提未触发</option>
                          <option value="insufficient_evidence">证据不足</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[12px] text-muted">
                          官方发布日期
                        </label>
                        <input
                          type="text"
                          value={manualDraft.asOfDate}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              asOfDate: e.target.value,
                            }))
                          }
                          className="font-numeric mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-muted">
                          官方来源名称
                        </label>
                        <input
                          type="text"
                          value={manualDraft.sourceName}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              sourceName: e.target.value,
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-muted">
                          实测指标名（如：中国 11 月 CPI 同比）
                        </label>
                        <input
                          type="text"
                          value={manualDraft.observedMetricLabel ?? ""}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              observedMetricLabel: e.target.value,
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-muted">
                          实测读数（如：+0.2%）
                        </label>
                        <input
                          type="text"
                          value={manualDraft.observedMetricValue ?? ""}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              observedMetricValue: e.target.value,
                            }))
                          }
                          className="font-numeric mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] text-ink">
                          官方原文链接（证实或证伪时，与下方说明二选一）
                        </label>
                        <input
                          type="url"
                          value={manualDraft.sourceUrl ?? ""}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              sourceUrl: e.target.value,
                            }))
                          }
                          placeholder="https://www.stats.gov.cn/..."
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[12px] text-ink">
                          前提观测事实 *
                        </label>
                        <input
                          type="text"
                          value={manualDraft.premiseObserved}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              premiseObserved: e.target.value,
                            }))
                          }
                          placeholder="写清前提是否触发及对应原始数字"
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[12px] text-ink">
                          市场与结果实测 *
                        </label>
                        <input
                          type="text"
                          value={manualDraft.outcomeObserved}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              outcomeObserved: e.target.value,
                            }))
                          }
                          placeholder="写清对应时间窗口内利率、股市或汇率的实际表现"
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[12px] text-ink">
                          核对说明（不少于 8 字，或填写上方链接）
                        </label>
                        <input
                          type="text"
                          value={manualDraft.verdictExplanation}
                          onChange={(e) =>
                            setManualDraft((p) => ({
                              ...p,
                              verdictExplanation: e.target.value,
                            }))
                          }
                          placeholder="说明为何判为已证实/已证伪/前提未触发，及统计口径修订说明"
                          className="mt-1 min-h-[38px] w-full rounded-[6px] border border-control bg-surface px-2.5 text-[13px] text-ink"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setManualOpenId(null)}
                        className="min-h-[36px] rounded-[6px] border border-control px-3 text-[13px] text-muted"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={manualSubmitting}
                        onClick={() => void handleSubmitManualVerify(record.id)}
                        className="min-h-[36px] rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand hover:bg-brand-hover disabled:opacity-50"
                      >
                        {manualSubmitting ? "入账中..." : "确认核对结果"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Mistake Ledger & Personal Reflection Editor */}
                <div className="mt-5 border-t border-rule pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold text-muted uppercase">
                      归因标签与个人复盘
                    </span>
                    {record.userReflection.updatedAt && (
                      <span className="font-numeric text-muted">
                        上次更新{" "}
                        {record.userReflection.updatedAt
                          .slice(0, 16)
                          .replace("T", " ")}
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-[200px_minmax(0,1fr)_auto]">
                    <select
                      value={draft.mistakeCategory}
                      onChange={(e) =>
                        setReflectionDrafts((prev) => ({
                          ...prev,
                          [record.id]: {
                            ...draft,
                            mistakeCategory: e.target.value as MistakeCategory,
                          },
                        }))
                      }
                      aria-label="错题归因标签"
                      className="min-h-[40px] rounded-[6px] border border-control bg-paper px-2.5 text-[13px] text-ink"
                    >
                      <option value="">选择归因标签（可选）</option>
                      {MISTAKE_CATEGORIES.filter(Boolean).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={draft.lessonLearned}
                      onChange={(e) =>
                        setReflectionDrafts((prev) => ({
                          ...prev,
                          [record.id]: {
                            ...draft,
                            lessonLearned: e.target.value,
                          },
                        }))
                      }
                      placeholder="记下这次复盘留给下一次研究或交易的纪律…"
                      className="min-h-[40px] rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink placeholder:text-muted/70"
                    />

                    <button
                      type="button"
                      disabled={savingReflectionId === record.id}
                      onClick={() => void handleSaveReflection(record.id)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-brand bg-brand-wash px-4 text-[13px] font-medium text-brand transition hover:bg-brand hover:text-on-brand disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>
                        {savingReflectionId === record.id
                          ? "保存中..."
                          : "保存反思"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Post-Verification Cognitive Loop CTA -> Back to Standing Chapter Delayed Transfer Review */}
                {record.chapterKey &&
                  (record.status === "confirmed" ||
                    record.status === "falsified" ||
                    record.status === "premise_untriggered") && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-brand/35 bg-brand-wash/45 px-4 py-3 text-[13px]">
                      <div className="text-ink">
                        <span className="font-semibold text-brand">
                          本次核验已完成（{meta.label}）
                        </span>
                        <span className="ml-2 text-muted">
                          趁结果印象还深，不妨换一组新素材，回到配套章节再测一遍底层逻辑。
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTarget({
                            tab: "primer",
                            anchorId: `chapter:${record.chapterKey}`,
                          })
                        }
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 font-medium text-on-brand transition hover:bg-brand-hover"
                      >
                        <span>
                          回到对应章节做迁移复答
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
