import type {
  BusinessModelCategory,
  EarningsBalanceHighlight,
  EarningsQuarterMetric,
} from "./types";

export interface SampleCompanyConfig {
  ticker: string;
  cik: string;
  companyName: string;
  englishName: string;
  market: "美股";
  currency: "USD";
  businessModel: BusinessModelCategory;
  teachingAngle: string;
}

export const SAMPLE_COMPANIES: SampleCompanyConfig[] = [
  {
    ticker: "NVDA",
    cik: "0001045810",
    companyName: "英伟达",
    englishName: "NVIDIA Corp.",
    market: "美股",
    currency: "USD",
    businessModel: "芯片半导体",
    teachingAngle: "看懂高景气周期下的毛利率、存货与数据中心现金流转化",
  },
  {
    ticker: "MSFT",
    cik: "0000789019",
    companyName: "微软",
    englishName: "Microsoft Corp.",
    market: "美股",
    currency: "USD",
    businessModel: "SaaS 订阅软件",
    teachingAngle: "看懂 AI 资本开支（CapEx）暴涨如何影响自由现金流与利润率",
  },
  {
    ticker: "AAPL",
    cik: "0000320193",
    companyName: "苹果",
    englishName: "Apple Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "消费与零售",
    teachingAngle: "看懂高粘性硬件+服务生态的负营运资金与超高自由现金流",
  },
  {
    ticker: "META",
    cik: "0001326801",
    companyName: "Meta Platforms",
    englishName: "Meta Platforms, Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "互联网平台",
    teachingAngle: "看懂广告印钞机如何为 AI 资本开支输血与 SBC 股权激励成本",
  },
  {
    ticker: "AMZN",
    cik: "0001018724",
    companyName: "亚马逊",
    englishName: "Amazon.com, Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "互联网平台",
    teachingAngle: "看懂零售低毛利与 AWS 高利润并存时的经营现金流质量",
  },
  {
    ticker: "GOOGL",
    cik: "0001652044",
    companyName: "谷歌母公司 Alphabet",
    englishName: "Alphabet Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "互联网平台",
    teachingAngle: "看懂搜索现金牛、云业务爬坡与折旧摊销上升的利润权衡",
  },
  {
    ticker: "TSLA",
    cik: "0001318605",
    companyName: "特斯拉",
    englishName: "Tesla, Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "高端制造",
    teachingAngle: "看懂重资产制造的价格战、汽车毛利率与资本开支周期",
  },
  {
    ticker: "COST",
    cik: "0000909832",
    companyName: "开市客 Costco",
    englishName: "Costco Wholesale Corp.",
    market: "美股",
    currency: "USD",
    businessModel: "消费与零售",
    teachingAngle: "看懂极低商品毛利率却极稳现金流的会员费商业模式",
  },
  {
    ticker: "CRM",
    cik: "0001108524",
    companyName: "赛富时 Salesforce",
    englishName: "Salesforce, Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "SaaS 订阅软件",
    teachingAngle: "看懂典型 SaaS 的高毛利、递延收入与 SBC 对真实利润的稀释",
  },
  {
    ticker: "AVGO",
    cik: "0001730168",
    companyName: "博通 Broadcom",
    englishName: "Broadcom Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "芯片半导体",
    teachingAngle: "看懂并购型半导体巨头的无形资产摊销、GAAP 与现金流差异",
  },
  {
    ticker: "JPM",
    cik: "0000019617",
    companyName: "摩根大通",
    englishName: "JPMorgan Chase & Co.",
    market: "美股",
    currency: "USD",
    businessModel: "银行与金融",
    teachingAngle: "看懂银行股为什么不看传统毛利率与自由现金流，而看利差与资本",
  },
  {
    ticker: "LLY",
    cik: "0000059478",
    companyName: "礼来 Eli Lilly",
    englishName: "Eli Lilly and Co.",
    market: "美股",
    currency: "USD",
    businessModel: "医药与生物",
    teachingAngle: "看懂创新药高研发投入、高毛利与爆款放量后的产能资本开支",
  },
  {
    ticker: "XOM",
    cik: "0000034088",
    companyName: "埃克森美孚",
    englishName: "Exxon Mobil Corp.",
    market: "美股",
    currency: "USD",
    businessModel: "能源与电力",
    teachingAngle: "看懂上游油气开采+中游炼化一体化巨头在油价周期里的现金流缓冲垫",
  },
  {
    ticker: "WMT",
    cik: "0000104169",
    companyName: "沃尔玛",
    englishName: "Walmart Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "消费与零售",
    teachingAngle: "看懂超大商超如何用低毛利、高存货周转和集中采购赚取稳健现金流",
  },
  {
    ticker: "FCX",
    cik: "0000831259",
    companyName: "自由港迈克墨伦",
    englishName: "Freeport-McMoRan Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "资源与基建",
    teachingAngle: "看懂上游铜矿龙头如何随国际铜价、矿石品位与开采成本放大盈利弹性",
  },
  {
    ticker: "NEE",
    cik: "0000753308",
    companyName: "NextEra Energy",
    englishName: "NextEra Energy, Inc.",
    market: "美股",
    currency: "USD",
    businessModel: "能源与电力",
    teachingAngle: "看懂受监管电网与新能源开发并存时的资本开支、负债率与稳定现金流",
  },
];

