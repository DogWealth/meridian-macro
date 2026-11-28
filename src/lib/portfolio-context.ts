// Shared client-safe reader for the user's saved Household Allocation profile
// Allows ValuationLabPanel to compute REAL portfolio exposure overlap instead of static mock checkboxes.

export interface SavedHouseholdProfile {
  source: "saved_sandbox" | "unconfigured";
  baseCurrency: "CNY" | "USD";
  totalAssets: number;
  investableAssets: number;
  usEquityPct: number;
  cnHkEquityPct: number;
  bondPct: number;
  goldPct: number;
  cashPct: number;
  fxExposurePct: number;
  annualFeePct: number;
}

export const HOUSEHOLD_INPUT_STORAGE_KEY = "dailydesk:allocation-sandbox-input:v1";
export const REBALANCE_LOGS_STORAGE_KEY = "dailydesk:rebalance-logs:v1";
export const SPACED_REVIEWS_STORAGE_KEY = "dailydesk:spaced-reviews:v1";
export const SAVED_VALUATIONS_STORAGE_KEY = "dailydesk:saved-valuations:v1";

export function readSavedHouseholdProfile(): SavedHouseholdProfile {
  if (typeof window === "undefined") {
    return {
      source: "unconfigured",
      baseCurrency: "CNY",
      totalAssets: 0,
      investableAssets: 0,
      usEquityPct: 0,
      cnHkEquityPct: 0,
      bondPct: 0,
      goldPct: 0,
      cashPct: 0,
      fxExposurePct: 0,
      annualFeePct: 0,
    };
  }

  try {
    const raw = window.localStorage.getItem(HOUSEHOLD_INPUT_STORAGE_KEY);
    if (!raw) {
      return {
        source: "unconfigured",
        baseCurrency: "CNY",
        totalAssets: 0,
        investableAssets: 0,
        usEquityPct: 0,
        cnHkEquityPct: 0,
        bondPct: 0,
        goldPct: 0,
        cashPct: 0,
        fxExposurePct: 0,
        annualFeePct: 0,
      };
    }
    const parsed = JSON.parse(raw) as {
      baseCurrency?: "CNY" | "USD";
      totalFinancialAssets?: number;
      monthlyEssentialExpense?: number;
      emergencyMonths?: number;
      nearTermExpenseAmount?: number;
      nearTermExpenseCurrency?: "CNY" | "USD";
      usdToCnyRate?: number;
      weights?: {
        usEquityPct?: number;
        cnHkEquityPct?: number;
        shortBondPct?: number;
        longBondPct?: number;
        goldPct?: number;
        cashPct?: number;
      };
      fxExposurePct?: number;
      annualFeePct?: number;
    };

    const baseCurrency: "CNY" | "USD" =
      parsed.baseCurrency === "USD" ? "USD" : "CNY";
    const totalAssets = Number(parsed.totalFinancialAssets) || 0;
    const fxRate = Number(parsed.usdToCnyRate) > 0 ? Number(parsed.usdToCnyRate) : 7.25;
    const emergencyReserve =
      (Number(parsed.monthlyEssentialExpense) || 0) *
      (Number(parsed.emergencyMonths) || 0);
    let nearTermBase = Number(parsed.nearTermExpenseAmount) || 0;
    if (
      parsed.nearTermExpenseCurrency &&
      parsed.nearTermExpenseCurrency !== baseCurrency
    ) {
      nearTermBase =
        baseCurrency === "CNY"
          ? nearTermBase * fxRate
          : nearTermBase / fxRate;
    }
    const investableAssets = Math.max(0, totalAssets - emergencyReserve - nearTermBase);

    const w = parsed.weights ?? {};
    const usEquityPct = Number(w.usEquityPct) || 0;
    const cnHkEquityPct = Number(w.cnHkEquityPct) || 0;
    const bondPct = (Number(w.shortBondPct) || 0) + (Number(w.longBondPct) || 0);
    const goldPct = Number(w.goldPct) || 0;
    const cashPct = Number(w.cashPct) || 0;

    return {
      source: "saved_sandbox",
      baseCurrency,
      totalAssets,
      investableAssets,
      usEquityPct,
      cnHkEquityPct,
      bondPct,
      goldPct,
      cashPct,
      fxExposurePct: Number(parsed.fxExposurePct) || 0,
      annualFeePct: Number(parsed.annualFeePct) || 0,
    };
  } catch {
    return {
      source: "unconfigured",
      baseCurrency: "CNY",
      totalAssets: 0,
      investableAssets: 0,
      usEquityPct: 0,
      cnHkEquityPct: 0,
      bondPct: 0,
      goldPct: 0,
      cashPct: 0,
      fxExposurePct: 0,
      annualFeePct: 0,
    };
  }
}
