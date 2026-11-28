"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Landmark,
  Layers,
  Link2,
  Loader2,
  X,
} from "lucide-react";
import type {
  SecFullFilingSnapshot,
  SecNoteDetail,
  SecStatementRow,
  SecStatementTable,
  StatementKey,
} from "@/lib/sec-filings";
import {
  CROSS_LINK_LEGEND,
  lookupLineMeta,
  type CrossLinkGroup,
} from "@/lib/accounting-glossary";

export type ReaderSectionKey = StatementKey | "directory";

export interface FormulaVerifyBanner {
  title: string;
  expression: string;
  result: string;
  note: string;
  isDerived?: boolean;
}

interface FinancialStatementReaderProps {
  snapshot: SecFullFilingSnapshot;
  activeSection?: ReaderSectionKey;
  onSectionChange?: (section: ReaderSectionKey) => void;
  onSelectAccession?: (accession: string) => void;
  highlightedRowIds?: string[];
  highlightedXbrlTags?: string[];
  checkedRowIds?: string[];
  formulaBanner?: FormulaVerifyBanner | null;
  onRowClick?: (statementKey: StatementKey, row: SecStatementRow) => void;
  showCrossLinksDefault?: boolean;
  quickNoteFile?: string | null;
}

const FILING_ANATOMY_10K = [
  {
    part: "Part I · Item 1 & 1A",
    title: "商业模式（Business）与核心风险（Risk Factors）",
    desc: "公司到底卖什么、谁是客户、供应链靠谁，以及管理层白纸黑字写出的最大风险点。",
  },
  {
    part: "Part II · Item 7",
    title: "管理层讨论与分析（MD&A）",
    desc: "管理层亲口解释今年营收为何暴涨/放缓、毛利率为何升降、现金和资本开支花去了哪里。",
  },
  {
    part: "Part II · Item 8",
    title: "经审计的完整财务报表（本阅读器核心）",
    desc: "包含利润表、资产负债表、现金流量表、股东权益变动表，所有数字必须前后勾稽配平。",
  },
  {
    part: "Item 8 · Notes",
    title: "财务报表附注（Notes to Financial Statements）",
    desc: "财报的“显微镜”：收入按业务拆解、股权激励 SBC、收购细节、债务到期日全藏在这里。",
  },
];

function normalizeTag(tag: string | null): string {
  if (!tag) return "";
  return tag.replace(/^[a-z0-9-]+_/i, "").toLowerCase();
}