const SEC_HEADERS = {
  "User-Agent": "MeridianMacro/1.0 (contact@meridianmacro.org)",
  Accept: "application/json",
};

interface RawFactItem {
  start?: string;
  end: string;
  val: number;
  form?: string;
  filed?: string;
  accn?: string;
  fy?: number;
  fp?: string;
}

function daysBetween(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.round((e - s) / 86400000);
}

function round1(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 10) / 10;
}

function round2(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

function collectFlowFacts(
  gaap: Record<string, { units?: Record<string, RawFactItem[]> }>,
  tagNames: string[],
  unit = "USD"
): RawFactItem[] {
  const all: RawFactItem[] = [];
  for (const tag of tagNames) {
    const arr = gaap[tag]?.units?.[unit];
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (
        item &&
        item.start &&
        item.end &&
        typeof item.val === "number" &&
        (item.form === "10-Q" || item.form === "10-K")
      ) {
        all.push(item);
      }
    }
  }
  return all;
}

/**
 * Extracts standalone quarterly values by end date.
 * Automatically de-cumulates 6M / 9M / 12M YTD flows into standalone Q2 / Q3 / Q4
 * whenever an exact standalone 3M fact is absent (standard for US-GAAP cash flows & Q4).
 * Keeps the latest restated/comparative numeric value while preserving the original
 * filing date & form so comparative columns in next year's 10-Q never overwrite disclosure date.
 */
function buildQuarterlySeries(
  facts: RawFactItem[]
): Map<
  string,
  { val: number; form: string; filed: string; accn?: string; derived: boolean }
> {
  // Keep latest value for each (start, end) pair, but preserve the earliest original filing date/form
  const bySpan = new Map<
    string,
    RawFactItem & { originalFiled?: string; originalForm?: string; originalAccn?: string }
  >();
  for (const f of facts) {
    const key = `${f.start}|${f.end}`;
    const prev = bySpan.get(key);
    if (!prev) {
      bySpan.set(key, {
        ...f,
        originalFiled: f.filed || "",
        originalForm: f.form || "10-Q",
        originalAccn: f.accn,
      });
    } else {
      const earliestIsNew =
        Boolean(f.filed) &&
        (!prev.originalFiled || (f.filed || "") < prev.originalFiled);
      const originalFiled = earliestIsNew ? f.filed || "" : prev.originalFiled;
      const originalForm = earliestIsNew
        ? f.form || prev.originalForm
        : prev.originalForm;
      const originalAccn = earliestIsNew ? f.accn || prev.originalAccn : prev.originalAccn;

      if ((f.filed || "") >= (prev.filed || "")) {
        bySpan.set(key, {
          ...f,
          originalFiled,
          originalForm,
          originalAccn,
        });
      } else {
        bySpan.set(key, {
          ...prev,
          originalFiled,
          originalForm,
          originalAccn,
        });
      }
    }
  }

  const standalone = new Map<
    string,
    { val: number; form: string; filed: string; accn?: string; derived: boolean }
  >();
  const ytdByStart = new Map<
    string,
    Array<
      RawFactItem & {
        originalFiled?: string;
        originalForm?: string;
        originalAccn?: string;
      }
    >
  >();

  for (const f of bySpan.values()) {
    const d = daysBetween(f.start!, f.end);
    if (d >= 75 && d <= 105) {
      const prev = standalone.get(f.end);
      if (!prev || (f.filed || "") >= prev.filed) {
        standalone.set(f.end, {
          val: f.val,
          form: f.originalForm || f.form || "10-Q",
          filed: f.originalFiled || f.filed || "",
          accn: f.originalAccn || f.accn,
          derived: false,
        });
      }
    }
    if (d >= 75 && d <= 385) {
      const list = ytdByStart.get(f.start!) ?? [];
      list.push(f);
      ytdByStart.set(f.start!, list);
    }
  }

  // De-cumulate YTD sequences sharing the exact same fiscal-year start date
  for (const list of ytdByStart.values()) {
    list.sort((a, b) => a.end.localeCompare(b.end));
    for (let i = 1; i < list.length; i++) {
      const cur = list[i];
      if (standalone.has(cur.end)) continue;
      // Find predecessor with same start date ending ~90 days before cur.end
      const prev = [...list.slice(0, i)]
        .reverse()
        .find((p) => {
          const gap = daysBetween(p.end, cur.end);
          return gap >= 75 && gap <= 108;
        });
      if (prev) {
        standalone.set(cur.end, {
          val: cur.val - prev.val,
          form: cur.originalForm || cur.form || "10-K",
          filed: cur.originalFiled || cur.filed || "",
          accn: cur.originalAccn || cur.accn,
          derived: true,
        });
      }
    }
  }

  return standalone;
}

