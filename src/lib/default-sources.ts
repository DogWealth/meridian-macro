import type { NewsSource, QuickLink, TodoItem, QuickNote } from "./types";

export const DEFAULT_NEWS_SOURCES: NewsSource[] = [
  {
    id: "zh-macro-google",
    name: "中美宏观与股债精选（中文）",
    url: "https://news.google.com/rss/search?q=%E7%BE%8E%E8%81%94%E5%82%A8+OR+%E5%A4%AE%E8%A1%8C+OR+A%E8%82%A1+OR+%E7%BE%8E%E8%82%A1+when:2d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
    category: "市场与资产",
    region: "CN",
    description: "聚合财联社、证券时报、澎湃等中美宏观与 A 股/美股实时要闻",
    enabled: true,
  },
  {
    id: "chinanews-finance",
    name: "中新网财经",
    url: "https://www.chinanews.com.cn/rss/finance.xml",
    category: "增长与通胀",
    region: "CN",
    description: "国内宏观经济数据、产业政策、港股与 A 股要闻（中文）",
    enabled: true,
  },
  {
    id: "fed-monetary",
    name: "美联储货币政策公告 (Fed)",
    url: "https://www.federalreserve.gov/feeds/press_monetary.xml",
    category: "货币与利率",
    region: "US",
    description: "美联储一手利率决议、贴现率会议纪要与货币政策声明",
    enabled: true,
  },
  {
    id: "bea-news",
    name: "美国经济分析局 (BEA)",
    url: "https://apps.bea.gov/rss/rss.xml",
    category: "增长与通胀",
    region: "US",
    description: "美国 GDP、PCE 通胀、个人收支与企业利润官方一手发布",
    enabled: true,
  },
  {
    id: "cnbc-markets",
    name: "CNBC Markets & Economy",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
    category: "市场与资产",
    region: "US",
    description: "华尔街核心市场动态、中美宏观与中国工业/消费追踪（英文）",
    enabled: true,
  },
  {
    id: "ft-markets",
    name: "Financial Times Markets",
    url: "https://www.ft.com/markets?format=rss",
    category: "市场与资产",
    region: "GLOBAL",
    description: "英国金融时报全球股债汇与跨市场定价深度报道（英文）",
    enabled: true,
  },
  {
    id: "bls-latest",
    name: "美国劳工统计局 (BLS)",
    url: "https://www.bls.gov/feed/bls_latest.rss",
    category: "增长与通胀",
    region: "US",
    description: "美国 CPI、PPI、非农就业与失业率官方发布入口",
    enabled: false,
  },
  {
    id: "ecb-press",
    name: "欧洲央行 (ECB)",
    url: "https://www.ecb.europa.eu/rss/press.html",
    category: "货币与利率",
    region: "GLOBAL",
    description: "欧洲央行议息决议、汇率与欧元区流动性政策",
    enabled: false,
  },
  {
    id: "cnbc-finance",
    name: "CNBC Finance",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
    category: "产业与企业",
    region: "US",
    description: "银行、美股龙头财报、资本市场与机构观点（英文）",
    enabled: false,
  },
  {
    id: "bbc-business",
    name: "BBC Business",
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    category: "财政与贸易",
    region: "GLOBAL",
    description: "全球贸易关税、能源供应链与主要经济体政策报道（英文）",
    enabled: false,
  },
  {
    id: "ft-chinese",
    name: "FT 中文网",
    url: "https://www.ftchinese.com/rss/feed",
    category: "财政与贸易",
    region: "GLOBAL",
    description: "深度国际财经与商业评论背景阅读（中文）",
    enabled: false,
  },
];

export function mergeNewsSources(saved: NewsSource[] | null): NewsSource[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_NEWS_SOURCES;
  }
  const savedById = new Map(saved.map((s) => [s.id, s]));
  const mergedPresets = DEFAULT_NEWS_SOURCES.map((preset) => {
    const existing = savedById.get(preset.id);
    return existing ? { ...preset, enabled: existing.enabled } : preset;
  });
  const customOnly = saved.filter((s) => s.isCustom);
  return [...customOnly, ...mergedPresets];
}

export const DEFAULT_QUICK_LINKS: QuickLink[] = [
  { id: "ql-1", title: "FRED 美联储数据", url: "https://fred.stlouisfed.org", category: "宏观数据" },
  { id: "ql-2", title: "国家统计局发布", url: "https://www.stats.gov.cn/sj/zxfb/", category: "宏观数据" },
  { id: "ql-3", title: "中国人民银行", url: "https://www.pbc.gov.cn/goutongjiaoliu/113456/113469/index.html", category: "央行政策" },
  { id: "ql-4", title: "TradingView 看盘", url: "https://www.tradingview.com", category: "技术分析" },
  { id: "ql-5", title: "东方财富行情", url: "https://quote.eastmoney.com", category: "A股市场" },
  { id: "ql-6", title: "OpenStax 经济学", url: "https://openstax.org/details/books/principles-economics-3e", category: "系统学习" },
];

export const DEFAULT_TODOS: TodoItem[] = [
  {
    id: "todo-1",
    text: "完成今日 10 分钟双 AI 晨报深读，并手写思考题答案",
    done: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "todo-2",
    text: "对照观察清单，在 TradingView 核对 10Y 美债与沪深 300 关键位量价",
    done: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "todo-3",
    text: "复盘本周一个被市场证伪的共识叙事，记进灵感便签",
    done: false,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_NOTES: QuickNote[] = [
  {
    id: "note-1",
    title: "交易与宏观观察复盘模板",
    content:
      "【观察标的】\n【当前结构】趋势 / 震荡区间 / 关键支撑阻力：\n【宏观催化】近期数据或政策预期差：\n【核心假设】如果出现 X 信号，说明市场在定价 Y：\n【失效条件】跌破/突破哪一关键位或出现什么反例说明假设失效：\n【事后复盘】",
    updatedAt: new Date().toISOString(),
  },
];
