import type { BusinessModelCategory } from "./types";
import type {
  BankOrdinaryBasis,
  FilingReferenceInfo,
  ShareStructureInfo,
  ValuationDirectFacts,
} from "./valuation-engine";

interface CrossMarketFilingBenchmark {
  ticker: string;
  companyName: string;
  englishName: string;
  market: "港股" | "A股";
  businessModel: BusinessModelCategory;
  accountingStandard: string;
  reportingCurrency: "CNY";
  quoteCurrency: "HKD" | "CNY";
  filingReference: FilingReferenceInfo;
  shareStructure?: ShareStructureInfo;
  bankOrdinaryBasis?: BankOrdinaryBasis;
  directFacts: ValuationDirectFacts;
  teachingAngle: string;
}

const MILLION = 1_000_000;
const PERIOD_END = "2024-12-31";
const REPORT_PERIOD = "FY2024（2024-01-01 至 2024-12-31）";
const HKEX_SEARCH = "https://www.hkexnews.hk/index_c.htm";
const TENCENT_FILING: FilingReferenceInfo = {
  announcementTitle: "腾讯控股 2024 年年度报告",
  reportPeriod: REPORT_PERIOD,
  filingDate: "2025-04-08",
  disclosureExchange: "港交所披露易",
  searchUrl: HKEX_SEARCH,
  documentUrl: "https://www1.hkexnews.hk/listedco/listconews/sehk/2025/0408/2025040800667.pdf",
  sections: [
    { label: "营业收入、归母净利润", location: "合并利润表，第 123 页", pdfPage: 124 },
    { label: "经营现金流、资产购建、租赁本金及付息", location: "合并现金流量表，第 132–133 页", pdfPage: 133 },
    { label: "公司披露资本开支", location: "管理层讨论，第 17 页", pdfPage: 18 },
    {
      label: "管理层定义的全年自由现金流",
      location: "2025-03-19 全年业绩新闻稿，第 1 页",
      pdfPage: 1,
      documentUrl: "https://static.www.tencent.com/uploads/2025/03/19/81cb1f36bec218d27d6e0b24eec012b6.pdf",
    },
    { label: "年内加权稀释股数、股份酬金", location: "附注 13、14，第 199–200 页", pdfPage: 200 },
    { label: "年末已发行、待注销及股份奖励计划持股数", location: "附注 33，第 235–237 页", pdfPage: 236 },
    { label: "现金、流动定期存款与归母权益", location: "合并财务状况表，第 125–126 页", pdfPage: 126 },
    { label: "短期与长期借款及应付票据", location: "附注 43(b)，第 255 页", pdfPage: 256 },
  ],
};

const TENCENT_ISSUED = 9_224_914_953;
const TENCENT_PENDING_CANCELLATION = 9_250_000;
const TENCENT_SHARE_AWARDS = 82_739_793;
const TENCENT_CASH_FLOW = {
  managementFcf: 155_300 * MILLION,
  cashAssetPurchases: (62_927 + 26_394 + 6_727) * MILLION,
  leasePrincipalPaid: 6_369 * MILLION,
  interestPaid: 12_417 * MILLION,
};

const CMB_A_FILING: FilingReferenceInfo = {
  announcementTitle: "招商银行 2024 年年度报告（A 股）",
  reportPeriod: REPORT_PERIOD,
  filingDate: "2025-03-26",
  disclosureExchange: "上交所（巨潮资讯披露全文）",
  searchUrl: "https://www.sse.com.cn/assortment/stock/list/info/announcement/index.shtml?productId=600036",
  documentUrl: "https://static.cninfo.com.cn/finalpage/2025-03-26/1222895154.PDF",
  sections: [
    { label: "营业收入、披露加权 ROE 和每股净资产", location: "主要会计数据和财务指标，第 13–14 页", pdfPage: 14 },
    { label: "A 股和 H 股普通股数", location: "普通股股份变动，第 119 页", pdfPage: 120 },
    { label: "期初期末归母权益、优先股和永续债", location: "合并资产负债表，第 134 页", pdfPage: 135 },
    { label: "普通股净利润及优先股股息、永续债利息", location: "附注 53，第 257 页", pdfPage: 258 },
  ],
};

const CMB_H_FILING: FilingReferenceInfo = {
  announcementTitle: "招商银行 2024 年年度报告（H 股）",
  reportPeriod: REPORT_PERIOD,
  filingDate: "2025-04-16",
  disclosureExchange: "港交所披露易",
  searchUrl: HKEX_SEARCH,
  documentUrl: "https://www.hkexnews.hk/listedco/listconews/sehk/2025/0416/2025041600321.pdf",
  sections: [
    { label: "营业净收入、披露 ROAE 和每股净资产", location: "会计数据与财务指标，第 16–17 页", pdfPage: 17 },
    { label: "A 股和 H 股普通股数", location: "普通股股份变动，第 144 页", pdfPage: 145 },
    { label: "期初期末归母权益、优先股和永续债", location: "合并财务状况表，第 163 页", pdfPage: 164 },
    { label: "普通股净利润及优先股股息、永续债利息", location: "附注 17，第 203 页", pdfPage: 204 },
  ],
};

