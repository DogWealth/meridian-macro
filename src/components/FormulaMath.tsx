"use client";

import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

const LATEX_SYMBOLS: Record<string, string> = {
  α: "\\alpha", β: "\\beta", γ: "\\gamma", δ: "\\delta", Δ: "\\Delta",
  ε: "\\varepsilon", θ: "\\theta", λ: "\\lambda", μ: "\\mu", π: "\\pi",
  ρ: "\\rho", σ: "\\sigma", φ: "\\phi", ω: "\\omega",
  "≈": "\\approx", "×": "\\times", "÷": "\\div", "≤": "\\le",
  "≥": "\\ge", "→": "\\to", "≠": "\\ne", "±": "\\pm",
  "∑": "\\sum", "∞": "\\infty", "−": "-",
};

// Recognize one ratio with atomic or explicitly grouped operands. Leave
// multi-term slash notation alone when its scope is ambiguous.
const LEGACY_ATOM = "(?:\\([^()]+\\)|[\\p{L}\\d.]+(?:\\s*_\\s*[\\p{L}\\d]+)?)(?:\\^(?:\\{[^{}]+\\}|[\\p{L}\\d]+))?";
const LEGACY_RATIO = new RegExp(
  "^((?:[^=≈]+[=≈]\\s*)?(?:∑\\s*)?)(" + LEGACY_ATOM + ")\\s*/\\s*(" + LEGACY_ATOM + ")$",
  "u"
);

export function normalizeFormulaToLatex(raw: string): string {
  const formula = raw.trim()
    .replace(/^\$\$([\s\S]*)\$\$$|^\$([^$]*)\$$/, "$1$2")
    .replace(/^\\\[([\s\S]*)\\\]$|^\\\(([\s\S]*)\\\)$/, "$1$2")
    .trim();
  if (/\\(?:[a-zA-Z]+|[,;! ])/u.test(formula)) return formula;

  const ratio = formula.match(LEGACY_RATIO);
  const source = ratio
    ? ratio[1] + "\\frac{" + ratio[2] + "}{" + ratio[3] + "}"
    : formula;

  return source
    .replace(/([A-Za-z\dα-ωΔ])\s*_\s*([A-Za-z]+|\d+)/gu, (_, base, sub: string) =>
      base + "_{" + (sub.length > 1 && /^[A-Za-z]+$/.test(sub) ? "\\mathrm{" + sub + "}" : sub) + "}"
    )
    .replace(/(?<![A-Za-z])(?:[A-Z]{2,}\d*|[A-Z]\d+)(?![A-Za-z\d])/g, "\\mathrm{$&}")
    .replace(/[αβγδΔεθλμπρσφω≈×÷≤≥→≠±∑∞−]/gu, (symbol) => LATEX_SYMBOLS[symbol] + " ")
    .replace(/[#%&$]/g, "\\$&")
    .replace(/[（）：，；、。]/gu, (symbol) => "():,;,."["（）：，；、。".indexOf(symbol)])
    .replace(/\p{Script=Han}+(?:[ \t]+\p{Script=Han}+)*/gu, "\\text{$&}");
}

interface FormulaMathProps {
  formula: string;
  displayMode?: boolean;
  className?: string;
}

export function FormulaMath({ formula, displayMode = false, className }: FormulaMathProps) {
  const html = useMemo(() => katex.renderToString(normalizeFormulaToLatex(formula), {
    displayMode,
    throwOnError: false,
    strict: "ignore",
    trust: false,
  }), [displayMode, formula]);

  if (displayMode) {
    return (
      <div className={["min-w-0 overflow-x-auto py-1 text-ink", className].filter(Boolean).join(" ")}>
        <div className="min-w-max" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    );
  }

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
