"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Compass,
  FileSearch,
  Sparkles,
} from "lucide-react";
import type {
  SecFullFilingSnapshot,
  SecStatementRow,
  StatementKey,
} from "@/lib/sec-filings";
import {
  FinancialStatementReader,
  type FormulaVerifyBanner,
  type ReaderSectionKey,
} from "./FinancialStatementReader";

interface BeginnerFilingWalkthroughProps {
  snapshot: SecFullFilingSnapshot;
  onJumpToLibrary: () => void;
}

interface WalkthroughProgress {
  completedSteps: number[];
  unitQuizAnswered: boolean;
  clickedIncomeRows: string[];
  clickedBalanceRows: string[];
  clickedCashRows: string[];
  noteObserved: string;
  noteEvidence: string;
  noteNextQuestion: string;
}

const STORAGE_KEY = "dailydesk_nvda_10k_walkthrough_v1";

const DEFAULT_PROGRESS: WalkthroughProgress = {
  completedSteps: [],
  unitQuizAnswered: false,
  clickedIncomeRows: [],
  clickedBalanceRows: [],
  clickedCashRows: [],
  noteObserved: "",
  noteEvidence: "",
  noteNextQuestion: "",
};

const STEPS = [
  {
    id: 1,
    shortTitle: "1. 认识财报地图",
    section: "directory" as ReaderSectionKey,
    headline: "第一步：先别被上百页吓到，看懂封面、报告期与金额单位",
  },
  {
    id: 2,
    shortTitle: "2. 利润表",
    section: "income" as ReaderSectionKey,
    headline: "第二步：读利润表——顺着英伟达一年怎么赚出 $1,200 亿净利润",
  },
  {
    id: 3,
    shortTitle: "3. 资产负债表",
    section: "balance_sheet" as ReaderSectionKey,
    headline: "第三步：读资产负债表——理解“时点家底”并亲手完成配平",
  },
  {
    id: 4,
    shortTitle: "4. 现金流与勾稽",
    section: "cash_flow" as ReaderSectionKey,
    headline: "第四步：读现金流量表——把三张表连成一张网",
  },
  {
    id: 5,
    shortTitle: "5. 追附注与结课",
    section: "directory" as ReaderSectionKey,
    headline: "第五步：从数字追到“为什么”，写下你的第一份读报笔记",
  },
];

function normTag(t: string | null): string {
  return (t || "").replace(/^[a-z0-9-]+_/i, "").toLowerCase();
}