function getLatestInstantValue(
  gaap: Record<string, { units?: Record<string, RawFactItem[]> }>,
  tagNames: string[]
): { end: string; val: number; tag: string } | null {
  let best: { end: string; filed: string; val: number; tag: string } | null =
    null;
  for (const tag of tagNames) {
    const arr = gaap[tag]?.units?.USD;
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (
        !item ||
        !item.end ||
        typeof item.val !== "number" ||
        (item.form !== "10-Q" && item.form !== "10-K")
      ) {
        continue;
      }
      if (
        !best ||
        item.end > best.end ||
        (item.end === best.end && (item.filed || "") > best.filed)
      ) {
        best = {
          end: item.end,
          filed: item.filed || "",
          val: item.val,
          tag,
        };
      }
    }
  }
  return best ? { end: best.end, val: best.val, tag: best.tag } : null;
}

export interface LiveSecCompanySnapshot {
  config: SampleCompanyConfig;
  entityName: string;
  secUrl: string;
  quarters: EarningsQuarterMetric[];
  balanceSheet: EarningsBalanceHighlight;
  cashTag?: string | null;
  debtTag?: string | null;
  fetchedAt: string;
}

export async function fetchSecCompanySnapshot(
  tickerOrConfig: string | SampleCompanyConfig
): Promise<LiveSecCompanySnapshot | null> {
  const cfg =
    typeof tickerOrConfig === "string"
      ? SAMPLE_COMPANIES.find(
          (c) => c.ticker.toUpperCase() === tickerOrConfig.toUpperCase()
        )
      : tickerOrConfig;
  if (!cfg) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cfg.cik}.json`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: SEC_HEADERS,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      entityName?: string;
      facts?: {
        "us-gaap"?: Record<string, { units?: Record<string, RawFactItem[]> }>;
      };
    };
    const gaap = json.facts?.["us-gaap"] ?? {};

    const revMap = buildQuarterlySeries(
      collectFlowFacts(gaap, [
        "Revenues",
        "RevenueFromContractWithCustomerExcludingAssessedTax",
        "SalesRevenueNet",
        "RevenueFromContractWithCustomerIncludingAssessedTax",
      ])
    );
    const gpMap = buildQuarterlySeries(collectFlowFacts(gaap, ["GrossProfit"]));
    const opMap = buildQuarterlySeries(
      collectFlowFacts(gaap, ["OperatingIncomeLoss"])
    );
    const niMap = buildQuarterlySeries(
      collectFlowFacts(gaap, ["NetIncomeLoss", "ProfitLoss"])
    );
    const ocfMap = buildQuarterlySeries(
      collectFlowFacts(gaap, [
        "NetCashProvidedByUsedInOperatingActivities",
        "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations",
      ])
    );
    const capexMap = buildQuarterlySeries(
      collectFlowFacts(gaap, [
        "PaymentsToAcquirePropertyPlantAndEquipment",
        "PaymentsToAcquireProductiveAssets",
        "PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets",
      ])
    );
    const sbcMap = buildQuarterlySeries(
      collectFlowFacts(gaap, [
        "ShareBasedCompensation",
        "AllocatedShareBasedCompensationExpense",
      ])
    );
    const epsMap = buildQuarterlySeries(
      collectFlowFacts(gaap, ["EarningsPerShareDiluted"], "USD/shares")
    );

    // Anchor on union of revenue & net income period ends
    const endSet = new Set<string>([...revMap.keys(), ...niMap.keys()]);
    const allEnds = [...endSet].sort();
    const recentEnds = allEnds.slice(-10);

    const rawQuarters: EarningsQuarterMetric[] = recentEnds.map((end) => {
      const r = revMap.get(end);
      const gp = gpMap.get(end);
      const op = opMap.get(end);
      const ni = niMap.get(end);
      const ocf = ocfMap.get(end);
      const cap = capexMap.get(end);
      const sbc = sbcMap.get(end);
      const eps = epsMap.get(end);

      const revenue = r?.val ?? null;
      const grossProfit = gp?.val ?? null;
      const operatingIncome = op?.val ?? null;
      const netIncome = ni?.val ?? null;
      const operatingCashFlow = ocf?.val ?? null;
      const capex = cap ? Math.abs(cap.val) : null;
      const freeCashFlow =
        operatingCashFlow !== null && capex !== null
          ? operatingCashFlow - capex
          : null;

      const grossMarginPct =
        revenue && grossProfit !== null
          ? round1((grossProfit / revenue) * 100)
          : null;
      const operatingMarginPct =
        revenue && operatingIncome !== null
          ? round1((operatingIncome / revenue) * 100)
          : null;
      const netMarginPct =
        revenue && netIncome !== null
          ? round1((netIncome / revenue) * 100)
          : null;
      const fcfMarginPct =
        revenue && freeCashFlow !== null
          ? round1((freeCashFlow / revenue) * 100)
          : null;
      const fcfToNetIncomePct =
        netIncome && netIncome > 0 && freeCashFlow !== null
          ? round1((freeCashFlow / netIncome) * 100)
          : null;

      // Compute YoY revenue growth using period ~350-380 days earlier
      let revenueYoYPct: number | null = null;
      if (revenue !== null) {
        const priorEnd = allEnds.find((pe) => {
          const gap = daysBetween(pe, end);
          return gap >= 345 && gap <= 385;
        });
        const priorRev = priorEnd ? revMap.get(priorEnd)?.val ?? null : null;
        if (priorRev && priorRev > 0) {
          revenueYoYPct = round1(((revenue - priorRev) / priorRev) * 100);
        }
      }

      const form = r?.form || ni?.form || "10-Q";
      const filedDate = r?.filed || ni?.filed || "";
      const accessionNumber = r?.accn || ni?.accn || undefined;
      const isDerivedQuarter = Boolean(r?.derived || ocf?.derived || ni?.derived);

      return {
        periodLabel: end.slice(0, 7),
        periodEnd: end,
        form,
        filedDate,
        accessionNumber,
        revenue,
        grossProfit,
        operatingIncome,
        netIncome,
        operatingCashFlow,
        capex,
        freeCashFlow,
        sbc: sbc?.val ?? null,
        epsDiluted: eps ? round2(eps.val) : null,
        grossMarginPct,
        operatingMarginPct,
        netMarginPct,
        fcfMarginPct,
        fcfToNetIncomePct,
        revenueYoYPct,
        isDerivedQuarter,
        sourceNote: isDerivedQuarter
          ? "部分流量科目按 SEC 累计值减前季拆算为单季"
          : "SEC EDGAR XBRL 原表直取单季",
      };
    });

    // Keep latest 6 quarters that have at least revenue or net income
    const quarters = rawQuarters
      .filter((q) => q.revenue !== null || q.netIncome !== null)
      .slice(-6);

    // Prefer pure CashAndCashEquivalentsAtCarryingValue when equally recent so callers
    // know cleanly whether short-term investments are already bundled or separate.
    const pureCash = getLatestInstantValue(gaap, [
      "CashAndCashEquivalentsAtCarryingValue",
    ]);
    const combinedCash = getLatestInstantValue(gaap, [
      "CashCashEquivalentsAndShortTermInvestments",
    ]);
    const cash =
      pureCash && (!combinedCash || pureCash.end >= combinedCash.end)
        ? pureCash
        : combinedCash;

    const debt = getLatestInstantValue(gaap, [
      "LongTermDebtNoncurrent",
      "LongTermDebt",
      "LongTermDebtAndCapitalLeaseObligations",
    ]);
    const ar = getLatestInstantValue(gaap, [
      "AccountsReceivableNetCurrent",
      "ReceivablesNetCurrent",
    ]);
    const inv = getLatestInstantValue(gaap, ["InventoryNet"]);
    const eq = getLatestInstantValue(gaap, ["StockholdersEquity"]);

    const asOfDate =
      cash?.end ||
      eq?.end ||
      quarters[quarters.length - 1]?.periodEnd ||
      new Date().toISOString().slice(0, 10);

    return {
      config: cfg,
      entityName: json.entityName || cfg.englishName,
      secUrl: `https://www.sec.gov/edgar/browse/?CIK=${cfg.cik}`,
      quarters,
      balanceSheet: {
        asOfDate,
        cashAndEquivalents: cash?.val ?? null,
        longTermDebt: debt?.val ?? null,
        accountsReceivable: ar?.val ?? null,
        inventory: inv?.val ?? null,
        stockholdersEquity: eq?.val ?? null,
      },
      cashTag: cash?.tag ?? null,
      debtTag: debt?.tag ?? null,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function formatMoneyCompact(
  val: number | null | undefined,
  currency: "USD" | "CNY" | "HKD" = "USD"
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const prefix = currency === "USD" ? "$" : currency === "HKD" ? "HK$" : "¥";
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${sign}${prefix}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${prefix}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${prefix}${(abs / 1e3).toFixed(0)}K`;
  return `${sign}${prefix}${abs.toFixed(0)}`;
}
