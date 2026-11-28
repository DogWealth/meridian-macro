"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe2,
  Landmark,
  RotateCcw,
  Save,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import {
  ALLOCATION_PRESETS,
  DEFAULT_USD_TO_CNY_RATE,
  convertCurrencyAmount,
  formatCurrencyAmount,
  runHouseholdAllocationEngine,
  type AssetWeights,
  type BaseCurrency,
  type HouseholdAllocationInput,
  type RebalanceMode,
  type RebalancePeriod,
  type StressScenarioResult,
} from "@/lib/allocation-engine";
import {
  WORLD_LEDGER_SECTORS,
  WORLD_LEDGER_SHOCKS,
  type MacroPulseMetric,
  type MacroPulseSnapshot,
} from "@/lib/world-ledger-data";
import { readLocalStorage, writeLocalStorage } from "@/lib/format";

export interface AllocationLabPanelProps {
  defaultSubView?: "household" | "world_ledger";
}

type SubView = "household" | "world_ledger";

const STORAGE_KEY_STATE = "dailydesk:allocation-sandbox-input:v1";
const STORAGE_KEY_CHARTER = "dailydesk:allocation-charter:v1";

interface SavedCharterRecord {
  savedAt: string;
  plainText: string;
  baseCurrency: BaseCurrency;
}

const ASSET_SLIDER_META: Array<{
  key: keyof AssetWeights;
  label: string;
  roleHint: string;
  barCls: string;
}> = [
  {
    key: "usEquityPct",
    label: "美股 / 发达权益",
    roleHint: "长期增长引擎 · 外币敞口主力",
    barCls: "bg-brand",
  },
  {
    key: "cnHkEquityPct",
    label: "A 股 / 港股权益",
    roleHint: "本土/离岸权益 · 估值周期分化",
    barCls: "bg-gemini",
  },
  {
    key: "shortBondPct",
    label: "短债 / 存单 / 定存",
    roleHint: "低久期稳定器（~1.5年）",
    barCls: "bg-control",
  },
  {
    key: "longBondPct",
    label: "长债（高久期利率债）",
    roleHint: "衰退避险垫 · 惧通胀加息（~12年）",
    barCls: "bg-gpt",
  },
  {
    key: "goldPct",
    label: "黄金",
    roleHint: "滞胀与主权信用对冲",
    barCls: "bg-caution",
  },
  {
    key: "cashPct",
    label: "现金 / 货币基金",
    roleHint: "再平衡弹药 · 长期跑输高通胀",
    barCls: "bg-inset border border-control",
  },
];