export function BeginnerFilingWalkthrough({
  snapshot,
  onJumpToLibrary,
}: BeginnerFilingWalkthroughProps) {
  const [step, setStep] = useState<number>(1);
  const [readerSection, setReaderSection] =
    useState<ReaderSectionKey>("income");
  const [quickNoteFile, setQuickNoteFile] = useState<string | null>(null);
  const [unitChoice, setUnitChoice] = useState<number | null>(null);
  const [progress, setProgress] = useState<WalkthroughProgress>(DEFAULT_PROGRESS);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  // Hydrate progress from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WalkthroughProgress>;
        setProgress({ ...DEFAULT_PROGRESS, ...parsed });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistProgress = (updater: (prev: WalkthroughProgress) => WalkthroughProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const markStepDone = (stepId: number) => {
    persistProgress((prev) =>
      prev.completedSteps.includes(stepId)
        ? prev
        : { ...prev, completedSteps: [...prev.completedSteps, stepId] }
    );
  };

  // Switch active statement automatically when user changes step
  const goToStep = (nextStep: number) => {
    setStep(nextStep);
    setQuickNoteFile(null);
    const target = STEPS.find((s) => s.id === nextStep);
    if (target) {
      setReaderSection(target.section);
    }
  };

  // Resolve exact rowIds inside NVDA FY2026 10-K dynamically (never fragile!)
  const keyRows = useMemo(() => {
    const findRow = (stmtKey: StatementKey, tags: string[], labelRe?: RegExp) => {
      const tbl = snapshot.statements.find((s) => s.statementKey === stmtKey);
      return (
        tbl?.rows.find(
          (r) =>
            (r.xbrlTag && tags.includes(normTag(r.xbrlTag))) ||
            (labelRe ? labelRe.test(r.labelEn) : false)
        ) ?? null
      );
    };
    return {
      revenue: findRow("income", ["revenues", "revenuefromcontractwithcustomerexcludingassessedtax"], /^revenue$/i),
      grossProfit: findRow("income", ["grossprofit"], /^gross profit$/i),
      operatingIncome: findRow("income", ["operatingincomeloss"], /^operating income$/i),
      netIncome: findRow("income", ["netincomeloss"], /^net income$/i),
      cashBs: findRow("balance_sheet", ["cashandcashequivalentsatcarryingvalue"], /^cash and cash equivalents$/i),
      marketableSec: findRow("balance_sheet", ["marketablesecuritiesandequitysecuritiesfvni", "marketablesecuritiescurrent"], /^marketable securities/i),
      totalAssets: findRow("balance_sheet", ["assets"], /^total assets$/i),
      totalLiabilities: findRow("balance_sheet", ["liabilities"], /^total liabilities$/i),
      totalEquity: findRow("balance_sheet", ["stockholdersequity"], /^total shareholders' equity$/i),
      cfNetIncome: findRow("cash_flow", ["netincomeloss"], /^net income$/i),
      cfOcf: findRow("cash_flow", ["netcashprovidedbyusedinoperatingactivities"], /^net cash provided by operating/i),
      cfCapex: findRow("cash_flow", ["paymentstoacquireproductiveassets", "paymentstoacquirepropertyplantandequipment"], /property and equipment/i),
      cfEndingCash: findRow("cash_flow", ["cashcashequivalentsrestrictedcashandrestrictedcashequivalents"], /at end of period/i),
    };
  }, [snapshot]);

  // Step-specific highlights & formula banners
  const { highlightedRowIds, checkedRowIds, formulaBanner } = useMemo(() => {
    if (step === 2) {
      const targets = [
        keyRows.revenue?.rowId,
        keyRows.grossProfit?.rowId,
        keyRows.operatingIncome?.rowId,
        keyRows.netIncome?.rowId,
      ].filter((x): x is string => Boolean(x));
      return {
        highlightedRowIds: targets,
        checkedRowIds: progress.clickedIncomeRows,
        formulaBanner: {
          title: "英伟达 FY2026 利润表核心链条（单位：百万美元）",
          expression: "营收 $215,938 − 成本 $62,475 = 毛利 $153,463（71.1%）→ 营业利润 $130,387（60.4%）→ 净利润 $120,067",
          result: "营收同比 +65.5%",
          note: "请在下方真实原表中亲手点击「营业收入」和「净利润」两行，右侧释义栏会立刻告诉你怎么读！注意：营业外还有 $9,022M 股权投资收益，所以专业投资者一定会同时盯紧主业「营业利润」。",
          isDerived: false,
        } as FormulaVerifyBanner,
      };
    }
    if (step === 3) {
      const targets = [
        keyRows.cashBs?.rowId,
        keyRows.marketableSec?.rowId,
        keyRows.totalAssets?.rowId,
        keyRows.totalLiabilities?.rowId,
        keyRows.totalEquity?.rowId,
      ].filter((x): x is string => Boolean(x));
      return {
        highlightedRowIds: targets,
        checkedRowIds: progress.clickedBalanceRows,
        formulaBanner: {
          title: "亲手验证资产负债表平衡公式（截至 2026-01-25 这一天）",
          expression: "负债总计 $49,510 + 股东权益总计 $157,293",
          result: "资产总计 $206,803（单位：$M）",
          note: "请在下方原表中依次点击「资产总计」「负债总计」「股东权益总计」三行完成核对！别漏看第 2 行有价证券 $51,951M：加上第 1 行现金 $10,605M，英伟达真实广义现金高达 $625.56 亿美元。",
          isDerived: false,
        } as FormulaVerifyBanner,
      };
    }
    if (step === 4) {
      const targets = [
        keyRows.cfNetIncome?.rowId,
        keyRows.cfOcf?.rowId,
        keyRows.cfCapex?.rowId,
        keyRows.cfEndingCash?.rowId,
      ].filter((x): x is string => Boolean(x));
      return {
        highlightedRowIds: targets,
        checkedRowIds: progress.clickedCashRows,
        formulaBanner: {
          title: "三张表彻底打通 + 自由现金流（FCF）复算",
          expression: "经营现金流 OCF $102,718M − 资本开支 CapEx $6,042M",
          result: "自由现金流 FCF $96,676M（约 $966.8 亿）",
          note: "请在下方原表点击「经营活动现金流净额」与「资本开支」两行！你会亲眼看到：① 第一行净利润 $120,067M 严丝合缝承接利润表；② 期末现金 $10,605M 严丝合缝落回资产负债表第一行！",
          isDerived: true,
        } as FormulaVerifyBanner,
      };
    }
    return {
      highlightedRowIds: [],
      checkedRowIds: [],
      formulaBanner: null,
    };
  }, [step, keyRows, progress]);

  // Handle hands-on row clicks inside the real statement table
  const handleRowClick = (statementKey: StatementKey, row: SecStatementRow) => {
    if (step === 2 && statementKey === "income") {
      const needed = [keyRows.revenue?.rowId, keyRows.netIncome?.rowId].filter(
        (x): x is string => Boolean(x)
      );
      if (needed.includes(row.rowId)) {
        persistProgress((prev) => {
          const nextClicked = prev.clickedIncomeRows.includes(row.rowId)
            ? prev.clickedIncomeRows
            : [...prev.clickedIncomeRows, row.rowId];
          const allDone = needed.every((id) => nextClicked.includes(id));
          return {
            ...prev,
            clickedIncomeRows: nextClicked,
            completedSteps:
              allDone && !prev.completedSteps.includes(2)
                ? [...prev.completedSteps, 2]
                : prev.completedSteps,
          };
        });
      }
    }

    if (step === 3 && statementKey === "balance_sheet") {
      const needed = [
        keyRows.totalAssets?.rowId,
        keyRows.totalLiabilities?.rowId,
        keyRows.totalEquity?.rowId,
      ].filter((x): x is string => Boolean(x));
      if (needed.includes(row.rowId)) {
        persistProgress((prev) => {
          const nextClicked = prev.clickedBalanceRows.includes(row.rowId)
            ? prev.clickedBalanceRows
            : [...prev.clickedBalanceRows, row.rowId];
          const allDone = needed.every((id) => nextClicked.includes(id));
          return {
            ...prev,
            clickedBalanceRows: nextClicked,
            completedSteps:
              allDone && !prev.completedSteps.includes(3)
                ? [...prev.completedSteps, 3]
                : prev.completedSteps,
          };
        });
      }
    }

    if (step === 4 && statementKey === "cash_flow") {
      const needed = [keyRows.cfOcf?.rowId, keyRows.cfCapex?.rowId].filter(
        (x): x is string => Boolean(x)
      );
      if (needed.includes(row.rowId)) {
        persistProgress((prev) => {
          const nextClicked = prev.clickedCashRows.includes(row.rowId)
            ? prev.clickedCashRows
            : [...prev.clickedCashRows, row.rowId];
          const allDone = needed.every((id) => nextClicked.includes(id));
          return {
            ...prev,
            clickedCashRows: nextClicked,
            completedSteps:
              allDone && !prev.completedSteps.includes(4)
                ? [...prev.completedSteps, 4]
                : prev.completedSteps,
          };
        });
      }
    }
  };

  const segmentTableFile = useMemo(() => {
    const found =
      snapshot.noteTables.find((t) => /segment/i.test(t.shortName)) ||
      snapshot.notes.find((n) => /segment/i.test(n.shortName));
    return found?.htmlFile ?? null;
  }, [snapshot]);

  const sbcTableFile = useMemo(() => {
    const found =
      snapshot.noteTables.find((t) => /stock-based/i.test(t.shortName)) ||
      snapshot.notes.find((n) => /stock-based/i.test(n.shortName));
    return found?.htmlFile ?? null;
  }, [snapshot]);

  const groqNoteFile = useMemo(() => {
    const found = snapshot.notes.find((n) => /groq/i.test(n.shortName));
    return found?.htmlFile ?? null;
  }, [snapshot]);

  const completedCount = progress.completedSteps.length;

  return (
    <div className="space-y-6">
      {/* Intro & 5-Step Progress Strip */}
      <div className="rounded-[10px] border border-rule bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded bg-brand-wash px-2.5 py-0.5 text-[12px] font-semibold text-brand">
              <Compass className="h-3.5 w-3.5" />
              零基础财报第一课 · 真实标本：英伟达（NVDA）FY2026 完整 10-K 年报
            </div>
            <h2 className="font-editorial text-[24px] font-bold leading-[1.3] text-ink sm:text-[28px]">
              用 15 分钟，亲手在真实年报里读懂三张表与附注
            </h2>
            <p className="reading-measure text-[14.5px] leading-[1.7] text-muted">
              下面不再是抽象概念讲义，而是 <strong>英伟达向美国证监会（SEC）提交的 FY2026 正式审计年报原表</strong>（截至 2026-01-25）。跟着 5 个步骤逐行点击核验，以后拿到任何一家美股/A股财报你都知道该从哪下手。
            </p>
          </div>
          <div className="rounded-[8px] border border-rule bg-paper px-4 py-2.5 text-right">
            <div className="text-[11.5px] text-muted">跟读完成度</div>
            <div className="font-numeric text-[20px] font-bold text-brand">
              {completedCount} / 5 步
            </div>
          </div>
        </div>

        {/* 5 Step Pills */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((s) => {
            const done = progress.completedSteps.includes(s.id);
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(s.id)}
                className={`flex items-center gap-2 rounded-[8px] border px-3 py-2.5 text-left text-[13px] font-medium transition ${
                  active
                    ? "border-brand bg-brand text-on-brand"
                    : done
                    ? "border-brand/40 bg-brand-wash/70 text-brand"
                    : "border-rule bg-paper text-ink hover:bg-inset"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 opacity-60" />
                )}
                <span className="truncate">{s.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Coaching Card for Current Step */}
      <div className="rounded-[10px] border-2 border-brand/35 bg-inset p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-editorial text-[20px] font-bold text-ink">
            {STEPS[step - 1]?.headline}
          </h3>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                className="rounded-[6px] border border-control bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink hover:bg-paper"
              >
                上一步
              </button>
            )}
            {step < 5 ? (
              <button
                type="button"
                onClick={() => goToStep(step + 1)}
                className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-on-brand hover:bg-brand-hover"
              >
                下一步：{STEPS[step]?.shortTitle}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onJumpToLibrary}
                className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-on-brand hover:bg-brand-hover"
              >
                去 12 家标杆换公司实战
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* STEP 1 COACHING */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-[13.5px] leading-[1.68]">
              <div className="rounded-[8px] border border-rule bg-surface p-4">
                <div className="font-semibold text-brand">① 10-K 与 10-Q 的区别</div>
                <p className="mt-1 text-ink">
                  <strong>10-K 是年度大体检</strong>（经会计师事务所正式审计，含 3 年利润/现金流对比、完整业务介绍与全部附注）；<strong>10-Q 是季报快检</strong>（未经审计，看最新单季变化）。新手第一份一定要先看 10-K！
                </p>
              </div>
              <div className="rounded-[8px] border border-rule bg-surface p-4">
                <div className="font-semibold text-brand">② 英伟达靠什么赚钱？</div>
                <p className="mt-1 text-ink">
                  英伟达采用 <strong>Fabless（无晶圆厂设计）</strong> 模式：自己设计 GPU 芯片、CUDA 软件栈与 AI 网络设备，把晶圆代工交给台积电。所以它<strong>毛利率极高、厂房资本开支相对很轻</strong>。
                </p>
              </div>
              <div className="rounded-[8px] border border-rule bg-surface p-4">
                <div className="font-semibold text-brand">③ 读表前第一铁律：看单位</div>
                <p className="mt-1 text-ink">
                  每张表左上角都会写 <code>$ in Millions</code>（百万美元）。表中写着 <code>215,938</code> 时，必须心算补上 6 个零——这是 <strong>2,159.38 亿美元</strong>！
                </p>
              </div>
            </div>

            {/* Interactive Unit Check */}
            <div className="rounded-[8px] border border-brand/30 bg-surface p-4">
              <div className="text-[13px] font-semibold text-brand">
                第 1 步随堂确认：英伟达 FY2026 利润表左上角标注 “$ in Millions”，Revenue 一行写着 “$ 215,938”，它代表多少真实营收？
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  "A. 21.59 万美元",
                  "B. 2,159.38 亿美元（$215.94B）",
                  "C. 21.59 亿美元",
                ].map((opt, idx) => {
                  const chosen = unitChoice === idx;
                  const right = idx === 1;
                  let cls = "border-rule bg-paper text-ink hover:bg-inset";
                  if (unitChoice !== null) {
                    if (right) cls = "border-brand bg-brand-wash text-brand font-semibold";
                    else if (chosen) cls = "border-danger bg-danger-wash text-danger";
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setUnitChoice(idx);
                        if (idx === 1) {
                          persistProgress((prev) => ({
                            ...prev,
                            unitQuizAnswered: true,
                            completedSteps: prev.completedSteps.includes(1)
                              ? prev.completedSteps
                              : [...prev.completedSteps, 1],
                          }));
                        }
                      }}
                      className={`rounded-[6px] border px-3.5 py-2 text-left text-[13.5px] transition ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {unitChoice === 1 && (
                <div className="mt-2.5 flex items-center gap-2 text-[13px] font-medium text-brand">
                  <CheckCircle2 className="h-4 w-4" />
                  完全正确！215,938 × 100 万美元 = 2,159.38 亿美元（即 $215.94B）。点右上角「下一步：2. 利润表」开始读第一张表！
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 2 COACHING */}
        {step === 2 && (
          <div className="space-y-3 text-[14px] leading-[1.7] text-ink">
            <p>
              <strong>利润表（Income Statement）是一段“录像”</strong>，记录从年初到年末（12 Months Ended）总共卖了多少货、扣完各种成本费用后还剩多少账面利润。读利润表记住<strong>从上往下像瀑布一样逐层扣除</strong>：营收 → 扣成本得毛利 → 扣研发和管理费得营业利润 → 加减营业外收支和税金得净利润。
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3 text-[13px]">
              <span className="font-semibold text-brand">动手任务（点击下方原表对应行）：</span>
              <span
                className={`inline-flex items-center gap-1 ${
                  keyRows.revenue && progress.clickedIncomeRows.includes(keyRows.revenue.rowId)
                    ? "font-semibold text-brand"
                    : "text-muted"
                }`}
              >
                {keyRows.revenue && progress.clickedIncomeRows.includes(keyRows.revenue.rowId) ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
                点选「营业收入 Revenue」
              </span>
              <span
                className={`inline-flex items-center gap-1 ${
                  keyRows.netIncome && progress.clickedIncomeRows.includes(keyRows.netIncome.rowId)
                    ? "font-semibold text-brand"
                    : "text-muted"
                }`}
              >
                {keyRows.netIncome && progress.clickedIncomeRows.includes(keyRows.netIncome.rowId) ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle className="h-4 w-4" />
                )}
                点选「净利润 Net income」
              </span>
            </div>
          </div>
        )}

        {/* STEP 3 COACHING */}
        {step === 3 && (
          <div className="space-y-3 text-[14px] leading-[1.7] text-ink">
            <p>
              <strong>资产负债表（Balance Sheet）是一张“定格照片”</strong>，只拍 <code>Jan. 25, 2026</code> 这一天截止时的家底。上面列着公司拥有的全部<strong>资产</strong>（按变现快慢从现金往下排），下面列着买这些资产的钱从哪来：要么是借的/欠的（<strong>负债</strong>），要么是股东的本钱与累计盈利（<strong>股东权益</strong>）。所以永远满足：<strong>总资产 = 总负债 + 股东权益</strong>。
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3 text-[13px]">
              <span className="font-semibold text-brand">动手配平任务（在下方原表依次点亮）：</span>
              {[
                ["总资产 ($206,803)", keyRows.totalAssets?.rowId],
                ["总负债 ($49,510)", keyRows.totalLiabilities?.rowId],
                ["股东权益 ($157,293)", keyRows.totalEquity?.rowId],
              ].map(([label, id]) => {
                const ok = Boolean(id && progress.clickedBalanceRows.includes(id));
                return (
                  <span
                    key={label as string}
                    className={`inline-flex items-center gap-1 ${
                      ok ? "font-semibold text-brand" : "text-muted"
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    {label}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 4 COACHING */}
        {step === 4 && (
          <div className="space-y-3 text-[14px] leading-[1.7] text-ink">
            <p>
              <strong>现金流量表（Cash Flow）是“银行流水对账单”</strong>，专门用来戳穿“纸面富贵”！为什么英伟达 FY2026 账面净利润高达 <code>$120,067M</code>，而经营活动真金白银流入是 <code>$102,718M</code>？看原表中间就能一眼抓到三个真相：① 扣掉了 <code>($8,918M)</code> 未卖出的股权投资纸面浮盈；② 生意爆发期客户赊账与备货占用了 <code>($15,399M)</code> 应收账款和 <code>($11,324M)</code> 存货；③ 加上了 <code>$6,386M</code> 股权激励（SBC）和 <code>$2,843M</code> 折旧。
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-rule bg-surface px-4 py-3 text-[13px]">
              <span className="font-semibold text-brand">动手核验任务（已自动开启三表勾稽高亮）：</span>
              {[
                ["经营活动现金流 OCF ($102,718)", keyRows.cfOcf?.rowId],
                ["资本开支 CapEx ($6,042)", keyRows.cfCapex?.rowId],
              ].map(([label, id]) => {
                const ok = Boolean(id && progress.clickedCashRows.includes(id));
                return (
                  <span
                    key={label as string}
                    className={`inline-flex items-center gap-1 ${
                      ok ? "font-semibold text-brand" : "text-muted"
                    }`}
                  >
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    {label}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5 COACHING */}
        {step === 5 && (
          <div className="space-y-4 text-[14px] leading-[1.7] text-ink">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-[8px] border border-rule bg-surface p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                  <Sparkles className="h-4 w-4" />
                  为什么读完三张表还要翻 MD&A 与附注？
                </div>
                <p className="text-[13px] leading-[1.68] text-ink">
                  数字只告诉你“发生了什么”，附注才告诉你“为什么”。比如在英伟达 FY2026 现金流表里你会发现：它买设备的 CapEx 只有 <strong>$6.04B</strong>（远小于微软单季 $39.37B 的云机房投入！），反而花了 <strong>$13.00B</strong> 收购 Groq、<strong>$40.09B</strong> 大举回购自家股票。点击下面按钮，直接在站内调出对应 SEC 官方附注核实：
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {segmentTableFile && (
                    <button
                      type="button"
                      onClick={() => setQuickNoteFile(segmentTableFile)}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-brand/40 bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand hover:bg-brand hover:text-on-brand"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      查分部业务拆解（Segment）
                    </button>
                  )}
                  {sbcTableFile && (
                    <button
                      type="button"
                      onClick={() => setQuickNoteFile(sbcTableFile)}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-brand/40 bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand hover:bg-brand hover:text-on-brand"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      查股权激励（SBC）附注
                    </button>
                  )}
                  {groqNoteFile && (
                    <button
                      type="button"
                      onClick={() => setQuickNoteFile(groqNoteFile)}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-brand/40 bg-brand-wash px-2.5 py-1 text-[12px] font-medium text-brand hover:bg-brand hover:text-on-brand"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      查 Groq 专项交易附注
                    </button>
                  )}
                </div>
              </div>

              {/* 3-line beginner reading log */}
              <div className="rounded-[8px] border border-rule bg-surface p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                    <BookOpenCheck className="h-4 w-4" />
                    结课自检：写下你的第一份 3 行读报笔记
                  </span>
                  {savedToast && (
                    <span className="text-[11.5px] font-medium text-brand">
                      ✓ 已保存到本地
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={progress.noteObserved}
                  onChange={(e) =>
                    persistProgress((prev) => ({
                      ...prev,
                      noteObserved: e.target.value,
                    }))
                  }
                  placeholder="1. 我在英伟达年报里最惊讶的发现（例如：营收 2159 亿但 CapEx 仅 60 亿）"
                  className="w-full rounded-[6px] border border-rule bg-paper px-3 py-1.5 text-[12.5px] text-ink placeholder:text-muted/70"
                />
                <input
                  type="text"
                  value={progress.noteEvidence}
                  onChange={(e) =>
                    persistProgress((prev) => ({
                      ...prev,
                      noteEvidence: e.target.value,
                    }))
                  }
                  placeholder="2. 证据在哪张表哪一行（例如：现金流量表 OCF 102,718 vs 应收账款 -15,399）"
                  className="w-full rounded-[6px] border border-rule bg-paper px-3 py-1.5 text-[12.5px] text-ink placeholder:text-muted/70"
                />
                <input
                  type="text"
                  value={progress.noteNextQuestion}
                  onChange={(e) =>
                    persistProgress((prev) => ({
                      ...prev,
                      noteNextQuestion: e.target.value,
                    }))
                  }
                  placeholder="3. 下一季财报我想重点跟踪什么（例如：存货 214 亿和应收 385 亿能否顺利消化）"
                  className="w-full rounded-[6px] border border-rule bg-paper px-3 py-1.5 text-[12.5px] text-ink placeholder:text-muted/70"
                />
                <button
                  type="button"
                  onClick={() => {
                    markStepDone(5);
                    setSavedToast(true);
                    setTimeout(() => setSavedToast(false), 2500);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-on-brand hover:bg-brand-hover"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  保存笔记并完成首课
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Real Official Audited NVIDIA 10-K Embedded Directly Below */}
      <FinancialStatementReader
        snapshot={snapshot}
        activeSection={readerSection}
        onSectionChange={setReaderSection}
        highlightedRowIds={highlightedRowIds}
        checkedRowIds={checkedRowIds}
        formulaBanner={formulaBanner}
        onRowClick={handleRowClick}
        showCrossLinksDefault={step === 4}
        quickNoteFile={quickNoteFile}
      />
    </div>
  );
}
