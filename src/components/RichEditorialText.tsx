"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import type { BriefingEvidence, PrimerInlineTerm } from "@/lib/types";

interface RichEditorialTextProps {
  text: string;
  evidenceMap: Map<string, BriefingEvidence>;
  terms?: PrimerInlineTerm[];
  activeTermId?: string | null;
  onSelectTerm?: (term: PrimerInlineTerm) => void;
  className?: string;
}

interface Segment {
  kind: "text" | "evidence" | "term";
  value: string;
  evidenceId?: string;
  term?: PrimerInlineTerm;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseTextSegments(
  text: string | undefined | null,
  terms?: PrimerInlineTerm[]
): Segment[] {
  if (typeof text !== "string" || text.length === 0) {
    return [];
  }
  // First split by [eN] citation tokens
  const citationRegex = /(\[e\d+\])/g;
  const rawParts = text.split(citationRegex).filter(Boolean);

  // Build matcher for inline textbook terms (highlight first occurrence per paragraph)
  const termEntries: Array<{ needle: string; term: PrimerInlineTerm }> = [];
  if (terms && terms.length > 0) {
    for (const t of terms) {
      if (t.term) termEntries.push({ needle: t.term, term: t });
      for (const alias of t.aliases ?? []) {
        if (alias) termEntries.push({ needle: alias, term: t });
      }
    }
    termEntries.sort((a, b) => b.needle.length - a.needle.length);
  }

  const matchedTermIds = new Set<string>();
  const termRegex =
    termEntries.length > 0
      ? new RegExp(
          `(${termEntries.map((e) => escapeRegExp(e.needle)).join("|")})`,
          "g"
        )
      : null;

  const segments: Segment[] = [];

  for (const part of rawParts) {
    const citeMatch = part.match(/^\[(e\d+)\]$/);
    if (citeMatch) {
      segments.push({
        kind: "evidence",
        value: citeMatch[1],
        evidenceId: citeMatch[1],
      });
      continue;
    }

    if (!termRegex) {
      segments.push({ kind: "text", value: part });
      continue;
    }

    let lastIndex = 0;
    termRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = termRegex.exec(part)) !== null) {
      const needle = m[0];
      const entry = termEntries.find((e) => e.needle === needle);
      if (!entry || matchedTermIds.has(entry.term.id)) {
        continue;
      }
      if (m.index > lastIndex) {
        segments.push({
          kind: "text",
          value: part.slice(lastIndex, m.index),
        });
      }
      matchedTermIds.add(entry.term.id);
      segments.push({
        kind: "term",
        value: needle,
        term: entry.term,
      });
      lastIndex = m.index + needle.length;
    }

    if (lastIndex < part.length) {
      segments.push({ kind: "text", value: part.slice(lastIndex) });
    }
  }

  return segments;
}

export function RichEditorialText({
  text,
  evidenceMap,
  terms,
  activeTermId,
  onSelectTerm,
  className,
}: RichEditorialTextProps) {
  const [openEvidenceId, setOpenEvidenceId] = useState<string | null>(null);

  const segments = useMemo(
    () => parseTextSegments(text, terms),
    [text, terms]
  );

  const activeEvidence = openEvidenceId
    ? evidenceMap.get(openEvidenceId) ?? null
    : null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === "text") {
          return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
        }

        if (seg.kind === "term" && seg.term) {
          const isSelected = activeTermId === seg.term.id;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectTerm?.(seg.term!)}
              title={`${seg.term.term}${seg.term.englishTerm ? ` (${seg.term.englishTerm})` : ""}：点击查看术语注`}
              className={`inline cursor-pointer rounded-[3px] px-0.5 text-left underline decoration-dotted underline-offset-4 transition ${
                isSelected
                  ? "bg-brand-wash font-medium text-brand decoration-brand"
                  : "text-ink decoration-brand/60 hover:bg-brand-wash/70 hover:text-brand"
              }`}
            >
              {seg.value}
            </button>
          );
        }

        if (seg.kind === "evidence" && seg.evidenceId) {
          const ev = evidenceMap.get(seg.evidenceId);
          if (!ev) {
            return (
              <span
                key={idx}
                className="font-numeric mx-0.5 text-[12px] text-muted"
              >
                [{seg.evidenceId}]
              </span>
            );
          }
          const isOpen = openEvidenceId === seg.evidenceId;
          return (
            <button
              key={idx}
              type="button"
              onClick={() =>
                setOpenEvidenceId(isOpen ? null : seg.evidenceId!)
              }
              title={`${ev.source} · ${ev.title}`}
              aria-expanded={isOpen}
              className={`font-numeric mx-0.5 inline-flex items-center rounded-[4px] border px-1.5 py-0 text-[11px] leading-[1.6] align-baseline transition ${
                isOpen
                  ? "border-brand bg-brand text-on-brand"
                  : "border-rule bg-surface text-brand hover:border-brand hover:bg-brand-wash"
              }`}
            >
              {seg.evidenceId}
            </button>
          );
        }

        return null;
      })}

      {activeEvidence && (
        <span className="mt-2.5 block rounded-[8px] border border-rule bg-surface p-3.5 text-[14px] leading-[1.65] text-ink shadow-xs">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="font-numeric mr-2 rounded-[4px] bg-brand-wash px-1.5 py-0.5 text-[11px] font-semibold text-brand">
                {activeEvidence.id}
              </span>
              <span className="font-medium text-ink">
                {activeEvidence.source}
              </span>
              {activeEvidence.period && (
                <span className="ml-1.5 text-[12px] text-muted">
                  （{activeEvidence.period}）
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setOpenEvidenceId(null)}
              aria-label="关闭证据卡片"
              className="shrink-0 rounded p-0.5 text-muted hover:bg-inset hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
          <span className="mt-1.5 block font-medium text-ink">
            {activeEvidence.title}
          </span>
          {activeEvidence.excerpt && (
            <span className="mt-1 block text-[13px] leading-[1.6] text-muted">
              “{activeEvidence.excerpt}”
            </span>
          )}
          <a
            href={activeEvidence.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline underline-offset-4"
          >
            <span>查看原始来源</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </span>
      )}
    </span>
  );
}