function formatSignedPct(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

export function AllocationLabPanel({
  defaultSubView = "household",
}: AllocationLabPanelProps) {
  const [subView, setSubView] = useState<SubView>(defaultSubView);

  // Sync subView if parent changes defaultSubView (e.g. clicking "中美部门账本" in MacroPulseStrip)
  useEffect(() => {
    setSubView(defaultSubView);
  }, [defaultSubView]);

  // Household Sandbox State
  const [input, setInput] = useState<HouseholdAllocationInput>(
    ALLOCATION_PRESETS[0].input
  );
  const [activePresetId, setActivePresetId] = useState<string>(
    ALLOCATION_PRESETS[0].id
  );
  const [expandedScenarioIds, setExpandedScenarioIds] = useState<
    Record<string, boolean>
  >({});
  const [copiedCharter, setCopiedCharter] = useState<boolean>(false);
  const [savedCharterMeta, setSavedCharterMeta] =
    useState<SavedCharterRecord | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // World Ledger State (guard against retry loop on upstream error)
  const [selectedShockId, setSelectedShockId] = useState<string>(
    WORLD_LEDGER_SHOCKS[0].id
  );
  const [showAllSectors, setShowAllSectors] = useState<boolean>(true);
  const [pulseSnapshot, setPulseSnapshot] = useState<MacroPulseSnapshot | null>(
    null
  );
  const [pulseLoading, setPulseLoading] = useState<boolean>(false);
  const [pulseAttempted, setPulseAttempted] = useState<boolean>(false);
  const [pulseError, setPulseError] = useState<string | null>(null);
  const [currencySwitchHint, setCurrencySwitchHint] = useState<string | null>(
    null
  );

  // Hydrate saved state / charter from localStorage on client mount
  useEffect(() => {
    const savedInput = readLocalStorage<HouseholdAllocationInput | null>(
      STORAGE_KEY_STATE,
      null
    );
    if (savedInput && typeof savedInput.totalFinancialAssets === "number") {
      setInput({
        ...savedInput,
        usdToCnyRate:
          typeof savedInput.usdToCnyRate === "number" &&
          Number.isFinite(savedInput.usdToCnyRate)
            ? savedInput.usdToCnyRate
            : DEFAULT_USD_TO_CNY_RATE,
      });
      setActivePresetId("custom");
    }
    const savedCharter = readLocalStorage<SavedCharterRecord | null>(
      STORAGE_KEY_CHARTER,
      null
    );
    if (savedCharter?.plainText) {
      setSavedCharterMeta(savedCharter);
    }
  }, []);

  const fetchMacroPulse = useCallback(async (forceRefresh = false) => {
    setPulseAttempted(true);
    setPulseLoading(true);
    setPulseError(null);
    try {
      const url = forceRefresh
        ? "/api/macro/pulse?refresh=1"
        : "/api/macro/pulse";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`慢变量接口返回 HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        snapshot?: MacroPulseSnapshot | null;
        error?: string;
      };
      if (!data?.snapshot) {
        throw new Error(data?.error || "暂未能获取慢变量快照");
      }
      setPulseSnapshot(data.snapshot);
    } catch (err) {
      setPulseError(
        err instanceof Error
          ? err.message
          : "慢变量接口暂时不可达（账本对照功能仍可正常使用）"
      );
    } finally {
      setPulseLoading(false);
    }
  }, []);

  // Load slow-variable macro pulse ONCE when entering world_ledger; never loop on failure
  useEffect(() => {
    if (subView !== "world_ledger" || pulseAttempted) return;
    void fetchMacroPulse(false);
  }, [subView, pulseAttempted, fetchMacroPulse]);

  const result = useMemo(() => runHouseholdAllocationEngine(input), [input]);

  const metricById = useMemo(() => {
    const map = new Map<string, MacroPulseMetric>();
    if (!pulseSnapshot) return map;
    for (const g of pulseSnapshot.groups) {
      for (const m of g.metrics) {
        map.set(m.id, m);
      }
    }
    return map;
  }, [pulseSnapshot]);

  const activeShock = useMemo(
    () =>
      WORLD_LEDGER_SHOCKS.find((s) => s.id === selectedShockId) ??
      WORLD_LEDGER_SHOCKS[0],
    [selectedShockId]
  );

  const updateInput = useCallback(
    (patch: Partial<HouseholdAllocationInput>) => {
      setActivePresetId("custom");
      setInput((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const updateWeight = useCallback((key: keyof AssetWeights, value: number) => {
    setActivePresetId("custom");
    setInput((prev) => ({
      ...prev,
      weights: { ...prev.weights, [key]: Math.max(0, Math.min(100, value)) },
    }));
  }, []);

  const handleNormalizeWeightsTo100 = useCallback(() => {
    const norm = result.balanceSheet.normalizedWeights;
    const rounded: AssetWeights = {
      usEquityPct: Math.round(norm.usEquityPct),
      cnHkEquityPct: Math.round(norm.cnHkEquityPct),
      shortBondPct: Math.round(norm.shortBondPct),
      longBondPct: Math.round(norm.longBondPct),
      goldPct: Math.round(norm.goldPct),
      cashPct: Math.round(norm.cashPct),
    };
    const sum =
      rounded.usEquityPct +
      rounded.cnHkEquityPct +
      rounded.shortBondPct +
      rounded.longBondPct +
      rounded.goldPct +
      rounded.cashPct;
    rounded.cashPct = Math.max(0, rounded.cashPct + (100 - sum));
    setInput((prev) => ({ ...prev, weights: rounded }));
  }, [result.balanceSheet.normalizedWeights]);

  const handleSwitchBaseCurrency = useCallback(
    (nextCurrency: BaseCurrency) => {
      if (nextCurrency === input.baseCurrency) return;
      const rate = input.usdToCnyRate ?? DEFAULT_USD_TO_CNY_RATE;
      const convertedAssets = convertCurrencyAmount(
        input.totalFinancialAssets,
        input.baseCurrency,
        nextCurrency,
        rate
      );
      const convertedMonthly = convertCurrencyAmount(
        input.monthlyEssentialExpense,
        input.baseCurrency,
        nextCurrency,
        rate
      );
      setActivePresetId("custom");
      setInput((prev) => ({
        ...prev,
        baseCurrency: nextCurrency,
        totalFinancialAssets: Math.round(convertedAssets),
        monthlyEssentialExpense: Math.round(convertedMonthly),
        // Preserve nearTermObligationCurrency so real spending currency is never silently corrupted
      }));
      setCurrencySwitchHint(
        `已按参考汇率 ${rate.toFixed(2)} 将总金融资产与月度支出换算为 ${nextCurrency}；1~3 年刚性支出仍保留原结算币种 ${input.nearTermObligationCurrency} 并自动折算预留。`
      );
    },
    [
      input.baseCurrency,
      input.monthlyEssentialExpense,
      input.nearTermObligationCurrency,
      input.totalFinancialAssets,
      input.usdToCnyRate,
    ]
  );

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = ALLOCATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setInput(preset.input);
    setCurrencySwitchHint(null);
  }, []);

  const handleCopyCharter = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(result.disciplineCharter.plainText);
      setCopiedCharter(true);
      setTimeout(() => setCopiedCharter(false), 2000);
    } catch {
      setSaveFeedback("浏览器限制了剪贴板权限，请手动选中复制。");
      setTimeout(() => setSaveFeedback(null), 3000);
    }
  }, [result.disciplineCharter.plainText]);

  const handleSaveToLocal = useCallback(() => {
    writeLocalStorage(STORAGE_KEY_STATE, input);
    const record: SavedCharterRecord = {
      savedAt: new Date().toLocaleString("zh-CN", { hour12: false }),
      plainText: result.disciplineCharter.plainText,
      baseCurrency: input.baseCurrency,
    };
    writeLocalStorage(STORAGE_KEY_CHARTER, record);
    setSavedCharterMeta(record);
    setSaveFeedback("已保存当前参数与再平衡纪律条款至本机浏览器。");
    setTimeout(() => setSaveFeedback(null), 3000);
  }, [input, result.disciplineCharter.plainText]);

  const handleResetDefault = useCallback(() => {
    setActivePresetId(ALLOCATION_PRESETS[0].id);
    setInput(ALLOCATION_PRESETS[0].input);
    setSaveFeedback("已恢复默认平衡家庭沙盘参数。");
    setTimeout(() => setSaveFeedback(null), 2500);
  }, []);

  const toggleScenarioDetails = useCallback((id: string) => {
    setExpandedScenarioIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const ccy = result.input.baseCurrency;
  const bs = result.balanceSheet;

  return (
    <div className="space-y-8">
      {/* Editorial Header & Dual Sub-View Switcher */}
      <header className="flex flex-col gap-4 border-b border-rule pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            家庭资产负债表约束 × 大类资产压力测试 × 中美部门复式记账
          </div>
          <h1 className="font-editorial mt-1.5 text-[28px] font-bold leading-[1.2] text-ink sm:text-[36px]">
            配置沙盘与世界经济账本
          </h1>
          <p className="reading-measure mt-2.5 text-[15px] leading-[1.75] text-muted">
            先从家庭现金流与支出期限守住安全垫，再把宏观看法落回可验证的大类敞口与中美部门资金循环。
          </p>
        </div>

        <div className="inline-flex rounded-[8px] border border-control bg-surface p-1 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSubView("household")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
              subView === "household"
                ? "bg-brand text-on-brand"
                : "text-muted hover:text-ink"
            }`}
          >
            <Scale className="h-4 w-4" />
            家庭资产配置与压力测试
          </button>
          <button
            type="button"
            onClick={() => setSubView("world_ledger")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13.5px] font-medium transition ${
              subView === "world_ledger"
                ? "bg-brand text-on-brand"
                : "text-muted hover:text-ink"
            }`}
          >
            <Globe2 className="h-4 w-4" />
            世界经济运行账本对照
          </button>
        </div>
      </header>

      {/* ==================== SUB-VIEW 1: HOUSEHOLD ALLOCATION SANDBOX ==================== */}
      {subView === "household" && (
        <div className="space-y-8">
          {/* Quick Presets */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink">
                教学情景模板（一键切换典型家庭约束）
              </span>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置默认
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {ALLOCATION_PRESETS.map((preset) => {
                const selected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`rounded-[8px] border p-3.5 text-left transition ${
                      selected
                        ? "border-brand bg-brand-wash"
                        : "border-rule bg-surface hover:bg-inset"
                    }`}
                  >
                    <div className="text-[14px] font-semibold text-ink">
                      {preset.label}
                    </div>
                    <div className="mt-1 text-[12px] leading-[1.55] text-muted">
                      {preset.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 1 & Step 2: Two-Column Input Desk */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Household Balance Sheet & Cashflow Constraints */}
            <section className="lg:col-span-5 rounded-[10px] border border-rule bg-surface p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <div>
                  <div className="text-[11.5px] font-semibold tracking-wide text-brand">
                    第一步 · 先留安全垫，再谈投资
                  </div>
                  <h2 className="font-editorial text-[19px] font-bold text-ink">
                    家庭资产负债与支出期限
                  </h2>
                </div>
                <div className="inline-flex rounded-[6px] border border-control bg-paper p-0.5 text-[12px]">
                  {(["CNY", "USD"] as const).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => handleSwitchBaseCurrency(cur)}
                      className={`rounded-[4px] px-2.5 py-1 font-numeric font-semibold transition ${
                        input.baseCurrency === cur
                          ? "bg-brand text-on-brand"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {cur === "CNY" ? "¥ CNY" : "$ USD"}
                    </button>
                  ))}
                </div>
              </div>

              {currencySwitchHint && (
                <div className="rounded-[6px] bg-brand-wash/70 px-3 py-2 text-[12px] leading-[1.55] text-brand">
                  {currencySwitchHint}
                </div>
              )}

              <div className="space-y-4 text-[13.5px]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block space-y-1.5 sm:col-span-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-ink">
                        总金融资产（{ccy}，不含自住房）
                      </span>
                      <span className="font-numeric font-semibold text-brand">
                        {formatCurrencyAmount(input.totalFinancialAssets, ccy)}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={input.totalFinancialAssets}
                      onChange={(e) =>
                        updateInput({
                          totalFinancialAssets: Number(e.target.value) || 0,
                        })
                      }
                      className="font-numeric h-10 w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink focus:border-brand focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="font-medium text-ink">
                      参考汇率 USD/CNY
                    </span>
                    <input
                      type="number"
                      min={3}
                      max={15}
                      step={0.05}
                      value={input.usdToCnyRate ?? DEFAULT_USD_TO_CNY_RATE}
                      onChange={(e) =>
                        updateInput({
                          usdToCnyRate:
                            Number(e.target.value) || DEFAULT_USD_TO_CNY_RATE,
                        })
                      }
                      className="font-numeric h-10 w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink focus:border-brand focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-ink">
                      月度刚性支出（{ccy}）
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={input.monthlyEssentialExpense}
                      onChange={(e) =>
                        updateInput({
                          monthlyEssentialExpense: Number(e.target.value) || 0,
                        })
                      }
                      className="font-numeric h-10 w-full rounded-[6px] border border-control bg-paper px-3 text-[14px] text-ink focus:border-brand focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-medium text-ink">紧急备用金月数</span>
                      <span className="font-numeric font-semibold text-ink">
                        {input.emergencyMonthsTarget} 个月
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={18}
                      step={1}
                      value={input.emergencyMonthsTarget}
                      onChange={(e) =>
                        updateInput({
                          emergencyMonthsTarget: Number(e.target.value),
                        })
                      }
                      className="mt-2 w-full accent-[var(--dd-brand)]"
                    />
                  </label>
                </div>

                <div className="rounded-[8px] border border-rule bg-inset/70 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink text-[13px]">
                      1~3 年内刚性大额支出（强制匹配现金/短债）
                    </span>
                    <select
                      aria-label="刚性支出结算币种"
                      value={input.nearTermObligationCurrency}
                      onChange={(e) =>
                        updateInput({
                          nearTermObligationCurrency: e.target
                            .value as BaseCurrency,
                        })
                      }
                      className="font-numeric rounded border border-control bg-paper px-2 py-0.5 text-[12px] text-ink"
                    >
                      <option value="CNY">CNY 支出</option>
                      <option value="USD">USD 支出</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={input.nearTermObligations1to3Y}
                      onChange={(e) =>
                        updateInput({
                          nearTermObligations1to3Y: Number(e.target.value) || 0,
                        })
                      }
                      className="font-numeric h-9 w-full rounded-[6px] border border-control bg-paper px-3 text-[13.5px] text-ink"
                    />
                    <input
                      type="text"
                      value={input.nearTermObligationLabel}
                      onChange={(e) =>
                        updateInput({
                          nearTermObligationLabel: e.target.value,
                        })
                      }
                      placeholder="如：买房首付 / 学费 / 还债"
                      className="h-9 w-full rounded-[6px] border border-control bg-paper px-3 text-[13px] text-ink"
                    />
                  </div>
                  {bs.hasNearTermCurrencyConversion && (
                    <div className="font-numeric rounded-[5px] bg-caution-wash px-2.5 py-1.5 text-[11.5px] text-caution">
                      跨币种折算：原币{" "}
                      <strong>
                        {formatCurrencyAmount(
                          bs.nearTermOriginalAmount,
                          bs.nearTermOriginalCurrency
                        )}{" "}
                        {bs.nearTermOriginalCurrency}
                      </strong>{" "}
                      → 按汇率 {bs.usdToCnyRate.toFixed(2)} 计入本位币安全预留{" "}
                      <strong>
                        {formatCurrencyAmount(bs.nearTermRequired, ccy)} {ccy}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Waterfall Summary */}
              <div className="space-y-2.5 border-t border-rule pt-4">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold text-ink">
                    资金分层瀑布（先安全垫，后可投资）
                  </span>
                  <span className="font-numeric text-muted">
                    可投资金占比 {bs.investablePctOfTotal.toFixed(1)}%
                  </span>
                </div>

                {/* Stacked Proportional Bar */}
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-inset">
                  {bs.totalFinancialAssets > 0 && (
                    <>
                      <div
                        style={{
                          width: `${(bs.emergencyFundAllocated / bs.totalFinancialAssets) * 100}%`,
                        }}
                        className="bg-control transition-all"
                        title={`紧急备用金 ${formatCurrencyAmount(bs.emergencyFundAllocated, ccy)}`}
                      />
                      <div
                        style={{
                          width: `${(bs.nearTermLocked / bs.totalFinancialAssets) * 100}%`,
                        }}
                        className="bg-caution transition-all"
                        title={`1~3年刚性支出锁仓 ${formatCurrencyAmount(bs.nearTermLocked, ccy)}`}
                      />
                      <div
                        style={{
                          width: `${(bs.investableCapital / bs.totalFinancialAssets) * 100}%`,
                        }}
                        className="bg-brand transition-all"
                        title={`剩余可投资金 ${formatCurrencyAmount(bs.investableCapital, ccy)}`}
                      />
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-[12px]">
                  <div className="rounded-[6px] bg-paper p-2.5 border border-rule/80">
                    <div className="text-muted">① 紧急备用金</div>
                    <div className="font-numeric mt-0.5 font-semibold text-ink">
                      {formatCurrencyAmount(bs.emergencyFundAllocated, ccy)}
                    </div>
                    {bs.emergencyShortfall > 0 && (
                      <div className="font-numeric text-[11px] text-danger">
                        缺口 {formatCurrencyAmount(bs.emergencyShortfall, ccy)}
                      </div>
                    )}
                  </div>
                  <div className="rounded-[6px] bg-paper p-2.5 border border-rule/80">
                    <div className="text-muted">② 近端支出锁仓</div>
                    <div className="font-numeric mt-0.5 font-semibold text-caution">
                      {formatCurrencyAmount(bs.nearTermLocked, ccy)}
                    </div>
                    {bs.hasNearTermCurrencyConversion && (
                      <div className="font-numeric text-[10.5px] text-muted">
                        原币 {formatCurrencyAmount(bs.nearTermOriginalAmount, bs.nearTermOriginalCurrency)}
                      </div>
                    )}
                    {bs.nearTermShortfall > 0 && (
                      <div className="font-numeric text-[11px] text-danger">
                        缺口 {formatCurrencyAmount(bs.nearTermShortfall, ccy)}
                      </div>
                    )}
                  </div>
                  <div className="rounded-[6px] bg-brand-wash/70 p-2.5 border border-brand/30">
                    <div className="text-brand font-medium">③ 真正可投资金</div>
                    <div className="font-numeric mt-0.5 font-bold text-brand">
                      {formatCurrencyAmount(bs.investableCapital, ccy)}
                    </div>
                    <div className="font-numeric text-[11px] text-muted">
                      总资产 {bs.investablePctOfTotal.toFixed(0)}%
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Investable Asset Allocation, FX Exposure & Costs */}
            <section className="lg:col-span-7 rounded-[10px] border border-rule bg-surface p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                <div>
                  <div className="text-[11.5px] font-semibold tracking-wide text-brand">
                    第二步 · 剩余可投资资金配置、外币敞口与费率
                  </div>
                  <h2 className="font-editorial text-[19px] font-bold text-ink">
                    大类资产配比（针对 ③ 可投资金）
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-numeric rounded px-2 py-0.5 text-[12px] font-semibold ${
                      bs.isWeightSumValid
                        ? "bg-brand-wash text-brand"
                        : "bg-caution-wash text-caution"
                    }`}
                  >
                    合计 {bs.rawWeightSum.toFixed(0)}%
                  </span>
                  {!bs.isWeightSumValid && (
                    <button
                      type="button"
                      onClick={handleNormalizeWeightsTo100}
                      className="rounded-[5px] bg-brand px-2.5 py-1 text-[11.5px] font-medium text-on-brand hover:bg-brand-hover"
                    >
                      自动补足至 100%
                    </button>
                  )}
                </div>
              </div>

              {/* 6 Asset Class Sliders */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {ASSET_SLIDER_META.map((item) => {
                  const pct = input.weights[item.key];
                  const penetrated = bs.totalAssetsExposure[item.key];
                  return (
                    <div
                      key={item.key}
                      className="rounded-[8px] border border-rule bg-paper/60 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-ink">
                          {item.label}
                        </span>
                        <span className="font-numeric font-bold text-brand">
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={pct}
                        onChange={(e) =>
                          updateWeight(item.key, Number(e.target.value))
                        }
                        className="w-full accent-[var(--dd-brand)]"
                      />
                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>{item.roleHint}</span>
                        <span className="font-numeric">
                          穿透总资产 {penetrated.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* FX Exposure, Fee Rate & Drawdown Tolerance */}
              <div className="grid grid-cols-1 gap-3.5 border-t border-rule pt-4 sm:grid-cols-3">
                <div className="rounded-[8px] bg-inset p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-ink">
                      未对冲外币敞口
                    </span>
                    <span className="font-numeric font-bold text-brand">
                      {input.fxExposurePct.toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={input.fxExposurePct}
                    onChange={(e) =>
                      updateInput({ fxExposurePct: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--dd-brand)]"
                  />
                  <div className="text-[11px] text-muted">
                    按当前配比自然外币参考约{" "}
                    <span className="font-numeric font-medium text-ink">
                      {bs.naturalFxReferencePct.toFixed(0)}%
                    </span>
                  </div>
                </div>

                <div className="rounded-[8px] bg-inset p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-ink">年化综合费率</span>
                    <span className="font-numeric font-bold text-ink">
                      {(input.annualFeeBps / 100).toFixed(2)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={250}
                    step={5}
                    value={input.annualFeeBps}
                    onChange={(e) =>
                      updateInput({ annualFeeBps: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--dd-brand)]"
                  />
                  <div className="font-numeric text-[11px] text-muted">
                    {input.annualFeeBps} bps（宽基 ETF 约 10–25 bps）
                  </div>
                </div>

                <div className="rounded-[8px] bg-inset p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-ink">
                      单情景期末估算亏损容忍线
                    </span>
                    <span className="font-numeric font-bold text-caution">
                      -{input.maxDrawdownTolerancePct.toFixed(0)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={40}
                    step={1}
                    value={input.maxDrawdownTolerancePct}
                    onChange={(e) =>
                      updateInput({
                        maxDrawdownTolerancePct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[var(--dd-brand)]"
                  />
                  <div className="font-numeric text-[10.5px] text-muted">
                    教学情景期末损益（非历史路径峰谷最大回撤）· 权益 {bs.totalEquityPctOfTotal.toFixed(0)}%
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Step 3: Risk Audit Alerts */}
          <section className="space-y-2.5">
            <h2 className="font-editorial text-[20px] font-bold text-ink">
              组合体检与风控提示
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.alerts.map((alert) => {
                const style =
                  alert.severity === "danger"
                    ? "border-danger/40 bg-danger-wash text-danger"
                    : alert.severity === "caution"
                      ? "border-caution/40 bg-caution-wash text-caution"
                      : "border-brand/40 bg-brand-wash text-brand";
                const Icon =
                  alert.severity === "danger"
                    ? ShieldAlert
                    : alert.severity === "caution"
                      ? AlertTriangle
                      : ShieldCheck;
                return (
                  <div
                    key={alert.id}
                    className={`rounded-[8px] border p-4 text-[13px] leading-[1.65] ${style}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="space-y-1">
                        <div className="font-semibold">{alert.title}</div>
                        <p className="text-ink/90">{alert.detail}</p>
                        <div className="text-[12px] font-medium">
                          建议动作：{alert.actionHint}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Step 4: Four Macro Mechanism Stress Test Cards */}
          <section className="space-y-4 border-t border-rule pt-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-[12px] font-semibold tracking-wide text-brand">
                  第三步 · 宏观机制情景压力测试
                </div>
                <h2 className="font-editorial text-[23px] font-bold text-ink">
                  四大历史宏观冲击压力测算
                </h2>
              </div>
              <div className="rounded-[6px] border border-caution/30 bg-caution-wash px-3 py-1.5 text-[12px] text-caution">
                口径说明：下方展示「单情景期末估算损益（教学情景，非历史路径峰谷最大回撤）」，绝非未来收益预测。
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {result.stressScenarios.map((sc) => (
                <StressScenarioCard
                  key={sc.id}
                  scenario={sc}
                  currency={ccy}
                  expanded={Boolean(expandedScenarioIds[sc.id])}
                  onToggleExpand={() => toggleScenarioDetails(sc.id)}
                />
              ))}
            </div>
          </section>

          {/* Step 5: 10-Year Fee Compounding Drag */}
          <section className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-[12px] font-semibold tracking-wide text-brand">
                  第四步 · 唯一确定的负复利
                </div>
                <h2 className="font-editorial text-[22px] font-bold text-ink">
                  10 年费率复利拖累测算
                </h2>
                <p className="mt-1 text-[13.5px] text-muted">
                  {result.feeDrag10Y.teachingNote}
                </p>
              </div>

              <label className="flex items-center gap-2 text-[12.5px] text-muted">
                <span>教学毛回报假设：</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  step={0.5}
                  value={input.expectedAnnualGrossReturnPct}
                  onChange={(e) =>
                    updateInput({
                      expectedAnnualGrossReturnPct: Number(e.target.value) || 0,
                    })
                  }
                  className="font-numeric h-8 w-20 rounded border border-control bg-paper px-2 text-[13px] text-ink"
                />
                <span>%/年</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[8px] bg-inset p-3.5">
                <div className="text-[12px] text-muted">10 年毛复利终值（0 费率）</div>
                <div className="font-numeric mt-1 text-[19px] font-bold text-ink">
                  {formatCurrencyAmount(result.feeDrag10Y.grossEndingValue, ccy)}
                </div>
              </div>
              <div className="rounded-[8px] bg-inset p-3.5">
                <div className="text-[12px] text-muted">
                  当前费率（{result.feeDrag10Y.annualFeePct.toFixed(2)}%）扣费终值
                </div>
                <div className="font-numeric mt-1 text-[19px] font-bold text-brand">
                  {formatCurrencyAmount(result.feeDrag10Y.netEndingValue, ccy)}
                </div>
              </div>
              <div className="rounded-[8px] bg-caution-wash p-3.5">
                <div className="text-[12px] text-caution">10 年累计费率复利拖累</div>
                <div className="font-numeric mt-1 text-[19px] font-bold text-caution">
                  -{formatCurrencyAmount(result.feeDrag10Y.totalFeeDragAmount, ccy)}
                </div>
                <div className="font-numeric text-[11.5px] text-caution/90">
                  吃掉 {result.feeDrag10Y.dragShareOfGrossGainPct.toFixed(1)}% 毛复利收益
                </div>
              </div>
              <div className="rounded-[8px] bg-inset p-3.5">
                <div className="text-[12px] text-muted">
                  对比 0.10% 宽基 ETF 超额损耗
                </div>
                <div className="font-numeric mt-1 text-[19px] font-bold text-ink">
                  -
                  {formatCurrencyAmount(
                    result.feeDrag10Y.excessDragVsIndexAmount,
                    ccy
                  )}
                </div>
              </div>
            </div>

            {result.feeDrag10Y.principal > 0 && (
              <FeeDragChart
                series={result.feeDrag10Y.yearlySeries}
                principal={result.feeDrag10Y.principal}
                currency={ccy}
                annualFeePct={result.feeDrag10Y.annualFeePct}
              />
            )}
          </section>

          {/* Step 6: Personal Rebalancing Discipline Charter Generator */}
          <section className="rounded-[10px] border border-brand/40 bg-surface p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[12px] font-semibold tracking-wide text-brand">
                  第五步 · 把理性写在行情失控之前
                </div>
                <h2 className="font-editorial text-[22px] font-bold text-ink">
                  个人再平衡纪律条款生成器
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCharter()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-control bg-paper px-3 text-[13px] font-medium text-ink transition hover:bg-inset"
                >
                  {copiedCharter ? (
                    <Check className="h-3.5 w-3.5 text-brand" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedCharter ? "已复制条款" : "一键复制条款"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveToLocal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                >
                  <Save className="h-3.5 w-3.5" />
                  保存到本机
                </button>
              </div>
            </div>

            {saveFeedback && (
              <div className="rounded-[6px] bg-brand-wash px-3.5 py-2 text-[12.5px] font-medium text-brand">
                {saveFeedback}
              </div>
            )}

            {/* Rebalance Rule Controls */}
            <div className="grid grid-cols-1 gap-3.5 rounded-[8px] bg-inset p-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <span className="text-[12.5px] font-semibold text-ink">
                  再平衡触发机制
                </span>
                <div className="flex gap-1.5">
                  {(
                    [
                      ["threshold", "阈值"],
                      ["periodic", "定期"],
                      ["hybrid", "混合"],
                    ] as Array<[RebalanceMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        updateInput({
                          rebalanceRule: { ...input.rebalanceRule, mode },
                        })
                      }
                      className={`flex-1 rounded-[5px] border py-1.5 text-[12.5px] font-medium transition ${
                        input.rebalanceRule.mode === mode
                          ? "border-brand bg-brand text-on-brand"
                          : "border-rule bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1.5">
                <div className="flex justify-between text-[12.5px]">
                  <span className="font-semibold text-ink">偏离触发阈值</span>
                  <span className="font-numeric font-bold text-brand">
                    ±{input.rebalanceRule.thresholdPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={15}
                  step={1}
                  value={input.rebalanceRule.thresholdPct}
                  onChange={(e) =>
                    updateInput({
                      rebalanceRule: {
                        ...input.rebalanceRule,
                        thresholdPct: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[var(--dd-brand)]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-[12.5px] font-semibold text-ink">
                  定期核对周期
                </span>
                <select
                  value={input.rebalanceRule.period}
                  onChange={(e) =>
                    updateInput({
                      rebalanceRule: {
                        ...input.rebalanceRule,
                        period: e.target.value as RebalancePeriod,
                      },
                    })
                  }
                  className="h-9 w-full rounded-[6px] border border-control bg-paper px-2.5 text-[13px] text-ink"
                >
                  <option value="quarterly">每季度末</option>
                  <option value="semiannual">每半年（6 月 / 12 月）</option>
                  <option value="annual">每年固定复盘日</option>
                </select>
              </label>

              <label className="space-y-1.5 md:col-span-3">
                <span className="text-[12.5px] font-semibold text-ink">
                  允许空仓 / 提高现金比例的客观条件（提前写死，防止盘中拍脑袋）
                </span>
                <textarea
                  rows={2}
                  value={input.rebalanceRule.allowCashBufferCondition}
                  onChange={(e) =>
                    updateInput({
                      rebalanceRule: {
                        ...input.rebalanceRule,
                        allowCashBufferCondition: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-[6px] border border-control bg-paper px-3 py-2 text-[13px] leading-[1.6] text-ink focus:border-brand focus:outline-none"
                />
              </label>
            </div>

            {/* Generated Charter Paper Box */}
            <article className="rounded-[8px] border border-rule bg-paper p-5 space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2.5">
                <h3 className="font-editorial text-[18px] font-bold text-ink">
                  {result.disciplineCharter.title}
                </h3>
                <span className="font-numeric text-[12px] text-muted">
                  生成日期：{result.disciplineCharter.generatedAtDate}
                  {savedCharterMeta
                    ? ` · 本机存档于 ${savedCharterMeta.savedAt}`
                    : ""}
                </span>
              </div>
              <div className="space-y-3">
                {result.disciplineCharter.clauses.map((clause) => (
                  <div
                    key={clause.id}
                    className="text-[13.5px] leading-[1.7] text-ink"
                  >
                    <div className="font-semibold text-brand">
                      {clause.heading}
                    </div>
                    <p className="mt-0.5 text-ink/90">{clause.body}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-rule pt-2.5 text-[11.5px] text-muted">
                注：个人纪律条款用于约束情绪化追涨杀跌与期限错配，不构成任何持牌投资顾问建议。
              </div>
            </article>
          </section>
        </div>
      )}

      {/* ==================== SUB-VIEW 2: US-CN WORLD ECONOMIC LEDGER ==================== */}
      {subView === "world_ledger" && (
        <div className="space-y-8">
          {/* Interactive Double-Entry Macro Shock Simulator */}
          <section className="space-y-5">
            <div className="space-y-1">
              <div className="text-[12px] font-semibold tracking-wide text-brand">
                复式记账资金循环追踪 · 拒绝只听结论不看账本
              </div>
              <h2 className="font-editorial text-[24px] font-bold text-ink">
                点选宏观冲击：看清谁的资产增、谁的负债增、钱流向哪儿
              </h2>
            </div>

            {/* Shock Selector Tabs */}
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-5">
              {WORLD_LEDGER_SHOCKS.map((shock) => {
                const selected = shock.id === activeShock.id;
                return (
                  <button
                    key={shock.id}
                    type="button"
                    onClick={() => setSelectedShockId(shock.id)}
                    className={`rounded-[8px] border p-3 text-left transition ${
                      selected
                        ? "border-brand bg-brand-wash ring-1 ring-brand/40"
                        : "border-rule bg-surface hover:bg-inset"
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-brand">
                      {shock.regionLabel}
                    </div>
                    <div className="mt-1 text-[13px] font-semibold leading-[1.45] text-ink">
                      {shock.title.replace(/^冲击 \d+：/, "")}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Shock Deep Ledger Card */}
            <article className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6 space-y-6">
              <div className="space-y-2 border-b border-rule pb-4">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded bg-brand px-2 py-0.5 font-semibold text-on-brand">
                    {activeShock.regionLabel}
                  </span>
                </div>
                <h3 className="font-editorial text-[22px] font-bold text-ink">
                  {activeShock.title}
                </h3>
                <p className="reading-measure text-[14.5px] leading-[1.72] text-muted">
                  {activeShock.triggerSummary}
                </p>
              </div>

              {/* Step-by-Step Money Flow Chain */}
              <div className="space-y-2.5">
                <div className="text-[13px] font-semibold text-ink">
                  一、资金流向链路（钱从哪个账户流向哪个账户）
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {activeShock.moneyFlowChain.map((flow) => (
                    <div
                      key={flow.step}
                      className="rounded-[8px] border border-rule bg-paper p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-brand">
                        <span className="font-numeric inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand text-on-brand text-[11px]">
                          {flow.step}
                        </span>
                        <span>{flow.instrument}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <span>{flow.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brand" />
                        <span>{flow.to}</span>
                      </div>
                      <p className="text-[12.5px] leading-[1.6] text-muted">
                        {flow.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Double-Entry Accounting Table */}
              <div className="space-y-2.5">
                <div className="text-[13px] font-semibold text-ink">
                  二、部门复式记账变动表（资产端 vs 负债端）
                </div>
                <div className="overflow-x-auto rounded-[8px] border border-rule">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[13px] leading-[1.6]">
                    <thead>
                      <tr className="border-b border-rule bg-inset text-muted">
                        <th className="px-3.5 py-2.5 font-semibold">受影响部门</th>
                        <th className="px-3.5 py-2.5 font-semibold">资产端变动</th>
                        <th className="px-3.5 py-2.5 font-semibold">负债端变动</th>
                        <th className="px-3.5 py-2.5 font-semibold">净流动性效应</th>
                        <th className="px-3.5 py-2.5 font-semibold">传导机制注记</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule bg-paper/70">
                      {activeShock.doubleEntryRows.map((row) => (
                        <tr key={`${row.sectorId}-${row.sectorName}`}>
                          <td className="px-3.5 py-3 font-semibold text-ink whitespace-nowrap">
                            <div>{row.sectorName}</div>
                            <span className="text-[11px] font-normal text-muted">
                              {row.region === "US"
                                ? "美国体系"
                                : row.region === "CN"
                                  ? "中国体系"
                                  : "中美跨境联动"}
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`font-medium ${
                                row.assetDirection === "up"
                                  ? "text-brand"
                                  : row.assetDirection === "down"
                                    ? "text-danger"
                                    : "text-ink"
                              }`}
                            >
                              {row.assetChange}
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            <span
                              className={`font-medium ${
                                row.liabilityDirection === "up"
                                  ? "text-caution"
                                  : row.liabilityDirection === "down"
                                    ? "text-brand"
                                    : "text-ink"
                              }`}
                            >
                              {row.liabilityChange}
                            </span>
                          </td>
                          <td className="px-3.5 py-3 text-ink">
                            {row.netLiquidityEffect}
                          </td>
                          <td className="px-3.5 py-3 text-muted">
                            {row.mechanismNote}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cross-Asset Implications */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ["利率与债券", activeShock.assetImplications.rates],
                    ["股票市场", activeShock.assetImplications.equities],
                    ["汇率与跨境", activeShock.assetImplications.fx],
                    ["大宗与黄金", activeShock.assetImplications.commodities],
                  ] as const
                ).map(([label, desc]) => (
                  <div
                    key={label}
                    className="rounded-[8px] border border-rule bg-inset/70 p-3.5 text-[12.5px] leading-[1.6]"
                  >
                    <div className="font-semibold text-brand">{label}</div>
                    <p className="mt-1 text-ink">{desc}</p>
                  </div>
                ))}
              </div>

              {/* Counter-Example Boundary (Anti-Dogma Guardrail) */}
              <div className="rounded-[8px] border border-caution/40 bg-caution-wash p-4 text-[13.5px] leading-[1.7] text-caution">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>何时教科书传导会失效？</strong>
                    <p className="mt-1 text-ink/90">
                      {activeShock.counterExampleBoundary}
                    </p>
                  </div>
                </div>
              </div>

              {/* Live/Cached Slow-Variable Verification Strip for This Shock */}
              <div className="space-y-2 border-t border-rule pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <span className="font-semibold text-ink">
                    三、当前可核验慢变量对照（对应本冲击的官方观察锚）
                  </span>
                  <div className="flex items-center gap-2">
                    {pulseLoading && (
                      <span className="text-muted">同步慢变量数据中…</span>
                    )}
                    {pulseError && (
                      <button
                        type="button"
                        onClick={() => void fetchMacroPulse(true)}
                        disabled={pulseLoading}
                        className="rounded border border-caution/40 bg-caution-wash px-2 py-0.5 text-[11.5px] font-medium text-caution hover:bg-paper"
                      >
                        重试同步慢变量
                      </button>
                    )}
                  </div>
                </div>

                {pulseError && !pulseSnapshot ? (
                  <div className="rounded-[6px] border border-caution/30 bg-caution-wash px-3.5 py-2.5 text-[12.5px] text-caution">
                    慢变量上游暂不可用（{pulseError}）。已停止自动重试以保护连接，上方部门复式记账模型仍可完整使用；可点击「重试同步慢变量」手动刷新。
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {activeShock.verifyWithMetricIds.map((metricId) => {
                      const m = metricById.get(metricId);
                      if (!m) {
                        return (
                          <div
                            key={metricId}
                            className="rounded-[6px] border border-rule bg-paper px-3 py-2 text-[12px] text-muted"
                          >
                            {pulseLoading
                              ? `指标 ${metricId} 加载中…`
                              : `指标 ${metricId} 暂未返回`}
                          </div>
                        );
                      }
                      return (
                        <a
                          key={m.id}
                          href={m.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group rounded-[6px] border border-rule bg-paper p-3 transition hover:border-brand"
                        >
                          <div className="flex items-center justify-between gap-1 text-[11.5px] text-muted">
                            <span className="truncate font-medium text-ink">
                              {m.shortLabel}
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100 group-hover:text-brand" />
                          </div>
                          <div className="font-numeric mt-1 text-[16px] font-bold text-ink">
                            {m.displayValue}
                          </div>
                          <div className="font-numeric mt-0.5 flex items-center justify-between text-[10.5px] text-muted">
                            <span>
                              {m.frequency} · {m.asOfDate}
                            </span>
                            <span>{m.sourceCode}</span>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </article>
          </section>

          {/* US vs CN 6-Sector Balance Sheet Structural Matrix */}
          <section className="rounded-[10px] border border-rule bg-surface">
            <button
              type="button"
              onClick={() => setShowAllSectors((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-inset/60"
            >
              <div className="flex items-center gap-2.5">
                <Landmark className="h-4 w-4 text-brand" />
                <div>
                  <span className="font-editorial text-[18px] font-bold text-ink">
                    中美六部门资产负债表结构总对照
                  </span>
                  <span className="ml-2 hidden text-[12.5px] text-muted sm:inline">
                    （为什么同一政策在美国与中国传导效果不同？）
                  </span>
                </div>
              </div>
              {showAllSectors ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
              )}
            </button>

            {showAllSectors && (
              <div className="divide-y divide-rule border-t border-rule">
                {WORLD_LEDGER_SECTORS.map((sec) => (
                  <div key={sec.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <h3 className="font-editorial text-[17px] font-bold text-ink">
                          {sec.name}
                        </h3>
                        <span className="font-numeric text-[12px] text-muted">
                          {sec.englishName}
                        </span>
                      </div>
                      <span className="text-[12.5px] text-muted">
                        {sec.coreRole}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-[8px] border-t-2 border-gemini bg-inset p-3.5 text-[13px] leading-[1.65] space-y-1.5">
                        <div className="text-[12px] font-bold text-gemini">
                          美国体系（资本市场与直接融资主导）
                        </div>
                        <div>
                          <strong className="text-ink">主要资产：</strong>
                          <span className="text-muted">
                            {sec.usBalanceSheet.mainAssets}
                          </span>
                        </div>
                        <div>
                          <strong className="text-ink">主要负债：</strong>
                          <span className="text-muted">
                            {sec.usBalanceSheet.mainLiabilities}
                          </span>
                        </div>
                        <div className="border-t border-rule pt-1.5 text-ink">
                          {sec.usBalanceSheet.structuralFeature}
                        </div>
                      </div>

                      <div className="rounded-[8px] border-t-2 border-brand bg-inset p-3.5 text-[13px] leading-[1.65] space-y-1.5">
                        <div className="text-[12px] font-bold text-brand">
                          中国体系（商业银行与间接信贷主导）
                        </div>
                        <div>
                          <strong className="text-ink">主要资产：</strong>
                          <span className="text-muted">
                            {sec.cnBalanceSheet.mainAssets}
                          </span>
                        </div>
                        <div>
                          <strong className="text-ink">主要负债：</strong>
                          <span className="text-muted">
                            {sec.cnBalanceSheet.mainLiabilities}
                          </span>
                        </div>
                        <div className="border-t border-rule pt-1.5 text-ink">
                          {sec.cnBalanceSheet.structuralFeature}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Bridge CTA back to Household Sandbox */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-rule bg-inset px-5 py-4 text-[13.5px]">
            <div className="flex items-center gap-2 text-ink">
              <BookOpen className="h-4 w-4 text-brand shrink-0" />
              <span>
                看懂了中美部门账本如何传导？回到家庭配置沙盘，亲手测试这些冲击对自家资产的真实影响。
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSubView("household")}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-brand px-3.5 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
            >
              <Sliders className="h-3.5 w-3.5" />
              返回家庭配置压力测试
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Subcomponents ---

function StressScenarioCard({
  scenario,
  currency,
  expanded,
  onToggleExpand,
}: {
  scenario: StressScenarioResult;
  currency: BaseCurrency;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const verdictMeta =
    scenario.verdict === "breach"
      ? {
          label: "击穿防线",
          cls: "bg-danger-wash text-danger border-danger/30",
        }
      : scenario.verdict === "caution"
        ? {
            label: "承压警惕",
            cls: "bg-caution-wash text-caution border-caution/30",
          }
        : {
            label: "耐受通过",
            cls: "bg-brand-wash text-brand border-brand/30",
          };

  const isFxScenario = scenario.id === "fx_mismatch_reversal";

  return (
    <article className="rounded-[10px] border border-rule bg-surface p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-editorial text-[18px] font-bold text-ink">
              {scenario.title}
            </h3>
            <div className="mt-0.5 text-[12px] text-muted">
              {scenario.historicalReference}
            </div>
          </div>
          <span
            className={`rounded-[5px] border px-2 py-0.5 text-[11.5px] font-semibold ${verdictMeta.cls}`}
          >
            {verdictMeta.label}
          </span>
        </div>

        <p className="text-[13px] leading-[1.65] text-muted">
          {scenario.mechanismSummary}
        </p>

        {/* Core Numeric Outcome Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[6px] bg-inset p-2.5">
            <div className="text-[11px] text-muted">总资产期末估算损益</div>
            <div
              className={`font-numeric mt-0.5 text-[16px] font-bold ${
                scenario.totalAssetsNominalReturnPct >= 0
                  ? "text-brand"
                  : "text-danger"
              }`}
            >
              {formatSignedPct(scenario.totalAssetsNominalReturnPct)}
            </div>
            <div className="font-numeric text-[11px] text-muted">
              {formatCurrencyAmount(scenario.totalAssetsNominalPnL, currency)}
            </div>
          </div>

          <div className="rounded-[6px] bg-inset p-2.5">
            <div className="text-[11px] text-muted">可投资金期末估算</div>
            <div
              className={`font-numeric mt-0.5 text-[16px] font-bold ${
                scenario.investableNominalReturnPct >= 0
                  ? "text-brand"
                  : "text-danger"
              }`}
            >
              {formatSignedPct(scenario.investableNominalReturnPct)}
            </div>
            <div className="font-numeric text-[11px] text-muted">
              {formatCurrencyAmount(scenario.investableNominalPnL, currency)}
            </div>
          </div>

          <div className="rounded-[6px] bg-inset p-2.5">
            <div className="text-[11px] text-muted">
              扣通胀实际购买力
            </div>
            <div
              className={`font-numeric mt-0.5 text-[16px] font-bold ${
                scenario.realPurchasingPowerReturnPct >= 0
                  ? "text-brand"
                  : "text-caution"
              }`}
            >
              {formatSignedPct(scenario.realPurchasingPowerReturnPct)}
            </div>
            <div className="font-numeric text-[11px] text-muted">
              情景通胀 {scenario.scenarioInflationPct.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Dedicated FX Side-by-Side Comparison for Scenario 3 */}
        {isFxScenario && (
          <div className="rounded-[8px] border border-brand/30 bg-brand-wash/60 p-3 text-[12.5px]">
            <div className="font-semibold text-brand">
              外币资产篮子原币估算 vs 折回本位币期末净收益
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-2 font-numeric">
              <div>
                <div className="text-[11px] text-muted">外币篮子原币</div>
                <div className="font-bold text-brand">
                  {formatSignedPct(scenario.foreignSleeveLocalReturnPct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">外币折算拖累</div>
                <div className="font-bold text-danger">
                  {formatSignedPct(scenario.fxTranslationImpactPct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">
                  折回 {currency} 净收益
                </div>
                <div
                  className={`font-bold ${
                    scenario.investableNominalReturnPct >= 0
                      ? "text-ink"
                      : "text-danger"
                  }`}
                >
                  {formatSignedPct(scenario.investableNominalReturnPct)}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-[6px] bg-paper px-3 py-2.5 text-[12.5px] leading-[1.6] text-ink border border-rule/80">
          <strong className="text-brand">复盘要点：</strong>
          {scenario.keyTakeaway}
        </div>
      </div>

      {/* Expandable Exact Teaching Assumptions */}
      <div className="border-t border-rule pt-2.5">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex w-full items-center justify-between text-[12px] font-medium text-muted hover:text-ink"
        >
          <span>查看本情景教学参数假设</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
        {expanded && (
          <div className="mt-2.5 space-y-1.5 text-[12px]">
            {scenario.assumptions.map((a) => (
              <div
                key={a.label}
                className="flex items-baseline justify-between gap-2 border-b border-rule/50 pb-1 last:border-b-0"
              >
                <span className="text-muted">{a.label}</span>
                <span className="font-numeric text-right text-ink">
                  {a.shockText}
                </span>
              </div>
            ))}
            <div className="pt-1 text-[11px] text-muted">
              {scenario.teachingDisclaimer}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function FeeDragChart({
  series,
  principal,
  currency,
  annualFeePct,
}: {
  series: Array<{
    year: number;
    grossValue: number;
    netValue: number;
    lowCostBenchmarkValue: number;
  }>;
  principal: number;
  currency: BaseCurrency;
  annualFeePct: number;
}) {
  const width = 640;
  const height = 190;
  const padL = 16;
  const padR = 16;
  const padT = 18;
  const padB = 28;

  const allPoints = [
    { year: 0, grossValue: principal, netValue: principal, lowCostBenchmarkValue: principal },
    ...series,
  ];
  const maxVal = Math.max(...allPoints.map((p) => p.grossValue), principal * 1.1);
  const minVal = Math.min(...allPoints.map((p) => p.netValue), principal * 0.95);
  const span = Math.max(1, maxVal - minVal);

  const xOf = (year: number) =>
    padL + (year / 10) * (width - padL - padR);
  const yOf = (val: number) =>
    height - padB - ((val - minVal) / span) * (height - padT - padB);

  const buildPath = (pick: (p: (typeof allPoints)[number]) => number) =>
    allPoints
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${xOf(p.year).toFixed(1)},${yOf(pick(p)).toFixed(1)}`)
      .join(" ");

  const grossPath = buildPath((p) => p.grossValue);
  const netPath = buildPath((p) => p.netValue);
  const indexPath = buildPath((p) => p.lowCostBenchmarkValue);

  const areaDragPath = `${grossPath} ${allPoints
    .slice()
    .reverse()
    .map((p) => `L${xOf(p.year).toFixed(1)},${yOf(p.netValue).toFixed(1)}`)
    .join(" ")} Z`;

  return (
    <div className="rounded-[8px] border border-rule bg-paper p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-sm bg-ink/70" />
            毛复利曲线（0% 费率）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-sm bg-gemini" />
            0.10% 宽基 ETF 参考
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-sm bg-brand" />
            当前费率净值（{annualFeePct.toFixed(2)}%）
          </span>
        </div>
        <span className="font-numeric">
          起始本金 {formatCurrencyAmount(principal, currency)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[180px] overflow-visible"
        role="img"
        aria-label="10 年费率复利拖累对比曲线"
      >
        {/* Subtle horizontal baseline */}
        <line
          x1={padL}
          x2={width - padR}
          y1={height - padB}
          y2={height - padB}
          stroke="var(--dd-rule)"
          strokeWidth={1}
        />
        {/* Fee drag shaded area */}
        <path d={areaDragPath} fill="var(--dd-caution-wash)" opacity={0.75} />
        {/* Curves */}
        <path
          d={grossPath}
          fill="none"
          stroke="var(--dd-muted)"
          strokeWidth={1.75}
          strokeDasharray="4 3"
        />
        <path
          d={indexPath}
          fill="none"
          stroke="var(--dd-gemini)"
          strokeWidth={1.75}
        />
        <path
          d={netPath}
          fill="none"
          stroke="var(--dd-brand)"
          strokeWidth={2.5}
        />
        {/* Year labels */}
        {[0, 2, 4, 6, 8, 10].map((yr) => (
          <text
            key={yr}
            x={xOf(yr)}
            y={height - 8}
            textAnchor="middle"
            fontSize="11"
            fill="var(--dd-muted)"
            className="font-numeric"
          >
            {yr === 0 ? "当下" : `第${yr}年`}
          </text>
        ))}
      </svg>
    </div>
  );
}