const CMB_SHARES = {
  aShares: 20_628_944_429,
  hShares: 4_590_901_172,
};
const CMB_SHARE_STRUCTURE: ShareStructureInfo = {
  ...CMB_SHARES,
  totalOrdinaryShares: CMB_SHARES.aShares + CMB_SHARES.hShares,
  note: "每类市净率用该类股价（折为 CNY）除以全行普通股每股净资产。该类股价乘总股数得到对应估值口径的隐含市值。A/H 溢价 = A 股价 ÷（H 股价 × HKD→CNY）− 1，采用同日报价和汇率。",
};

const CMB_EQUITY_AND_PROFIT = {
  totalShareholdersEquity: 1_226_014 * MILLION,
  beginningShareholdersEquity: 1_076_370 * MILLION,
  preferenceEquity: 27_468 * MILLION,
  beginningPerpetualEquity: 122_978 * MILLION,
  endingPerpetualEquity: 152_978 * MILLION,
  netProfitToBankShareholders: 148_391 * MILLION,
  preferenceDividends: 996 * MILLION,
  perpetualInterest: 4_585 * MILLION,
};
const beginningOrdinaryEquity = CMB_EQUITY_AND_PROFIT.beginningShareholdersEquity -
  CMB_EQUITY_AND_PROFIT.preferenceEquity - CMB_EQUITY_AND_PROFIT.beginningPerpetualEquity;
const endingOrdinaryEquity = CMB_EQUITY_AND_PROFIT.totalShareholdersEquity -
  CMB_EQUITY_AND_PROFIT.preferenceEquity - CMB_EQUITY_AND_PROFIT.endingPerpetualEquity;
const CMB_BANK_ORDINARY_BASIS: BankOrdinaryBasis = {
  ...CMB_EQUITY_AND_PROFIT,
  beginningOrdinaryEquity,
  endingOrdinaryEquity,
  averageOrdinaryEquity: (beginningOrdinaryEquity + endingOrdinaryEquity) / 2,
  netProfitToOrdinaryShareholders: CMB_EQUITY_AND_PROFIT.netProfitToBankShareholders -
    CMB_EQUITY_AND_PROFIT.preferenceDividends - CMB_EQUITY_AND_PROFIT.perpetualInterest,
  officialReportedRoaePct: 14.49,
  bvpsOrdinaryEnding: 41.46,
  excludesPreferenceAndPerpetual: true,
  basisNote: "普通股 ROE = 归属于普通股股东的净利润 ÷ 期初期末普通股权益的简单平均。年报另行披露加权平均 ROAE。",
};

const CMB_DIRECT_FACTS: ValuationDirectFacts = {
  latestPeriodEnd: PERIOD_END,
  latestFilingForm: "年报",
  latestFiledDate: CMB_A_FILING.filingDate,
  flowPeriodKind: "annual_report_fy",
  flowPeriodLabel: REPORT_PERIOD,
  flowPeriodValid: true,
  flowFallbackNote: null,
  ttmQuarterCount: 0,
  ttmRevenue: 337_488 * MILLION,
  ttmNetIncome: CMB_BANK_ORDINARY_BASIS.netProfitToOrdinaryShareholders,
  ttmOperatingCashFlow: null,
  ttmCapex: null,
  ttmSbc: null,
  dilutedShares: null,
  dilutedSharesSource: null,
  balanceSheetAsOf: PERIOD_END,
  cashAndEquivalents: null,
  cashTag: null,
  shortTermInvestments: null,
  shortTermInvestmentsTag: null,
  cashBasisNote: "银行估值用普通股权益和回报率。存款、放贷及同业融资属于银行日常经营。",
  shortTermDebt: null,
  longTermDebt: null,
  debtTag: null,
  stockholdersEquity: CMB_BANK_ORDINARY_BASIS.totalShareholdersEquity,
  historicalRevenueYoYPct: (337_488 / 339_123 - 1) * 100,
  historicalFcfYoYPct: null,
};

