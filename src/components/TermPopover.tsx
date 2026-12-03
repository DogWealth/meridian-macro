"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { ECONOMICS_GLOSSARY } from "@/lib/economics-glossary";
import type { PrimerInlineTerm } from "@/lib/types";

const TERM_MASTERY_KEY = "dailydesk:term-mastery:v1";

export function useTermMastery() {
  const [termMastery, setTermMastery] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(TERM_MASTERY_KEY);
      if (!stored) return;
      const parsed: unknown = JSON.parse(stored);
      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        Object.values(parsed).every((v) => typeof v === "boolean")
      ) {
        setTermMastery(parsed as Record<string, boolean>);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTermMastery = useCallback((term: string) => {
    setTermMastery((prev) => {
      const next = { ...prev, [term]: !prev[term] };
      try {
        window.localStorage.setItem(TERM_MASTERY_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return { termMastery, toggleTermMastery };
}

export function useMergedEditorialTerms(chapterTerms?: PrimerInlineTerm[]) {
  return useMemo(() => {
    const byTerm = new Map<string, PrimerInlineTerm>();
    for (const term of [...(chapterTerms ?? []), ...ECONOMICS_GLOSSARY]) {
      if (!byTerm.has(term.term)) byTerm.set(term.term, term);
    }
    return [...byTerm.values()];
  }, [chapterTerms]);
}

export function useTermPopover() {
  const [term, setTerm] = useState<PrimerInlineTerm | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (term) cardRef.current?.focus({ preventScroll: true });
  }, [term]);

  const openTerm = (next: PrimerInlineTerm) => {
    const trigger = document.activeElement;
    triggerRef.current = trigger instanceof HTMLElement ? trigger : null;
    setTerm(next);
    if (term === next) cardRef.current?.focus({ preventScroll: true });
  };

  const closeTerm = () => {
    setTerm(null);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return { term, setTerm, cardRef, openTerm, closeTerm };
}

export function TermPopover({
  term,
  cardRef,
  mastered,
  onToggleMastered,
  onClose,
}: {
  term: PrimerInlineTerm;
  cardRef: React.RefObject<HTMLElement | null>;
  mastered: boolean;
  onToggleMastered: () => void;
  onClose: () => void;
}) {
  if (typeof document === "undefined") return null;

  return createPortal(
    <aside
      ref={cardRef}
      aria-labelledby="reader-term-title"
      aria-describedby="reader-term-definition"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-h-[45vh] max-w-xl overflow-y-auto overscroll-contain rounded-[10px] border border-rule bg-paper p-4 shadow-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="reader-term-title" className="font-editorial text-[18px] font-bold text-ink">
            {term.term}
          </h3>
          {term.englishTerm && (
            <p className="mt-0.5 text-[12px] text-muted">{term.englishTerm}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭术语卡片"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[5px] text-muted hover:bg-inset hover:text-ink"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <p id="reader-term-definition" className="mt-2 text-[14px] leading-[1.7] text-ink">
        {term.shortDefinition}
      </p>
      {term.intuitionNote && (
        <p className="mt-2 rounded-[6px] bg-inset px-3 py-2 text-[13px] leading-[1.7] text-muted">
          <span className="font-semibold text-brand">生活直觉：</span>
          {term.intuitionNote}
        </p>
      )}
      <button
        type="button"
        aria-pressed={mastered}
        onClick={onToggleMastered}
        className="mt-3 min-h-8 rounded-[5px] border border-rule px-3 text-[13px] font-medium text-brand hover:border-brand hover:bg-brand-wash"
      >
        {mastered ? "已掌握 · 标回生词" : "我懂了"}
      </button>
    </aside>,
    document.body
  );
}