function formatDeltaPct(cur: number | null, prev: number | null): string | null {
  if (cur === null || prev === null || prev === 0) return null;
  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

function formatPlainNumber(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function FinancialStatementReader({
  snapshot,
  activeSection: controlledSection,
  onSectionChange,
  onSelectAccession,
  highlightedRowIds = [],
  highlightedXbrlTags = [],
  checkedRowIds = [],
  formulaBanner = null,
  onRowClick,
  showCrossLinksDefault = false,
  quickNoteFile = null,
}: FinancialStatementReaderProps) {
  const defaultSection: ReaderSectionKey =
    snapshot.statements[0]?.statementKey ?? "directory";
  const [internalSection, setInternalSection] =
    useState<ReaderSectionKey>(defaultSection);
  const activeSection = controlledSection ?? internalSection;

  const setSection = (next: ReaderSectionKey) => {
    setInternalSection(next);
    onSectionChange?.(next);
  };

  const [crossLinkMode, setCrossLinkMode] = useState<boolean>(
    showCrossLinksDefault
  );
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [activeBridgeFilter, setActiveBridgeFilter] =
    useState<CrossLinkGroup | null>(null);

  // On-demand official Note/Table viewer state
  const [openedNoteFile, setOpenedNoteFile] = useState<string | null>(null);
  const [noteDetail, setNoteDetail] = useState<SecNoteDetail | null>(null);
  const [noteLoading, setNoteLoading] = useState<boolean>(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  useEffect(() => {
    setCrossLinkMode(showCrossLinksDefault);
  }, [showCrossLinksDefault]);

  const activeTable: SecStatementTable | null = useMemo(() => {
    if (activeSection === "directory") return null;
    return (
      snapshot.statements.find((s) => s.statementKey === activeSection) ??
      snapshot.statements[0] ??
      null
    );
  }, [snapshot.statements, activeSection]);

  // Select first highlighted or first non-abstract row when table changes
  useEffect(() => {
    if (!activeTable) {
      setSelectedRowId(null);
      return;
    }
    const highlightSet = new Set(highlightedRowIds);
    const tagSet = new Set(highlightedXbrlTags.map((t) => normalizeTag(t)));
    const firstHighlighted = activeTable.rows.find(
      (r) =>
        highlightSet.has(r.rowId) ||
        (r.xbrlTag && tagSet.has(normalizeTag(r.xbrlTag)))
    );
    if (firstHighlighted) {
      setSelectedRowId(firstHighlighted.rowId);
      return;
    }
    const firstData = activeTable.rows.find((r) => !r.isAbstract);
    setSelectedRowId(firstData?.rowId ?? null);
  }, [
    snapshot.accessionNumber,
    activeTable?.statementKey,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    highlightedRowIds.join(","),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    highlightedXbrlTags.join(","),
  ]);

  const loadNote = async (htmlFile: string) => {
    setOpenedNoteFile(htmlFile);
    setNoteLoading(true);
    setNoteError(null);
    setNoteDetail(null);
    try {
      const res = await fetch(
        `/api/earnings/filing/note?ticker=${encodeURIComponent(snapshot.ticker)}&accession=${encodeURIComponent(snapshot.accessionNumber)}&file=${encodeURIComponent(htmlFile)}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SecNoteDetail;
      setNoteDetail(data);
    } catch {
      setNoteError("暂时未能在线解析该附注，可直接点击右上角查看 SEC 官方附注原件。");
    } finally {
      setNoteLoading(false);
    }
  };

  useEffect(() => {
    if (quickNoteFile) {
      setSection("directory");
      void loadNote(quickNoteFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickNoteFile]);

  const selectedRow: SecStatementRow | null = useMemo(() => {
    if (!activeTable || !selectedRowId) return null;
    return activeTable.rows.find((r) => r.rowId === selectedRowId) ?? null;
  }, [activeTable, selectedRowId]);

  const selectedMeta = useMemo(() => {
    if (!selectedRow || !activeTable) return null;
    return lookupLineMeta(
      selectedRow.xbrlTag,
      selectedRow.labelEn,
      activeTable.statementKey
    );
  }, [selectedRow, activeTable]);

  // Balance Sheet automatic tie-out check
  const balanceTieOut = useMemo(() => {
    if (!activeTable || activeTable.statementKey !== "balance_sheet") return null;
    const findVal = (tags: string[], labelRe: RegExp) => {
      const row = activeTable.rows.find(
        (r) =>
          (r.xbrlTag && tags.includes(normalizeTag(r.xbrlTag))) ||
          labelRe.test(r.labelEn)
      );
      const v = row?.cells[0]?.numericValue ?? null;
      return { row, val: v };
    };
    const assets = findVal(["assets"], /^total assets$/i);
    const liab = findVal(["liabilities"], /^total liabilities$/i);
    const equity = findVal(
      ["stockholdersequity", "stockholdersequityincludingportionattributabletononcontrollinginterest"],
      /^total (shareholders'|stockholders') equity$/i
    );
    if (assets.val === null || liab.val === null || equity.val === null) {
      return { status: "unavailable" as const };
    }
    const diff = Math.abs(assets.val - (liab.val + equity.val));
    const ok = diff <= 2; // Allow $1-2M rounding tolerance
    return {
      status: ok ? ("balanced" as const) : ("mismatch" as const),
      asOf: activeTable.columns[0] || snapshot.reportDate,
      assets: assets.val,
      liabilities: liab.val,
      equity: equity.val,
      diff,
    };
  }, [activeTable, snapshot.reportDate]);

  // Cash Flow automatic FCF derivation (non-bank)
  const cashFlowFcf = useMemo(() => {
    if (!activeTable || activeTable.statementKey !== "cash_flow" || snapshot.isBank) {
      return null;
    }
    const ocfRow = activeTable.rows.find(
      (r) =>
        normalizeTag(r.xbrlTag) === "netcashprovidedbyusedinoperatingactivities" ||
        /^net cash (provided by|from) operating/i.test(r.labelEn)
    );
    const capexRow = activeTable.rows.find(
      (r) =>
        [
          "paymentstoacquirepropertyplantandequipment",
          "paymentstoacquireproductiveassets",
          "paymentstoacquirepropertyplantandequipmentandintangibleassets",
        ].includes(normalizeTag(r.xbrlTag)) ||
        /^(additions to property|purchases.*property and equipment|payments for acquisition of property)/i.test(
          r.labelEn
        )
    );
    const ocf = ocfRow?.cells[0]?.numericValue ?? null;
    const capexRaw = capexRow?.cells[0]?.numericValue ?? null;
    if (ocf === null || capexRaw === null) return null;
    const capexAbs = Math.abs(capexRaw);
    return {
      period: activeTable.columns[0] || snapshot.reportDate,
      ocf,
      capexAbs,
      fcf: ocf - capexAbs,
      ocfRowId: ocfRow?.rowId,
      capexRowId: capexRow?.rowId,
    };
  }, [activeTable, snapshot.isBank, snapshot.reportDate]);

  const highlightIdSet = useMemo(
    () => new Set(highlightedRowIds),
    [highlightedRowIds]
  );
  const highlightTagSet = useMemo(
    () => new Set(highlightedXbrlTags.map((t) => normalizeTag(t))),
    [highlightedXbrlTags]
  );
  const checkedIdSet = useMemo(() => new Set(checkedRowIds), [checkedRowIds]);

  const jumpCrossLink = (targetStatement: StatementKey, group: CrossLinkGroup) => {
    setCrossLinkMode(true);
    setActiveBridgeFilter(group);
    setSection(targetStatement);
    const targetTable = snapshot.statements.find(
      (s) => s.statementKey === targetStatement
    );
    if (targetTable) {
      const targetRow = targetTable.rows.find((r) => r.crossLinkGroup === group);
      if (targetRow) {
        setSelectedRowId(targetRow.rowId);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Filing Top Provenance & Controls Bar */}
      <div className="rounded-[10px] border border-rule bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="rounded bg-brand px-2 py-0.5 font-semibold text-on-brand">
                {snapshot.form === "10-K" ? "10-K 完整年报" : "10-Q 季度财报"}
              </span>
              <span className="rounded bg-inset px-2 py-0.5 font-medium text-ink">
                {snapshot.businessModel}
              </span>
              <span className="font-numeric text-muted">
                报告期截至 {snapshot.reportDate} · 披露日 {snapshot.filingDate}
              </span>
              <span className="font-numeric text-[11px] text-muted">
                · SEC 编号 {snapshot.accessionNumber}
              </span>
            </div>
            <h3 className="font-editorial text-[20px] font-bold text-ink sm:text-[23px]">
              {snapshot.companyName}（{snapshot.ticker}）官方审计财报原表
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filing Version Switcher */}
            {snapshot.availableFilings.length > 1 && onSelectAccession && (
              <select
                aria-label="切换财报期次"
                value={snapshot.accessionNumber}
                onChange={(e) => onSelectAccession(e.target.value)}
                className="font-numeric min-h-[36px] rounded-[6px] border border-control bg-paper px-2.5 text-[12.5px] text-ink"
              >
                {snapshot.availableFilings.map((f) => (
                  <option key={f.accessionNumber} value={f.accessionNumber}>
                    {f.form} · 截至 {f.reportDate}（{f.filingDate} 披露）
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                setCrossLinkMode((v) => !v);
                setActiveBridgeFilter(null);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-medium transition ${
                crossLinkMode
                  ? "border-brand bg-brand text-on-brand"
                  : "border-control bg-paper text-ink hover:bg-inset"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              {crossLinkMode ? "已开启三表勾稽高亮" : "开启三表勾稽高亮"}
            </button>

            <a
              href={snapshot.secDocumentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[6px] border border-control bg-paper px-3 text-[12.5px] font-medium text-ink hover:bg-inset"
            >
              SEC 官方原件
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Cross-statement legend strip when active */}
        {crossLinkMode && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-rule pt-3 text-[12px]">
            <span className="font-semibold text-ink">三表勾稽图例（点击筛选）：</span>
            {(Object.keys(CROSS_LINK_LEGEND) as CrossLinkGroup[]).map((g) => {
              const info = CROSS_LINK_LEGEND[g];
              const active = activeBridgeFilter === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setActiveBridgeFilter(active ? null : g)}
                  className={`rounded-full border px-2.5 py-0.5 transition ${info.colorClass} ${
                    active ? "ring-2 ring-brand/60 font-semibold" : "opacity-85 hover:opacity-100"
                  }`}
                >
                  {info.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Bank specific guidance */}
        {snapshot.isBank && (
          <div className="mt-3.5 flex items-start gap-2.5 rounded-[8px] border border-caution/30 bg-caution-wash px-3.5 py-2.5 text-[13px] leading-[1.65] text-caution">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>银行股读表提示：</strong>
              银行的“原材料”就是资金，因此不适用传统制造业的毛利率与自由现金流（FCF）。读 {snapshot.companyName} 原表请优先看利润表的<strong>净利息收入（Net interest income）</strong>、<strong>非利息收入</strong>与<strong>信贷损失拨备（Provision for credit losses）</strong>，再对照资产负债表的贷款与存款规模。
            </div>
          </div>
        )}
      </div>

      {/* Optional Formula Verification Banner (from Daily Lesson or Walkthrough) */}
      {formulaBanner && (
        <div className="rounded-[10px] border-l-4 border-brand bg-brand-wash/75 p-4 text-[13.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-brand">
              <Calculator className="h-4 w-4" />
              {formulaBanner.title}
            </div>
            <span className="rounded bg-surface px-2 py-0.5 text-[11px] font-medium text-ink">
              {formulaBanner.isDerived ? "本站基于官方原表复算" : "SEC 原表直取"}
            </span>
          </div>
          <div className="font-numeric mt-1.5 text-[15px] font-bold text-ink">
            {formulaBanner.expression} = {formulaBanner.result}
          </div>
          <p className="mt-1 text-[13px] leading-[1.6] text-muted">
            {formulaBanner.note}
          </p>
        </div>
      )}

      {/* Statement Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {snapshot.statements.map((stmt, idx) => {
          const isActive = activeSection === stmt.statementKey;
          return (
            <button
              key={stmt.statementKey}
              type="button"
              onClick={() => setSection(stmt.statementKey)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border px-3.5 text-[13.5px] font-medium transition ${
                isActive
                  ? "border-brand bg-brand text-on-brand"
                  : "border-rule bg-surface text-ink hover:bg-inset"
              }`}
            >
              <span className="font-numeric text-[11.5px] opacity-80">
                0{idx + 1}
              </span>
              {stmt.titleZh}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSection("directory")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border px-3.5 text-[13.5px] font-medium transition ${
            activeSection === "directory"
              ? "border-brand bg-brand text-on-brand"
              : "border-rule bg-surface text-ink hover:bg-inset"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          财报目录与附注（{snapshot.notes.length}）
        </button>
      </div>

      {/* ================= DIRECTORY & NOTES VIEW ================= */}
      {activeSection === "directory" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            {/* 10-K / 10-Q Standard Structure Map */}
            <div className="rounded-[10px] border border-rule bg-surface p-5">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-brand">
                <BookOpen className="h-4 w-4" />
                一份完整 {snapshot.form} 财报的四大板块地图
              </div>
              <p className="mt-1.5 text-[13px] leading-[1.65] text-muted">
                真正打开美国证监会（SEC）原始文件时，结构非常固定。新手不必从第一页傻读到最后一页，按以下地图直奔核心即可：
              </p>
              <div className="mt-4 space-y-3">
                {FILING_ANATOMY_10K.map((item) => (
                  <div
                    key={item.part}
                    className="rounded-[8px] border border-rule bg-paper p-3.5"
                  >
                    <div className="font-numeric text-[11px] font-semibold text-brand">
                      {item.part}
                    </div>
                    <div className="mt-0.5 text-[14px] font-semibold text-ink">
                      {item.title}
                    </div>
                    <p className="mt-1 text-[12.5px] leading-[1.6] text-muted">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Official Notes List */}
            <div className="rounded-[10px] border border-rule bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-ink">
                  官方财务报表附注（点击可在右侧站内查阅）
                </span>
                <span className="font-numeric text-[11.5px] text-muted">
                  共 {snapshot.notes.length} 项
                </span>
              </div>
              <div className="mt-3 max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                {snapshot.notes.map((n, i) => {
                  const active = openedNoteFile === n.htmlFile;
                  return (
                    <button
                      key={n.htmlFile}
                      type="button"
                      onClick={() => void loadNote(n.htmlFile)}
                      className={`flex w-full items-start justify-between gap-2 rounded-[6px] border px-3 py-2 text-left transition ${
                        active
                          ? "border-brand bg-brand-wash"
                          : "border-rule bg-paper hover:bg-inset"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-ink">
                          <span className="font-numeric mr-1.5 text-[11.5px] text-muted">
                            Note {i + 1}
                          </span>
                          {n.titleZh || n.shortName}
                        </div>
                        {n.titleZh && (
                          <div className="truncate text-[11.5px] text-muted">
                            {n.shortName}
                          </div>
                        )}
                      </div>
                      <span className="font-numeric shrink-0 text-[11px] text-brand">
                        {n.htmlFile.replace(".htm", "")}
                      </span>
                    </button>
                  );
                })}
              </div>

              {snapshot.noteTables.length > 0 && (
                <div className="mt-4 border-t border-rule pt-4">
                  <div className="text-[12.5px] font-semibold text-muted">
                    官方附注数据明细表（Tables）
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {snapshot.noteTables.map((t) => (
                      <button
                        key={t.htmlFile}
                        type="button"
                        onClick={() => void loadNote(t.htmlFile)}
                        className={`rounded-[6px] border px-2.5 py-1 text-[12px] transition ${
                          openedNoteFile === t.htmlFile
                            ? "border-brand bg-brand text-on-brand"
                            : "border-rule bg-paper text-ink hover:bg-inset"
                        }`}
                      >
                        {t.titleZh || t.shortName.replace(/\s*\(Tables\)$/i, "")}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Note Reader Panel */}
          <div className="lg:col-span-7">
            <div className="rounded-[10px] border border-rule bg-surface p-5 min-h-[420px]">
              {!openedNoteFile ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <FileText className="h-8 w-8 text-muted" />
                  <p className="font-editorial mt-3 text-[18px] font-semibold text-ink">
                    点击左侧任意官方附注，直接在站内查证明细
                  </p>
                  <p className="mt-1.5 max-w-md text-[13.5px] leading-[1.65] text-muted">
                    比如想知道公司收入按业务怎么拆、股权激励（SBC）发了多少、或者资产负债表里的应收/存货构成，点左侧对应附注即可实时调出 SEC 原表。
                  </p>
                </div>
              ) : noteLoading ? (
                <div className="flex items-center justify-center gap-2 py-20 text-[14px] text-muted">
                  <Loader2 className="h-4 w-4 animate-spin text-brand" />
                  正在从 SEC EDGAR 提取官方附注明细...
                </div>
              ) : noteError ? (
                <div className="rounded-[8px] bg-danger-wash p-5 text-[13.5px] text-danger">
                  {noteError}
                </div>
              ) : noteDetail ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule pb-3">
                    <div>
                      <div className="font-numeric text-[11.5px] text-muted">
                        SEC 官方附注 · {noteDetail.htmlFile}
                      </div>
                      <h4 className="font-editorial mt-0.5 text-[18px] font-bold text-ink">
                        {noteDetail.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={noteDetail.secUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-[6px] border border-control bg-paper px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-inset"
                      >
                        SEC 附注原件
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenedNoteFile(null);
                          setNoteDetail(null);
                        }}
                        className="rounded p-1 text-muted hover:bg-inset hover:text-ink"
                        aria-label="关闭附注"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {noteDetail.tables.length > 0 && (
                    <div className="space-y-4">
                      {noteDetail.tables.map((tbl, tIdx) => (
                        <div
                          key={tIdx}
                          className="overflow-x-auto rounded-[8px] border border-rule bg-paper"
                        >
                          <table className="w-full border-collapse text-[12.5px]">
                            <thead>
                              <tr className="border-b border-rule bg-inset text-left text-muted">
                                {tbl.columns.map((c, ci) => (
                                  <th
                                    key={ci}
                                    className={`px-3 py-2 font-semibold ${
                                      ci > 0 ? "text-right font-numeric" : ""
                                    }`}
                                  >
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {tbl.rows.map((r, ri) => (
                                <tr
                                  key={ri}
                                  className={`border-b border-rule/60 ${
                                    r.isTotal ? "bg-inset/70 font-semibold" : ""
                                  }`}
                                >
                                  <td className="px-3 py-1.5 text-ink">
                                    {r.label}
                                  </td>
                                  {r.values.map((v, vi) => (
                                    <td
                                      key={vi}
                                      className="font-numeric px-3 py-1.5 text-right text-ink"
                                    >
                                      {v}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  )}

                  {noteDetail.paragraphs.length > 0 && (
                    <div className="space-y-2.5 border-t border-rule pt-4">
                      <div className="text-[12px] font-semibold text-brand">
                        附注核心英文原段摘录（来自 SEC 官方原件）
                      </div>
                      {noteDetail.paragraphs.map((p, pi) => (
                        <p
                          key={pi}
                          className="rounded-[6px] bg-paper p-3 text-[13px] leading-[1.7] text-ink"
                        >
                          {p}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : activeTable ? (
        /* ================= STATEMENT TABLE + RIGHT INSPECTOR ================= */
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Main Audited Table */}
          <div className="space-y-3 xl:col-span-8">
            <div className="overflow-hidden rounded-[10px] border border-rule bg-surface">
              {/* Unit & Period Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-inset px-4 py-2.5 text-[12px]">
                <div className="font-medium text-ink">
                  <span className="font-semibold text-brand">
                    {activeTable.titleZh}
                  </span>
                  <span className="mx-1.5 text-muted">·</span>
                  <span className="text-muted">{activeTable.unitHeader}</span>
                </div>
                <div className="flex items-center gap-3">
                  {activeTable.periodBanner && (
                    <span className="rounded bg-surface px-2 py-0.5 font-numeric text-[11px] font-medium text-ink">
                      {activeTable.periodBanner}
                    </span>
                  )}
                  <a
                    href={activeTable.secTableUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] text-brand hover:underline"
                  >
                    原表 {activeTable.htmlFile}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Scrollable Table Container */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left">
                  <thead>
                    <tr className="border-b-2 border-rule bg-paper/90 text-[12px] text-muted">
                      <th className="sticky left-0 z-10 bg-paper px-4 py-2.5 font-semibold text-ink">
                        报表科目（点击任意行看大白话释义）
                      </th>
                      {activeTable.columns.map((col, ci) => (
                        <th
                          key={ci}
                          className={`font-numeric px-3.5 py-2.5 text-right font-semibold ${
                            ci === 0 ? "text-ink" : "text-muted"
                          }`}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeTable.rows.map((row) => {
                      const isSelected = row.rowId === selectedRowId;
                      const isHighlighted =
                        highlightIdSet.has(row.rowId) ||
                        (row.xbrlTag !== null &&
                          highlightTagSet.has(normalizeTag(row.xbrlTag)));
                      const isChecked = checkedIdSet.has(row.rowId);
                      const matchesBridge =
                        crossLinkMode &&
                        row.crossLinkGroup !== null &&
                        (activeBridgeFilter === null ||
                          activeBridgeFilter === row.crossLinkGroup);

                      if (row.isAbstract) {
                        return (
                          <tr
                            key={row.rowId}
                            className="border-t border-rule/80 bg-inset/50"
                          >
                            <td
                              colSpan={activeTable.columns.length + 1}
                              className="px-4 py-2 text-[12.5px] font-semibold text-brand"
                            >
                              {row.labelZh ? (
                                <>
                                  {row.labelZh}
                                  <span className="ml-2 font-normal text-[11.5px] text-muted">
                                    {row.labelEn}
                                  </span>
                                </>
                              ) : (
                                row.labelEn
                              )}
                            </td>
                          </tr>
                        );
                      }

                      let rowBg = "hover:bg-paper/80";
                      if (isSelected) {
                        rowBg = "bg-brand-wash/80";
                      } else if (isHighlighted) {
                        rowBg = "bg-caution-wash/75 hover:bg-caution-wash";
                      } else if (matchesBridge) {
                        rowBg = "bg-gemini-wash/50 hover:bg-gemini-wash/80";
                      } else if (row.isTotal) {
                        rowBg = "bg-inset/45 hover:bg-inset/80";
                      }

                      return (
                        <tr
                          key={row.rowId}
                          onClick={() => {
                            setSelectedRowId(row.rowId);
                            onRowClick?.(activeTable.statementKey, row);
                          }}
                          className={`cursor-pointer border-b transition ${
                            row.isTotal
                              ? "border-t border-b-2 border-rule font-semibold"
                              : row.isSubtotal
                              ? "border-t border-rule/80 border-b-rule font-medium"
                              : "border-rule/45"
                          } ${rowBg}`}
                        >
                          <td
                            className={`sticky left-0 z-10 max-w-[300px] px-4 py-2.5 ${
                              isSelected
                                ? "bg-brand-wash"
                                : isHighlighted
                                ? "bg-caution-wash"
                                : "bg-surface/95"
                            }`}
                          >
                            <div
                              className={`flex items-start gap-2 ${
                                row.indentLevel > 0 ? "pl-3" : ""
                              }`}
                            >
                              {isChecked && (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`text-[13.5px] leading-[1.35] ${
                                      row.isTotal || row.isSubtotal
                                        ? "font-semibold text-ink"
                                        : "text-ink"
                                    }`}
                                  >
                                    {row.labelZh || row.labelEn}
                                  </span>
                                  {matchesBridge && row.crossLinkGroup && (
                                    <span
                                      className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${CROSS_LINK_LEGEND[row.crossLinkGroup].colorClass}`}
                                    >
                                      {
                                        CROSS_LINK_LEGEND[
                                          row.crossLinkGroup
                                        ].label.split("（")[0]
                                      }
                                    </span>
                                  )}
                                  {isHighlighted && !isChecked && (
                                    <span className="rounded bg-caution px-1.5 py-0.5 text-[10px] font-semibold text-on-brand">
                                      重点核验
                                    </span>
                                  )}
                                </div>
                                {row.labelZh && (
                                  <div className="mt-0.5 truncate text-[11px] font-normal text-muted">
                                    {row.labelEn}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          {row.cells.map((cell, ci) => (
                            <td
                              key={ci}
                              className={`font-numeric whitespace-nowrap px-3.5 py-2.5 text-right text-[13.5px] ${
                                cell.isNegative
                                  ? "text-danger"
                                  : ci === 0
                                  ? "text-ink"
                                  : "text-muted"
                              } ${row.isTotal ? "font-bold" : ""}`}
                            >
                              {cell.rawText || "—"}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Balance Sheet Automatic Tie-Out Bar */}
            {balanceTieOut && (
              <div
                className={`rounded-[10px] border p-4 text-[13px] ${
                  balanceTieOut.status === "balanced"
                    ? "border-brand/40 bg-brand-wash/60 text-ink"
                    : "border-rule bg-inset text-muted"
                }`}
              >
                {balanceTieOut.status === "balanced" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-brand">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      资产负债表配平核验通过（截至 {balanceTieOut.asOf}）
                    </div>
                    <div className="font-numeric text-[13px] font-semibold text-ink">
                      总资产 {formatPlainNumber(balanceTieOut.assets)} = 总负债{" "}
                      {formatPlainNumber(balanceTieOut.liabilities)} + 股东权益{" "}
                      {formatPlainNumber(balanceTieOut.equity)}
                    </div>
                  </div>
                ) : (
                  <div>
                    资产负债表恒等式核验：当前报表存在特殊权益结构或合并拆项，请以原表最底部合计行为准（暂不可自动配平）。
                  </div>
                )}
              </div>
            )}

            {/* Cash Flow Automatic FCF Calc Strip */}
            {cashFlowFcf && (
              <div className="rounded-[10px] border border-rule bg-inset p-4 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    <Calculator className="h-4 w-4 text-brand" />
                    自由现金流（FCF）原表复算（{cashFlowFcf.period}）
                    <span className="rounded bg-surface px-1.5 py-0.5 text-[10.5px] font-medium text-muted">
                      本站计算
                    </span>
                  </div>
                  <div className="font-numeric text-[13.5px] font-bold text-brand">
                    OCF {formatPlainNumber(cashFlowFcf.ocf)} − CapEx{" "}
                    {formatPlainNumber(cashFlowFcf.capexAbs)} = FCF{" "}
                    {formatPlainNumber(cashFlowFcf.fcf)}
                  </div>
                </div>
                <p className="mt-1.5 text-[12px] leading-[1.6] text-muted">
                  注：SEC 现金流量表原表通常不直接列示“自由现金流”这一行，而是由投资者用「经营活动现金流净额」减去「购置物业及设备支出（CapEx）」自行算出。实际可自由支配现金还需综合考虑偿债、并购与租赁义务。
                </p>
              </div>
            )}
          </div>

          {/* Right Line-Item Inspector */}
          <aside className="xl:col-span-4">
            <div className="sticky top-20 rounded-[10px] border border-rule bg-surface p-5 space-y-4">
              {selectedRow ? (
                <>
                  <div className="border-b border-rule pb-3">
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-muted">
                      <span className="inline-flex items-center gap-1 font-semibold text-brand">
                        <Info className="h-3.5 w-3.5" />
                        选中科目随行释义
                      </span>
                      {selectedRow.xbrlTag && (
                        <span className="font-numeric truncate max-w-[180px]" title={selectedRow.xbrlTag}>
                          {selectedRow.xbrlTag}
                        </span>
                      )}
                    </div>
                    <h4 className="font-editorial mt-1.5 text-[20px] font-bold leading-[1.3] text-ink">
                      {selectedRow.labelZh || selectedRow.labelEn}
                    </h4>
                    {selectedRow.labelZh && (
                      <div className="mt-0.5 text-[12.5px] text-muted">
                        官方英文原名：{selectedRow.labelEn}
                      </div>
                    )}
                  </div>

                  {/* Period-over-Period Comparison Box */}
                  {activeTable.columns.length > 0 && (
                    <div className="rounded-[8px] border border-rule bg-paper p-3.5">
                      <div className="text-[11.5px] font-semibold text-muted">
                        各期原表数值对比（{activeTable.unitHeader.split("·").pop()?.trim() || "原表单位"}）
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {activeTable.columns.map((col, ci) => {
                          const cell = selectedRow.cells[ci];
                          const prevCell = selectedRow.cells[ci + 1];
                          const yoy =
                            ci === 0 && prevCell
                              ? formatDeltaPct(
                                  cell?.numericValue ?? null,
                                  prevCell.numericValue
                                )
                              : null;
                          return (
                            <div
                              key={ci}
                              className="flex items-center justify-between gap-2 text-[13px]"
                            >
                              <span className="text-muted">{col}</span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-numeric font-semibold ${
                                    cell?.isNegative ? "text-danger" : "text-ink"
                                  }`}
                                >
                                  {cell?.rawText || "—"}
                                </span>
                                {yoy && (
                                  <span
                                    className={`font-numeric rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                      yoy.startsWith("+")
                                        ? "bg-brand-wash text-brand"
                                        : "bg-danger-wash text-danger"
                                    }`}
                                  >
                                    {yoy}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedMeta ? (
                    <div className="space-y-3 text-[13.5px] leading-[1.7]">
                      <div>
                        <div className="text-[12px] font-semibold text-brand">
                          这是什么（大白话）
                        </div>
                        <p className="mt-1 text-ink">{selectedMeta.whatItIs}</p>
                      </div>

                      <div>
                        <div className="text-[12px] font-semibold text-brand">
                          怎么读 / 怎么算
                        </div>
                        <p className="mt-1 text-ink">{selectedMeta.howToRead}</p>
                      </div>

                      {selectedMeta.beginnerTip && (
                        <div className="rounded-[8px] bg-caution-wash px-3.5 py-2.5 text-[12.5px] leading-[1.65] text-caution">
                          <strong>新手容易踩的坑：</strong>
                          {selectedMeta.beginnerTip}
                        </div>
                      )}

                      {selectedMeta.crossLink && (
                        <div className="rounded-[8px] border border-brand/30 bg-brand-wash/60 p-3.5 space-y-2">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                            三张表联动：{selectedMeta.crossLink.badge}
                          </div>
                          <p className="text-[12.5px] leading-[1.6] text-ink">
                            {selectedMeta.crossLink.targetHint}
                          </p>
                          {selectedMeta.crossLink.targetStatement !==
                            activeTable.statementKey && (
                            <button
                              type="button"
                              onClick={() =>
                                jumpCrossLink(
                                  selectedMeta.crossLink!.targetStatement,
                                  selectedMeta.crossLink!.group
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-[6px] bg-brand px-3 py-1.5 text-[12px] font-medium text-on-brand hover:bg-brand-hover"
                            >
                              跳到对应报表查看勾稽行
                              <ArrowRightLeft className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-[8px] bg-inset p-3.5 text-[13px] leading-[1.65] text-muted">
                      这是 {snapshot.companyName} 结合自身业务在 SEC 报表中单列的细分科目。你可以结合它所在的上下区块位置与同期变动幅度理解，或点上方「财报目录与附注」查看明细拆解。
                    </div>
                  )}
                </>
              ) : (
                <div className="py-10 text-center text-[13.5px] text-muted">
                  点击左侧报表中的任意一行，即可在这里查看大白话释义、同比变动与三表勾稽关系。
                </div>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