export const CROSS_MARKET_BENCHMARKS: CrossMarketFilingBenchmark[] = [
  {
    ticker: "0700.HK",
    companyName: "腾讯控股",
    englishName: "Tencent Holdings Ltd.",
    market: "港股",
    businessModel: "互联网平台",
    accountingStandard: "IFRS",
    reportingCurrency: "CNY",
    quoteCurrency: "HKD",
    teachingAngle: "从现金流量表复算股东现金流，再用汇率把港币股价换成人民币。",
    filingReference: TENCENT_FILING,
    directFacts: {
      latestPeriodEnd: PERIOD_END,
      latestFilingForm: "年报",
      latestFiledDate: TENCENT_FILING.filingDate,
      flowPeriodKind: "annual_report_fy",
      flowPeriodLabel: REPORT_PERIOD,
      flowPeriodValid: true,
      flowFallbackNote: null,
      ttmQuarterCount: 0,
      ttmRevenue: 660_257 * MILLION,
      ttmNetIncome: 194_073 * MILLION,
      ttmOperatingCashFlow: 258_521 * MILLION,
      ttmCapex: 76_760 * MILLION,
      ttmSbc: 23_424 * MILLION,
      annualCashFlowDetails: TENCENT_CASH_FLOW,
      dilutedShares: 9_408 * MILLION,
      dilutedSharesSource: {
        tag: "IFRS:WeightedAverageNumberOfDilutedShares",
        end: PERIOD_END,
        filed: TENCENT_FILING.filingDate,
        form: "年报附注 13(b)",
      },
      ordinarySharesAtPeriodEnd: {
        issuedShares: TENCENT_ISSUED,
        repurchasedPendingCancellation: TENCENT_PENDING_CANCELLATION,
        heldForShareAwards: TENCENT_SHARE_AWARDS,
        outstandingShares: TENCENT_ISSUED - TENCENT_PENDING_CANCELLATION - TENCENT_SHARE_AWARDS,
      },
      balanceSheetAsOf: PERIOD_END,
      cashAndEquivalents: 132_519 * MILLION,
      cashTag: "IFRS:CashAndCashEquivalents",
      shortTermInvestments: 192_977 * MILLION,
      shortTermInvestmentsTag: "IFRS:CurrentTermDeposits",
      cashBasisNote: "核验总现金采用现金及现金等价物加流动定期存款。公司管理层的总现金还包括其他期限存款及理财产品。",
      shortTermDebt: (52_885 + 8_623) * MILLION,
      longTermDebt: (146_521 + 130_586) * MILLION,
      debtTag: "IFRS:BorrowingsAndNotesPayable",
      stockholdersEquity: 973_548 * MILLION,
      historicalRevenueYoYPct: (660_257 / 609_015 - 1) * 100,
      // FY2023 uses the same audited cash-flow rows as the FY2024 equity-side model.
      historicalFcfYoYPct: (
        (258_521 - 96_048 - 6_369 - 12_417) / (221_962 - 21_008 - 26_042 - 357 - 6_652 - 11_478) - 1
      ) * 100,
    },
  },
  {
    ticker: "600036.SS",
    companyName: "招商银行（A 股）",
    englishName: "China Merchants Bank Co., Ltd. (A Share)",
    market: "A股",
    businessModel: "银行与金融",
    accountingStandard: "CAS（中国企业会计准则）",
    reportingCurrency: "CNY",
    quoteCurrency: "CNY",
    teachingAngle: "从期初和期末权益中扣除优先股、永续债，复算普通股回报率。",
    filingReference: CMB_A_FILING,
    shareStructure: { ...CMB_SHARE_STRUCTURE, companionTicker: "3968.HK" },
    bankOrdinaryBasis: CMB_BANK_ORDINARY_BASIS,
    directFacts: CMB_DIRECT_FACTS,
  },
  {
    ticker: "3968.HK",
    companyName: "招商银行（H 股）",
    englishName: "China Merchants Bank Co., Ltd. (H Share)",
    market: "港股",
    businessModel: "银行与金融",
    accountingStandard: "IFRS",
    reportingCurrency: "CNY",
    quoteCurrency: "HKD",
    teachingAngle: "把 H 股价折成人民币，比较同一家银行两类普通股的市净率。",
    filingReference: CMB_H_FILING,
    shareStructure: { ...CMB_SHARE_STRUCTURE, companionTicker: "600036.SS" },
    bankOrdinaryBasis: CMB_BANK_ORDINARY_BASIS,
    directFacts: {
      ...CMB_DIRECT_FACTS,
      latestFiledDate: CMB_H_FILING.filingDate,
      ttmRevenue: 337_121 * MILLION,
      historicalRevenueYoYPct: (337_121 / 339_078 - 1) * 100,
    },
  },
];

export function findCrossMarketBenchmark(ticker: string): CrossMarketFilingBenchmark | undefined {
  const normalized = ticker.trim().toUpperCase();
  return CROSS_MARKET_BENCHMARKS.find((benchmark) => benchmark.ticker === normalized);
}
