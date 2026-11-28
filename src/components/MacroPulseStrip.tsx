"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  RefreshCw,
  X,
} from "lucide-react";
import type {
  MacroFreshness,
  MacroPulseMetric,
  MacroPulseSnapshot,
} from "@/lib/world-ledger-data";
import { formatRelativeTime } from "@/lib/format";

export interface MacroPulseStripProps {
  onOpenWorldLedger?: () => void;
}

const CORE_ANCHOR_IDS = ["us_real_10y", "us_hy_oas", "usdcny", "wti"] as const;

const FRESHNESS_META: Record<
  MacroFreshness,
  { label: string; shortTag: string; badgeCls: string }
> = {
  live: {
    label: "实时原口径",
    shortTag: "实时",
    badgeCls: "bg-brand-wash text-brand",
  },
  cached: {
    label: "6h 缓存",
    shortTag: "缓存",
    badgeCls: "bg-inset text-muted",
  },
  fallback_reference: {
    label: "参考锚/降级",
    shortTag: "锚/降级",
    badgeCls: "bg-caution-wash text-caution",
  },
};

export function MacroPulseStrip({ onOpenWorldLedger }: MacroPulseStripProps) {
  const [snapshot, setSnapshot] = useState<MacroPulseSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedAll, setExpandedAll] = useState<boolean>(false);
  const [selectedMetric, setSelectedMetric] =
    useState<MacroPulseMetric | null>(null);

  const loadPulse = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const url = forceRefresh
        ? "/api/macro/pulse?refresh=1"
        : "/api/macro/pulse";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        snapshot: MacroPulseSnapshot | null;
        error?: string;
      };
      if (!data.snapshot) {
        throw new Error(data.error || "未能获取慢变量快照");
      }
      setSnapshot(data.snapshot);
      setSelectedMetric((prev) => {
        if (!prev) return null;
        for (const g of data.snapshot!.groups) {
          const found = g.metrics.find((m) => m.id === prev.id);
          if (found) return found;
        }
        return null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "慢变量快照暂时不可达"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPulse(false);
  }, [loadPulse]);

  const { coreAnchors, totalMetricCount } = useMemo(() => {
    if (!snapshot) {
      return { coreAnchors: [] as Array<{ groupTitle: string; metric: MacroPulseMetric }>, totalMetricCount: 14 };
    }
    const allMetrics: Array<{ groupTitle: string; metric: MacroPulseMetric }> = [];
    for (const g of snapshot.groups) {
      for (const m of g.metrics) {
        allMetrics.push({ groupTitle: g.title, metric: m });
      }
    }
    const picked: Array<{ groupTitle: string; metric: MacroPulseMetric }> = [];
    for (const id of CORE_ANCHOR_IDS) {
      const found = allMetrics.find((item) => item.metric.id === id);
      if (found) picked.push(found);
    }
    return {
      coreAnchors: picked,
      totalMetricCount: allMetrics.length || 14,
    };
  }, [snapshot]);

  return (
    <section
      aria-label="世界经济慢变量脉搏"
      className="rounded-[10px] border border-rule bg-surface"
    >
      {/* Broadsheet Masthead Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="font-editorial text-[14px] font-bold tracking-wide text-ink">
            世界经济慢变量脉搏
          </span>
          <span className="rounded bg-inset px-1.5 py-0.5 text-[11px] text-muted">
            低频原口径 · 不拼凑伪温度计
          </span>
          {snapshot && (
            <span className="font-numeric text-[11.5px] text-muted">
              {snapshot.fromCache ? "缓存快照" : "已同步"} ·{" "}
              {formatRelativeTime(snapshot.fetchedAt) || "刚刚"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpandedAll((v) => !v)}
            className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-control bg-paper px-2.5 text-[12px] font-medium text-ink transition hover:bg-inset"
          >
            {expandedAll ? (
              <>
                收起为核心 4 锚
                <ChevronUp className="h-3.5 w-3.5 text-muted" />
              </>
            ) : (
              <>
                展开全部 {totalMetricCount} 项慢变量
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              </>
            )}
          </button>

          {onOpenWorldLedger && (
            <button
              type="button"
              onClick={onOpenWorldLedger}
              className="inline-flex h-7 items-center gap-1 rounded-[5px] bg-brand-wash px-2.5 text-[12px] font-medium text-brand transition hover:bg-brand hover:text-on-brand"
            >
              中美部门账本
              <ArrowRight className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadPulse(true)}
            disabled={loading || refreshing}
            title="强制刷新慢变量数据（忽略 6 小时缓存）"
            className="inline-flex h-7 items-center gap-1 rounded-[5px] border border-rule bg-paper px-2 text-[11.5px] text-muted transition hover:bg-inset hover:text-ink disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">刷新</span>
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-3.5 space-y-3">
        {loading && !snapshot ? (
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-[8px] bg-inset"
              />
            ))}
          </div>
        ) : error && !snapshot ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-caution-wash px-3.5 py-2.5 text-[12.5px] text-caution">
            <span>
              慢变量脉搏暂时无法加载（{error}），已保持诚实降级不编造数字。
            </span>
            <button
              type="button"
              onClick={() => void loadPulse(true)}
              className="rounded border border-caution/40 px-2.5 py-1 text-[12px] font-medium hover:bg-paper/40"
            >
              重试
            </button>
          </div>
        ) : snapshot ? (
          <>
            {/* Default Slim Mode: 4 Core Anchors (1 per group) */}
            {!expandedAll ? (
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {coreAnchors.map(({ groupTitle, metric }) => {
                  const isSelected = selectedMetric?.id === metric.id;
                  const fresh = FRESHNESS_META[metric.freshness];
                  return (
                    <button
                      key={metric.id}
                      type="button"
                      onClick={() =>
                        setSelectedMetric((prev) =>
                          prev?.id === metric.id ? null : metric
                        )
                      }
                      className={`rounded-[8px] border px-3 py-2.5 text-left transition ${
                        isSelected
                          ? "border-brand bg-brand-wash/70"
                          : "border-rule bg-paper/70 hover:bg-inset/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="truncate font-semibold text-brand">
                          {groupTitle}
                        </span>
                        <span
                          className={`rounded px-1 py-0 text-[9.5px] font-medium ${fresh.badgeCls}`}
                        >
                          {fresh.shortTag}
                        </span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between gap-1.5">
                        <span className="truncate text-[12.5px] font-medium text-ink">
                          {metric.shortLabel}
                        </span>
                        <span
                          className={`font-numeric shrink-0 text-[14px] font-bold ${
                            metric.value === null ? "text-caution" : "text-ink"
                          }`}
                        >
                          {metric.displayValue}
                        </span>
                      </div>
                      <div className="font-numeric mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-muted">
                        <span className="truncate">
                          {metric.frequency} · {metric.asOfDate}
                        </span>
                        {metric.deltaDisplay && (
                          <span className="shrink-0">{metric.deltaDisplay}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Expanded Full Mode: All 4 Groups / 14 Metrics */
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {snapshot.groups.map((group) => (
                  <div
                    key={group.id}
                    className="rounded-[8px] border border-rule bg-paper/70 p-3 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-rule/70 pb-1.5">
                      <span className="text-[12px] font-semibold tracking-wide text-brand">
                        {group.title}
                      </span>
                      <span className="truncate text-[10.5px] text-muted">
                        {group.subtitle}
                      </span>
                    </div>

                    <div className="divide-y divide-rule/50">
                      {group.metrics.map((metric) => {
                        const isSelected = selectedMetric?.id === metric.id;
                        const fresh = FRESHNESS_META[metric.freshness];
                        return (
                          <button
                            key={metric.id}
                            type="button"
                            onClick={() =>
                              setSelectedMetric((prev) =>
                                prev?.id === metric.id ? null : metric
                              )
                            }
                            className={`flex w-full items-center justify-between gap-2 py-1.5 text-left transition rounded px-1 -mx-1 ${
                              isSelected
                                ? "bg-brand-wash/80"
                                : "hover:bg-inset/80"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[12px] font-medium text-ink">
                                {metric.shortLabel}
                              </div>
                              <div className="font-numeric flex items-center gap-1.5 text-[10.5px] text-muted">
                                <span>{metric.frequency}</span>
                                <span>·</span>
                                <span className="truncate">{metric.asOfDate}</span>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div
                                className={`font-numeric text-[13px] font-semibold ${
                                  metric.value === null
                                    ? "text-caution"
                                    : "text-ink"
                                }`}
                              >
                                {metric.displayValue}
                              </div>
                              <div className="flex items-center justify-end gap-1 text-[10px]">
                                {metric.deltaDisplay && (
                                  <span className="font-numeric text-muted">
                                    {metric.deltaDisplay}
                                  </span>
                                )}
                                <span
                                  className={`rounded px-1 py-0 text-[9.5px] font-medium ${fresh.badgeCls}`}
                                >
                                  {fresh.shortTag}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inline Verifiable Metric Detail Drawer */}
            {selectedMetric && (
              <div className="rounded-[8px] border border-brand/40 bg-inset p-4 text-[13px] leading-[1.65]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink text-[14px]">
                        {selectedMetric.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          FRESHNESS_META[selectedMetric.freshness].badgeCls
                        }`}
                      >
                        {FRESHNESS_META[selectedMetric.freshness].label}
                      </span>
                      <span className="font-numeric text-[11.5px] text-muted">
                        代码：{selectedMetric.sourceCode} · 频率：
                        {selectedMetric.frequency} · 截至：
                        {selectedMetric.asOfDate}
                      </span>
                    </div>
                    <div className="font-numeric text-[12px] text-muted">
                      当前读数：
                      <strong className="text-ink">
                        {selectedMetric.displayValue}
                      </strong>{" "}
                      （单位：{selectedMetric.unit}
                      {selectedMetric.deltaDisplay
                        ? ` · ${selectedMetric.deltaDisplay}`
                        : ""}
                      ）
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMetric(null)}
                    aria-label="关闭指标详情"
                    className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2.5 border-t border-rule pt-2.5 md:grid-cols-2">
                  <div>
                    <span className="font-semibold text-brand">原口径定义：</span>
                    <span className="text-ink">{selectedMetric.methodology}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-brand">慢变量作用：</span>
                    <span className="text-ink">{selectedMetric.macroRole}</span>
                  </div>
                </div>

                {selectedMetric.unverifiableReason && (
                  <div className="mt-2.5 rounded-[6px] bg-caution-wash px-3 py-2 text-[12px] text-caution">
                    <strong>数据诚实说明：</strong>
                    {selectedMetric.unverifiableReason}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-2.5 text-[12px]">
                  <span className="text-muted">
                    官方/公开数据来源：{selectedMetric.sourceName}
                  </span>
                  <div className="flex items-center gap-3">
                    <a
                      href={selectedMetric.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                    >
                      打开原始溯源页面核验
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {onOpenWorldLedger && (
                      <button
                        type="button"
                        onClick={onOpenWorldLedger}
                        className="inline-flex items-center gap-1 font-medium text-ink hover:text-brand"
                      >
                        在部门账本中追踪传导
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span>
                点击任意指标查看原口径、单位、频率与官方溯源链接。
                {expandedAll ? snapshot.editorialNote : ""}
              </span>
              {!expandedAll && (
                <span>默认展示每组 1 个核心锚，点击右上按钮可展开全部 {totalMetricCount} 项</span>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
