import {
  ALLOCATION_PRESETS,
  computeBalanceSheet,
  sanitizeAllocationInput,
  type HouseholdAllocationInput,
} from "./allocation-engine";
import { readLocalStorage } from "./format";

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
  const saved = readLocalStorage<Partial<HouseholdAllocationInput> & {
    emergencyMonths?: number;
    nearTermExpenseAmount?: number;
    nearTermExpenseCurrency?: "CNY" | "USD";
    annualFeePct?: number;
  } | null>(HOUSEHOLD_INPUT_STORAGE_KEY, null);

  if (!saved?.weights || typeof saved.totalFinancialAssets !== "number") {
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

  const input = sanitizeAllocationInput({
    ...ALLOCATION_PRESETS[0].input,
    ...saved,
    emergencyMonthsTarget: saved.emergencyMonthsTarget ?? saved.emergencyMonths ?? 0,
    nearTermObligations1to3Y: saved.nearTermObligations1to3Y ?? saved.nearTermExpenseAmount ?? 0,
    nearTermObligationCurrency: saved.nearTermObligationCurrency ?? saved.nearTermExpenseCurrency ?? saved.baseCurrency ?? "CNY",
    annualFeeBps: saved.annualFeeBps ?? (saved.annualFeePct ?? 0) * 100,
  });
  const sheet = computeBalanceSheet(input);
  const { usEquityPct, cnHkEquityPct, shortBondPct, longBondPct, goldPct, cashPct } = sheet.normalizedWeights;
  return {
    source: "saved_sandbox",
    baseCurrency: input.baseCurrency,
    totalAssets: input.totalFinancialAssets,
    investableAssets: sheet.investableCapital,
    usEquityPct,
    cnHkEquityPct,
    bondPct: shortBondPct + longBondPct,
    goldPct,
    cashPct,
    fxExposurePct: input.fxExposurePct,
    annualFeePct: input.annualFeeBps / 100,
  };
}
