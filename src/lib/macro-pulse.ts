import fs from "fs/promises";
import path from "path";

export type MacroPulseGroupId =
  | "rates_inflation"
  | "central_bank_credit"
  | "fx_cross_border"
  | "real_economy_commodities";

export type MacroFreshness = "live" | "cached" | "fallback_reference";

export type MacroFrequency = "日频" | "周频" | "月频" | "季频";

export interface MacroPulseMetric {
  id: string;
  groupId: MacroPulseGroupId;
  name: string;
  shortLabel: string;
  value: number | null;
  displayValue: string;
  deltaDisplay: string | null;
  unit: string;
  frequency: MacroFrequency;
  asOfDate: string;
  methodology: string;
  macroRole: string;
  sourceName: string;
  sourceCode: string;
  sourceUrl: string;
  freshness: MacroFreshness;
  unverifiableReason?: string;
}

export interface MacroPulseGroup {
  id: MacroPulseGroupId;
  title: string;
  subtitle: string;
  metrics: MacroPulseMetric[];
}

export interface MacroPulseSnapshot {
  fetchedAt: string;
  cacheTtlHours: number;
  fromCache: boolean;
  editorialNote: string;
  groups: MacroPulseGroup[];
}

// --- US & CN 6-Sector Balance Sheet & Circular Flow Model ---

export type MacroSectorId =
  | "households"
  | "corporates"
  | "commercial_banks"
  | "central_bank"
  | "government"
  | "external_bop";

export interface SectorComparisonProfile {
  id: MacroSectorId;
  name: string;
  englishName: string;
  coreRole: string;
  usBalanceSheet: {
    mainAssets: string;
    mainLiabilities: string;
    structuralFeature: string;
  };
  cnBalanceSheet: {
    mainAssets: string;
    mainLiabilities: string;
    structuralFeature: string;
  };
}

export type EntryDirection = "up" | "down" | "flat";

export interface DoubleEntryLedgerRow {
  sectorId: MacroSectorId;
  sectorName: string;
  region: "US" | "CN" | "CROSS_BORDER";
  assetChange: string;
  assetDirection: EntryDirection;
  liabilityChange: string;
  liabilityDirection: EntryDirection;
  netLiquidityEffect: string;
  mechanismNote: string;
}

export interface MoneyFlowStep {
  step: number;
  from: string;
  to: string;
  instrument: string;
  note: string;
}

export interface WorldLedgerShockScenario {
  id: string;
  title: string;
  regionFocus: "US" | "CN" | "US_CN_LINK";
  regionLabel: string;
  triggerSummary: string;
  moneyFlowChain: MoneyFlowStep[];
  doubleEntryRows: DoubleEntryLedgerRow[];
  assetImplications: {
    rates: string;
    equities: string;
    fx: string;
    commodities: string;
  };
  counterExampleBoundary: string;
  verifyWithMetricIds: string[];
}

export const WORLD_LEDGER_SECTORS: SectorComparisonProfile[] = [
  {
    id: "households",
    name: "居民部门",
    englishName: "Households",
    coreRole: "最终消费主体与储蓄供给源；资产端决定财富效应，负债端决定偿债挤出效应。",
    usBalanceSheet: {
      mainAssets: "股票/共同基金与退休账户 (401k/IRA)、房产、货币市场基金",
      mainLiabilities: "30 年固定利率按揭贷款、信用卡与汽车消费贷",
      structuralFeature:
        "金融资产（尤其权益）占比高，且存量房贷多为低息 30 年锁息，对加息的即时偿债敏感度较弱，但对股市财富效应敏感。",
    },
    cnBalanceSheet: {
      mainAssets: "银行定期/活期存款、住房房产、银行理财与保险",
      mainLiabilities: "浮动/LPR 重定价按揭房贷、经营贷与消费贷",
      structuralFeature:
        "存款与房产占绝对主导；当房价预期转弱或存量房贷利率高于理财收益时，居民倾向于提前还贷（主动缩表），抑制货币乘数与消费。",
    },
  },
  {
    id: "corporates",
    name: "非金融企业",
    englishName: "Non-Financial Corporates",
    coreRole: "资本开支 (CapEx)、就业与信用派生的发动机。",
    usBalanceSheet: {
      mainAssets: "现金/国库券、应收账款、知识产权与设备厂房",
      mainLiabilities: "直接融资为主：投资级/高收益企业债、商业票据、股票",
      structuralFeature:
        "大企业高度依赖债券市场直接融资，信用利差 (HY OAS) 是观察企业再融资压力的最敏感晴雨表。",
    },
    cnBalanceSheet: {
      mainAssets: "固定资产、存货、应收账款（含政府/国企回款）、银行活期存款",
      mainLiabilities: "银行贷款（间接融资为主）、信用债、非标与票据",
      structuralFeature:
        "以银行信贷为主导；民营与中小微企业融资对抵押品（土地/房产）与现金流回款周期高度敏感，M1 活期存款增速反映企业扩产意愿。",
    },
  },
  {
    id: "commercial_banks",
    name: "商业银行",
    englishName: "Commercial Banks",
    coreRole: "通过“贷款创造存款”扩张广义货币，连接央行基础货币与实体信用。",
    usBalanceSheet: {
      mainAssets: "央行准备金、美债/MBS 证券投资、工商与商业地产贷款",
      mainLiabilities: "居民与企业存款、同业拆借、联邦住房贷款银行借款",
      structuralFeature:
        "与货币市场基金 (MMF) 存在存款分流竞争；高利率环境下持有长久期 AFS/HTM 美债易出现未实现浮亏（如 2023 硅谷银行案例）。",
    },
    cnBalanceSheet: {
      mainAssets: "企业与居民贷款、国债/地方政府债、央行准备金",
      mainLiabilities: "居民定期与企业存款、同业存单、向央行借款 (MLF/OMO)",
      structuralFeature:
        "金融体系核心枢纽；当净息差收窄且有效信贷需求不足时，银行易出现“资金空转”或增配利率债，社融扩张未必立刻转化为通胀。",
    },
  },
  {
    id: "central_bank",
    name: "中央银行",
    englishName: "Fed vs PBOC",
    coreRole: "最终流动性供给者与基准无风险利率锚，通过资产负债表吞吐基础货币。",
    usBalanceSheet: {
      mainAssets: "美国国债、机构 MBS、紧急流动性贴现窗口",
      mainLiabilities: "银行准备金、隔夜逆回购 (ON RRP)、财政部 TGA 账户、流通现钞",
      structuralFeature:
        "核心流动性恒等式：银行准备金 ≈ 美联储总资产 (WALCL) − TGA − ON RRP − 流通现钞。资产端缩表 (QT) 或 TGA 抽水都会直接挤压准备金。",
    },
    cnBalanceSheet: {
      mainAssets: "外汇占款（历史主力）、对存款性公司债权 (MLF/OMO/再贷款)",
      mainLiabilities: "法定与超额准备金、货币发行、政府存款",
      structuralFeature:
        "数量型（降准、MLF、买断式逆回购）与价格型（7 天逆回购、LPR）工具并用，需同时兼顾稳增长、防汇率超调与银行净息差边界。",
    },
  },
  {
    id: "government",
    name: "政府与财政",
    englishName: "Treasury / Fiscal",
    coreRole: "通过赤字发债与财政支出改变全社会净金融资产存量（政府赤字 = 私人部门净金融盈余）。",
    usBalanceSheet: {
      mainAssets: "财政部在美联储的 TGA 存款账户、税收债权",
      mainLiabilities: "短期国库券 (T-Bills)、中长期附息国债 (Notes/Bonds)",
      structuralFeature:
        "美元享有全球储备货币地位，财政赤字通过发债吸收全球储蓄；发债久期结构（发短债 vs 发长债）会直接扰动 10Y 美债期限溢价。",
    },
    cnBalanceSheet: {
      mainAssets: "国库存款、国有股权与基建资产、土地财政收入权",
      mainLiabilities: "国债、地方政府一般/专项债（以及广义视角下的城投隐性债务）",
      structuralFeature:
        "中央政府杠杆率较低、地方政府与广义平台杠杆偏高；化债周期中，中央加杠杆置换地方高息债务是打破通缩循环的关键政策观察点。",
    },
  },
  {
    id: "external_bop",
    name: "跨境与国际收支",
    englishName: "External / BoP",
    coreRole: "连接中外利差、贸易顺差与汇率波动，决定跨境资本流入流出。",
    usBalanceSheet: {
      mainAssets: "美国居民/机构持有的海外股权与直接投资",
      mainLiabilities: "全球央行与海外机构持有的美债、美股、美元存款",
      structuralFeature:
        "长期经常账户逆差 + 资本金融账户顺差（全球贸易盈余回流买美债与美股），使美元流动性成为全球资产定价之锚。",
    },
    cnBalanceSheet: {
      mainAssets: "官方外汇储备、商业银行与出口企业持有的海外美元存款/债券",
      mainLiabilities: "外资持有的 A/港股、在华外商直接投资 (FDI) 与境内债券",
      structuralFeature:
        "巨额货物贸易顺差构成人民币基本盘，但出口企业“结汇意愿”受中美利差左右——利差倒挂时美元留存海外，汇率承压。",
    },
  },
];

export const WORLD_LEDGER_SHOCKS: WorldLedgerShockScenario[] = [
  {
    id: "us_treasury_tga_drain",
    title: "冲击 1：美国财政大额发债 + TGA 账户回补抽水",
    regionFocus: "US",
    regionLabel: "美国财政-央行 plumbing",
    triggerSummary:
      "美国财政部为补充国库现金（TGA）密集发行国债，市场主体掏出资金购买美债，钱从金融市场流回美联储账上的财政部账户。",
    moneyFlowChain: [
      {
        step: 1,
        from: "美国财政部",
        to: "银行 / 货币基金 / 非银机构",
        instrument: "新发行美债（T-Bills / Notes）",
        note: "财政部增加负债（发债），需要买家支付美元现金。",
      },
      {
        step: 2,
        from: "商业银行准备金 或 ON RRP",
        to: "美联储负债端 · TGA 账户",
        instrument: "基础货币划转",
        note: "只要资金未立刻支出，现金就从私营金融体系冻结进财政部 TGA 账户。",
      },
      {
        step: 3,
        from: "财政部 TGA 支出（滞后发生）",
        to: "居民与企业存款",
        instrument: "基建/补贴/利息支出",
        note: "当财政部把 TGA 花出去时，流动性才重新回流银行准备金与私营存款。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "government",
        sectorName: "美国财政部",
        region: "US",
        assetChange: "+ TGA 现金存款上升",
        assetDirection: "up",
        liabilityChange: "+ 未偿国债存量上升",
        liabilityDirection: "up",
        netLiquidityEffect: "发债未花出前净抽水",
        mechanismNote: "资产负债表同步扩张，直到财政支拨才向私营部门释放流动性。",
      },
      {
        sectorId: "central_bank",
        sectorName: "美联储 (Fed)",
        region: "US",
        assetChange: "总资产 (WALCL) 不变",
        assetDirection: "flat",
        liabilityChange: "+ TGA 增 / − 银行准备金(或 ON RRP)减",
        liabilityDirection: "down",
        netLiquidityEffect: "负债端内部腾挪，若消耗银行准备金则收紧流动性",
        mechanismNote: "验证公式：准备金 = 总资产 − TGA − ON RRP − 现钞。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "商业银行与非银买家",
        region: "US",
        assetChange: "+ 持有美债 / − 准备金或现金减少",
        assetDirection: "flat",
        liabilityChange: "若储户买债则存款减少",
        liabilityDirection: "down",
        netLiquidityEffect: "高流动性现金换成了有久期波动的国债",
        mechanismNote: "若发行集中在长端国债，一级交易商资产负债表承压，推高 10Y 期限溢价。",
      },
    ],
    assetImplications: {
      rates: "长端国债供给压力推升 10Y 名义与实际利率，曲线趋陡。",
      equities: "若直接消耗银行准备金，高估值成长股面临估值贴现率与流动性双重压制。",
      fx: "美元流动性边际收紧，短期往往支撑美元指数 (DXY)。",
      commodities: "实际利率走高对黄金形成短期逆风，除非市场开始质疑美债财政可持续性。",
    },
    counterExampleBoundary:
      "反例边界：如果财政部主要发行短期国库券 (T-Bills)，且由货币市场基金 (MMF) 动用存放在美联储 ON RRP（隔夜逆回购）里的闲置资金来买单，那么只是 ON RRP 减少、TGA 增加，商业银行准备金几乎不流失——此时“TGA 抽水打压美股”的教科书推断就会失效（2023 下半年正是经典反例）！",
    verifyWithMetricIds: ["us_tga", "fed_walcl", "us_real_10y", "us_nom_10y"],
  },
  {
    id: "cn_tsf_household_prepay",
    title: "冲击 2：中国社融扩张但居民提前还贷（M1-M2 剪刀差走阔）",
    regionFocus: "CN",
    regionLabel: "中国信用与资产负债表修复",
    triggerSummary:
      "政府债与政策性信贷支撑社融总量，但居民因存量房贷利率高于存款/理财回报、收入预期谨慎，持续提前偿还房贷，导致广义货币活跃度偏低。",
    moneyFlowChain: [
      {
        step: 1,
        from: "居民存款",
        to: "商业银行按揭贷款回笼",
        instrument: "提前还贷（信用消灭）",
        note: "贷款创造存款，还贷则直接消灭存款与信贷资产。",
      },
      {
        step: 2,
        from: "政府财政发债（国债/专项债）",
        to: "商业银行认购 & 财政支出",
        instrument: "政府债券纳入社融",
        note: "政府加杠杆对冲私营部门去杠杆，维持社融增速不失速。",
      },
      {
        step: 3,
        from: "企业活期与居民消费",
        to: "居民定期存款（沉淀）",
        instrument: "M1 活期 → M2 定期转化",
        note: "货币并未消失，但流速下降，体现为 M1 弱于 M2（剪刀差扩大）。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "households",
        sectorName: "中国居民部门",
        region: "CN",
        assetChange: "− 银行存款减少",
        assetDirection: "down",
        liabilityChange: "− 房贷负债同步减少",
        liabilityDirection: "down",
        netLiquidityEffect: "居民主动缩表，现金流优先用于减债而非消费",
        mechanismNote: "当无风险理财收益 < 存量房贷利率时，提前还贷是最理性的“确定性收益”。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "中国商业银行",
        region: "CN",
        assetChange: "− 优质个人按揭减少 / + 增配国债与低息企业贷",
        assetDirection: "flat",
        liabilityChange: "− 居民还款抵消存款 / 定期化比例上升",
        liabilityDirection: "down",
        netLiquidityEffect: "银行高息资产流失，净息差承压，倒逼配置长久期利率债",
        mechanismNote: "这也是中国债券牛市与“资产荒”长期并存的账本根源。",
      },
      {
        sectorId: "government",
        sectorName: "财政部门",
        region: "CN",
        assetChange: "+ 财政存款（发债后待拨付）",
        assetDirection: "up",
        liabilityChange: "+ 国债与专项债规模扩大",
        liabilityDirection: "up",
        netLiquidityEffect: "承担全社会信用托底角色，支出落地速度决定名义增长斜率",
        mechanismNote: "需追踪财政资金是否真正转化为企业订单和居民收入，而非仅用于债务滚续。",
      },
    ],
    assetImplications: {
      rates: "境内无风险收益率易下难上，长债受银行配置需求支撑。",
      equities: "高股息红利资产获“类债替代”资金青睐；顺周期消费与地产链需等待 M1 企稳回升确认。",
      fx: "若中美利差持续倒挂，人民币短期承压，需依赖出口顺差与结汇对冲。",
      commodities: "黑色系（螺纹钢/铁矿）等中国地产敏感品种承压，铜等全球电网/AI 需求品种相对分化。",
    },
    counterExampleBoundary:
      "反例边界：若政策一次性大幅下调存量房贷利率、叠加中央财政直接向居民端/消费端补贴发力，提前还贷动机会迅速钝化；此时即使社融增速尚未飙升，M1 环比回暖与消费高频数据也会领先于总量信贷触发股市重估。",
    verifyWithMetricIds: ["cn_tsf_m1m2", "usdcny", "copper", "gold"],
  },
  {
    id: "energy_price_spike",
    title: "冲击 3：地缘/供给冲击导致能源与原油价格跳涨",
    regionFocus: "US_CN_LINK",
    regionLabel: "中美联动 · 滞胀型供给冲击",
    triggerSummary:
      "原油与航运/能源成本因供给中断快速跳涨，直接抬升全球 CPI 预期，同时对能源净进口国居民征收“隐性石油税”。",
    moneyFlowChain: [
      {
        step: 1,
        from: "居民与制造企业现金流",
        to: "上游能源生产商与资源出口国",
        instrument: "能源采购与终端汽油/电费支出",
        note: "收入从高消费倾向的普通家庭转移至能源生产部门。",
      },
      {
        step: 2,
        from: "能源涨价 → 整体 CPI 读数上行",
        to: "央行降息空间受限 / 利率高位维持",
        instrument: "货币政策反应函数",
        note: "央行担心通胀预期脱锚，被迫推迟降息甚至维持高实际利率。",
      },
      {
        step: 3,
        from: "高利率 + 成本挤压",
        to: "中下游企业毛利率收缩",
        instrument: "企业盈利下修",
        note: "若终端需求疲软无法顺利提价转嫁，形成典型滞胀压力。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "households",
        sectorName: "居民部门（中美）",
        region: "CROSS_BORDER",
        assetChange: "− 实际储蓄与可支配现金流受挤压",
        assetDirection: "down",
        liabilityChange: "债务名义不变，但生活刚性支出占比上升",
        liabilityDirection: "flat",
        netLiquidityEffect: "挤出非必需消费支出",
        mechanismNote: "美国汽油价格高度影响密歇根通胀预期；中国能源对外依存度高，影响制造业成本。",
      },
      {
        sectorId: "corporates",
        sectorName: "上游能源 vs 中下游制造",
        region: "CROSS_BORDER",
        assetChange: "上游现金大增 / 中下游存货与成本抬升",
        assetDirection: "flat",
        liabilityChange: "弱资质中下游营运资金借贷压力上升",
        liabilityDirection: "up",
        netLiquidityEffect: "利润在产业链内部剧烈再分配",
        mechanismNote: "需区分具备定价权的企业与纯成本承压的加工环节。",
      },
      {
        sectorId: "central_bank",
        sectorName: "美联储 / 全球央行",
        region: "US",
        assetChange: "政策操作受通胀约束",
        assetDirection: "flat",
        liabilityChange: "高利率维持，流动性宽松推迟",
        liabilityDirection: "down",
        netLiquidityEffect: "无法轻易用降息对冲经济放缓",
        mechanismNote: "供给冲击是央行最头疼的情形：加息杀需求，降息助长通胀预期。",
      },
    ],
    assetImplications: {
      rates: "通胀预期抬升 + 降息推迟，推高 10Y 名义利率，长债价格承压。",
      equities: "上游资源/能源板块跑赢，高久期科技成长与航空/化工中下游承压。",
      fx: "美国已成能源净出口国，油价飙升反而常利好美元贸易条件，压制纯能源进口国货币。",
      commodities: "WTI 原油领涨，黄金受益于通胀与地缘避险，但铜可能因衰退担忧走弱（铜金比回落）。",
    },
    counterExampleBoundary:
      "反例边界：若油价飙升是因为需求已处于衰退边缘、高油价很快导致终端需求崩塌（Demand Destruction），那么核心通胀（剔除食品能源）并不会持续蔓延，长端美债收益率反而会在短暂冲高后因衰退预期快速回落。",
    verifyWithMetricIds: ["wti", "us_cpi_yoy", "us_nom_10y", "copper_gold_ratio"],
  },
  {
    id: "fed_hike_qt",
    title: "冲击 4：美联储加息 + 缩表（QT）收紧全球美元信用",
    regionFocus: "US_CN_LINK",
    regionLabel: "全球美元流动性周期",
    triggerSummary:
      "美联储上调政策利率并让到期国债/MBS 自然滚落不再续作，同时抬高无风险利率与抽离基础货币，推高全球资产贴现率。",
    moneyFlowChain: [
      {
        step: 1,
        from: "美联储资产端（国债/MBS 到期）",
        to: "财政部再融资发债由私营部门承接",
        instrument: "量化紧缩 (QT)",
        note: "美联储不再当最大买家，私营市场必须承接更多债券供给。",
      },
      {
        step: 2,
        from: "银行低息活期存款",
        to: "高息货币市场基金 (MMF)",
        instrument: "存款搬家",
        note: "高短端利率吸引存款流出中小银行，抬高银行负债成本。",
      },
      {
        step: 3,
        from: "高估值长久期资产 & 新兴市场",
        to: "高息美元短债与现金",
        instrument: "跨境套息与贴现率重估",
        note: "美元无风险现金收益升至 4%~5%，抬高一切风险资产的机会成本。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "central_bank",
        sectorName: "美联储 (Fed)",
        region: "US",
        assetChange: "− 持仓国债/MBS 减少 (WALCL 下降)",
        assetDirection: "down",
        liabilityChange: "− 准备金与 ON RRP 合计下降",
        liabilityDirection: "down",
        netLiquidityEffect: "基础货币收缩",
        mechanismNote: "直接压缩金融体系超额流动性缓冲垫。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "美国商业银行",
        region: "US",
        assetChange: "− 准备金减少 / 长债市值浮亏扩大",
        assetDirection: "down",
        liabilityChange: "− 低息存款流失至货币基金",
        liabilityDirection: "down",
        netLiquidityEffect: "信贷标准收紧（SLOOS 收紧），中小企业贷款变难",
        mechanismNote: "信用利差 (HY OAS) 往往滞后 3–9 个月才在再融资墙临近时显露压力。",
      },
      {
        sectorId: "external_bop",
        sectorName: "新兴市场与跨境资本",
        region: "CROSS_BORDER",
        assetChange: "外资阶段性回流美元资产",
        assetDirection: "down",
        liabilityChange: "美元外债还本付息成本飙升",
        liabilityDirection: "up",
        netLiquidityEffect: "非美货币与港股等离岸流动性敏感市场承压",
        mechanismNote: "这也是港股与新兴市场高度关注美债 10Y 实际利率与 DXY 的原因。",
      },
    ],
    assetImplications: {
      rates: "短端利率迅速上移，10Y-2Y 曲线往往倒挂（短端高于长端）。",
      equities: "盈利兑现慢、依赖远期现金流的高估值板块首当其冲；现金流充沛的巨头相对抗跌。",
      fx: "美元利差优势扩大，DXY 走强，USD/CNY 上行（人民币相对美元承压）。",
      commodities: "10Y 实际利率走高通常压制无息黄金，工业金属受全球信贷收缩拖累。",
    },
    counterExampleBoundary:
      "反例边界：2023–2024 年美联储虽将利率维持在 5%+ 并持续缩表，但美国财政赤字高达 GDP 6%+ 且 AI 资本开支强劲，私营部门从政府赤字中获得了源源不断的收入与现金流——财政扩张部分抵消了货币紧缩，导致美股与黄金并未按传统周期单边下跌。",
    verifyWithMetricIds: ["fed_walcl", "us_curve_10y2y", "us_hy_oas", "dxy"],
  },
  {
    id: "cn_trade_surplus_fx",
    title: "冲击 5：中国出口大额顺差与企业集中结汇",
    regionFocus: "US_CN_LINK",
    regionLabel: "跨境贸易与汇率账本",
    triggerSummary:
      "中国出口维持高顺差积累大量海外美元头寸；当美联储转入降息预期、中美利差收窄时，出口企业将留存美元集中结汇换回人民币。",
    moneyFlowChain: [
      {
        step: 1,
        from: "海外进口商",
        to: "中国出口企业海外美元账户",
        instrument: "货物贸易结算（经常账户顺差）",
        note: "顺差先形成企业账上的美元资产，未必立刻进入境内人民币体系。",
      },
      {
        step: 2,
        from: "出口企业美元存款",
        to: "商业银行外汇头寸 → 人民币活期存款",
        instrument: "银行代客结汇",
        note: "当企业担心美元贬值时集中结汇，外汇市场人民币买盘激增。",
      },
      {
        step: 3,
        from: "商业银行境内人民币流动性",
        to: "实体企业运营与境内资产配置",
        instrument: "结汇资金回流",
        note: "改善境内企业现金流与人民币汇率预期，缓解央行稳汇率掣肘。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "external_bop",
        sectorName: "跨境国际收支（中国）",
        region: "CROSS_BORDER",
        assetChange: "+ 货物贸易净外汇收入增加",
        assetDirection: "up",
        liabilityChange: "未结汇美元头寸转为境内人民币存款",
        liabilityDirection: "flat",
        netLiquidityEffect: "外汇供给大于需求，推动 USD/CNY 走低（人民币升值）",
        mechanismNote: "汇率短期看利差，中期看经常账户顺差与结汇节奏。",
      },
      {
        sectorId: "corporates",
        sectorName: "中国出口企业",
        region: "CN",
        assetChange: "− 美元存款减少 / + 人民币存款增加",
        assetDirection: "flat",
        liabilityChange: "负债不变，但汇兑损益影响当期利润",
        liabilityDirection: "flat",
        netLiquidityEffect: "境内人民币可用现金改善，有利于提升 M1 活跃度",
        mechanismNote: "对未做外汇套保的出口商，人民币急升会压缩毛利率。",
      },
      {
        sectorId: "central_bank",
        sectorName: "中国央行 (PBOC)",
        region: "CN",
        assetChange: "若顺势放宽波动则外储平稳；若入市干预则外汇占款回升",
        assetDirection: "up",
        liabilityChange: "汇率约束缓解，国内降息/宽货币政策空间打开",
        liabilityDirection: "flat",
        netLiquidityEffect: "货币政策外部掣肘显著减轻",
        mechanismNote: "内外部平衡改善，是观察人民币资产风险偏好回暖的重要窗口。",
      },
    ],
    assetImplications: {
      rates: "汇率压力缓释后，国内央行降准降息空间打开。",
      equities: "外资回流与人民币升值预期往往提振港股与 A 股核心资产估值，但纯海外美元收入型标的面临汇兑逆风。",
      fx: "USD/CNY 回落（人民币升值），中国家庭未对冲美元资产的人民币折算收益被显著稀释！",
      commodities: "以人民币计价的进口大宗商品成本相对下降。",
    },
    counterExampleBoundary:
      "反例边界：即使贸易顺差创历史新高，只要中美短端利差依然显著倒挂且境内回报预期偏低，出口企业仍可能继续“只收汇不结汇”（把美元留在海外吃高息存款），此时巨额贸易顺差并不会立刻驱动人民币升值。",
    verifyWithMetricIds: ["usdcny", "dxy", "us_nom_10y", "cn_tsf_m1m2"],
  },
];

// --- Cache & Live Fetch Implementation ---

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FETCH_TIMEOUT_MS = 8000;
const DEFAULT_CACHE_PATH = path.join(
  process.cwd(),
  ".data",
  "macro-pulse-cache.json"
);

interface MacroPulseFetchOptions {
  forceRefresh?: boolean;
  cachePath?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

interface RawSeriesPoint {
  date: string;
  value: number;
}

function roundTo(n: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(n * f) / f;
}

async function readCacheFile(
  cachePath: string
): Promise<MacroPulseSnapshot | null> {
  try {
    const raw = await fs.readFile(cachePath, "utf-8");
    const parsed = JSON.parse(raw) as MacroPulseSnapshot;
    if (!parsed || !Array.isArray(parsed.groups) || !parsed.fetchedAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeCacheAtomic(
  cachePath: string,
  snapshot: MacroPulseSnapshot
): Promise<void> {
  try {
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    const tmpPath = `${cachePath}.tmp.${process.pid}.${Date.now()}`;
    await fs.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), "utf-8");
    await fs.rename(tmpPath, cachePath);
  } catch {
    // Non-fatal: cache write failure should never break read path
  }
}

function buildMetricLookup(
  snapshot: MacroPulseSnapshot | null
): Map<string, MacroPulseMetric> {
  const map = new Map<string, MacroPulseMetric>();
  if (!snapshot) return map;
  for (const g of snapshot.groups) {
    for (const m of g.metrics) {
      map.set(m.id, m);
    }
  }
  return map;
}

async function fetchFredSeries(
  seriesId: string,
  fetchImpl: typeof fetch
): Promise<{ points: RawSeriesPoint[] } | { error: string }> {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "DailyDesk/1.0 (+macro-pulse-slow-variables)",
        Accept: "text/csv,text/plain;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { error: `FRED HTTP ${res.status}` };
    }
    const text = await res.text();
    const lines = text.trim().split(/\r?\n/);
    const points: RawSeriesPoint[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const commaIdx = line.indexOf(",");
      if (commaIdx <= 0) continue;
      const date = line.slice(0, commaIdx).trim();
      const rawVal = line.slice(commaIdx + 1).trim();
      if (!rawVal || rawVal === ".") continue;
      const val = Number(rawVal);
      if (!Number.isFinite(val)) continue;
      points.push({ date, value: val });
    }
    if (points.length === 0) {
      return { error: "FRED CSV 无有效观测值" };
    }
    return { points };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "FRED 网络超时或连接失败";
    return { error: msg };
  }
}

async function fetchYahooQuote(
  symbol: string,
  fetchImpl: typeof fetch
): Promise<
  | {
      latest: RawSeriesPoint;
      previous: RawSeriesPoint | null;
    }
  | { error: string }
> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DailyDesk/1.0)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { error: `Yahoo Finance HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const valid: RawSeriesPoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (typeof c === "number" && Number.isFinite(c)) {
        valid.push({
          date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
          value: c,
        });
      }
    }
    if (valid.length === 0) {
      return { error: "Yahoo Finance 无有效收盘数据" };
    }
    return {
      latest: valid[valid.length - 1],
      previous: valid.length >= 2 ? valid[valid.length - 2] : null,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Yahoo Finance 网络超时或连接失败";
    return { error: msg };
  }
}

function degradeMetric(
  base: Omit<
    MacroPulseMetric,
    "value" | "displayValue" | "deltaDisplay" | "asOfDate" | "freshness"
  >,
  stale: MacroPulseMetric | undefined,
  reason: string
): MacroPulseMetric {
  if (stale && stale.value !== null) {
    return {
      ...stale,
      freshness: "cached",
      unverifiableReason: `本次实时拉取失败（${reason}），暂沿用缓存快照（原截至 ${stale.asOfDate}）`,
    };
  }
  return {
    ...base,
    value: null,
    displayValue: "暂不可核验",
    deltaDisplay: null,
    asOfDate: "拉取失败",
    freshness: "fallback_reference",
    unverifiableReason: `外部官方/免费源暂时不可达（${reason}）。按数据诚实原则不编造替代数字，可稍后重试或点击官方链接直接核验。`,
  };
}

function formatBpsDelta(diffPctPoints: number, labelPrefix: string): string {
  const bps = Math.round(diffPctPoints * 100);
  if (bps === 0) return `${labelPrefix}持平`;
  return `${labelPrefix}${bps > 0 ? "+" : ""}${bps} bps`;
}

function formatPctChange(
  latest: number,
  prev: number | null,
  prefix: string
): string | null {
  if (prev === null || prev === 0) return null;
  const pct = ((latest - prev) / prev) * 100;
  return `${prefix}${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

function buildPbocAnchorMetric(): MacroPulseMetric {
  return {
    id: "cn_tsf_m1m2",
    groupId: "central_bank_credit",
    name: "中国社融存量同比 & M1-M2 剪刀差",
    shortLabel: "中国社融 / M1-M2",
    value: null,
    displayValue: "央行月度核验锚",
    deltaDisplay: "每月 10–15 日发布",
    unit: "% YoY / 百分点",
    frequency: "月频",
    asOfDate: "官方月度公报",
    methodology:
      "中国人民银行统计口径：社会融资规模存量同比衡量广义信用总量；M1 同比减 M2 同比（剪刀差）衡量企业与居民资金活化程度。",
    macroRole:
      "观察中国“宽信用是否真正落地为实体活期资金”的核心慢变量，避免仅看单月贷款数字误判。",
    sourceName: "中国人民银行 · 调查统计司",
    sourceCode: "PBOC-TSF-M1M2",
    sourceUrl: "http://www.pbc.gov.cn/diaochatongjisi/116219/index.html",
    freshness: "fallback_reference",
    unverifiableReason:
      "中国人民银行社融与 M1/M2 数据按月在官网发布，无稳定免鉴权机器直连接口；为严守数据诚实铁律，此处绝不编造实时数字，请点击官方入口核验最新月度统计数据报告。",
  };
}

function markSnapshotAsCached(
  snapshot: MacroPulseSnapshot
): MacroPulseSnapshot {
  return {
    ...snapshot,
    fromCache: true,
    groups: snapshot.groups.map((g) => ({
      ...g,
      metrics: g.metrics.map((m) => ({
        ...m,
        freshness:
          m.freshness === "live"
            ? "cached"
            : m.freshness,
      })),
    })),
  };
}

export async function getMacroPulseSnapshot(
  options: MacroPulseFetchOptions = {}
): Promise<MacroPulseSnapshot> {
  const cachePath = options.cachePath ?? DEFAULT_CACHE_PATH;
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();
  const forceRefresh = options.forceRefresh ?? false;

  const existingCache = await readCacheFile(cachePath);
  if (!forceRefresh && existingCache) {
    const ageMs = nowMs - new Date(existingCache.fetchedAt).getTime();
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < CACHE_TTL_MS) {
      return markSnapshotAsCached(existingCache);
    }
  }

  const staleMap = buildMetricLookup(existingCache);

  // Fetch all independent sources concurrently with isolated failure handling
  const [
    dfii10Res,
    dgs10Res,
    t10y2yRes,
    cpiRes,
    walclRes,
    wtregenRes,
    hyOasRes,
    dxyRes,
    cnyRes,
    wtiRes,
    hgRes,
    gcRes,
  ] = await Promise.all([
    fetchFredSeries("DFII10", fetchImpl),
    fetchFredSeries("DGS10", fetchImpl),
    fetchFredSeries("T10Y2Y", fetchImpl),
    fetchFredSeries("CPIAUCNS", fetchImpl),
    fetchFredSeries("WALCL", fetchImpl),
    fetchFredSeries("WTREGEN", fetchImpl),
    fetchFredSeries("BAMLH0A0HYM2", fetchImpl),
    fetchYahooQuote("DX-Y.NYB", fetchImpl),
    fetchYahooQuote("CNY=X", fetchImpl),
    fetchYahooQuote("CL=F", fetchImpl),
    fetchYahooQuote("HG=F", fetchImpl),
    fetchYahooQuote("GC=F", fetchImpl),
  ]);

  // 1. Rates & Inflation
  const usReal10yBase = {
    id: "us_real_10y",
    groupId: "rates_inflation" as const,
    name: "美国 10Y 实际利率 (TIPS)",
    shortLabel: "美债 10Y 实际利率",
    unit: "%",
    frequency: "日频" as const,
    methodology:
      "FRED DFII10：10 年期通胀保值国债 (TIPS) 市场收益率，剔除市场隐含通胀预期后的真实资金成本。",
    macroRole: "全球长久期成长股、黄金与新兴市场估值的核心折现率锚。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "DFII10",
    sourceUrl: "https://fred.stlouisfed.org/series/DFII10",
  };
  const usReal10y: MacroPulseMetric =
    "points" in dfii10Res
      ? (() => {
          const pts = dfii10Res.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usReal10yBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(usReal10yBase, staleMap.get("us_real_10y"), dfii10Res.error);

  const usNom10yBase = {
    id: "us_nom_10y",
    groupId: "rates_inflation" as const,
    name: "美国 10Y 名义国债收益率",
    shortLabel: "美债 10Y 名义利率",
    unit: "%",
    frequency: "日频" as const,
    methodology:
      "FRED DGS10：美国 10 年期固定期限国债名义收益率 = 实际利率 + 盈亏平衡通胀预期。",
    macroRole: "全球无风险资产基准收益率与房贷/企业债定价中枢。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "DGS10",
    sourceUrl: "https://fred.stlouisfed.org/series/DGS10",
  };
  const usNom10y: MacroPulseMetric =
    "points" in dgs10Res
      ? (() => {
          const pts = dgs10Res.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usNom10yBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(usNom10yBase, staleMap.get("us_nom_10y"), dgs10Res.error);

  const usCurveBase = {
    id: "us_curve_10y2y",
    groupId: "rates_inflation" as const,
    name: "美债 10Y−2Y 期限利差",
    shortLabel: "美债 10Y-2Y 利差",
    unit: "百分点 (% pts)",
    frequency: "日频" as const,
    methodology:
      "FRED T10Y2Y：10 年期与 2 年期美债收益率之差；负值代表曲线倒挂，转正陡峭化需区分牛陡（降息）还是熊陡（通胀/供给）。",
    macroRole: "观察货币政策紧缩程度与银行借短贷长息差环境。",
    sourceName: "FRED · St. Louis Fed",
    sourceCode: "T10Y2Y",
    sourceUrl: "https://fred.stlouisfed.org/series/T10Y2Y",
  };
  const usCurve: MacroPulseMetric =
    "points" in t10y2yRes
      ? (() => {
          const pts = t10y2yRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          return {
            ...usCurveBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value >= 0 ? "+" : ""}${last.value.toFixed(2)}%`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(
          usCurveBase,
          staleMap.get("us_curve_10y2y"),
          t10y2yRes.error
        );

  const usCpiBase = {
    id: "us_cpi_yoy",
    groupId: "rates_inflation" as const,
    name: "美国 CPI 同比 (由 CPIAUCNS 计算)",
    shortLabel: "美国 CPI 同比",
    unit: "% YoY",
    frequency: "月频" as const,
    methodology:
      "基于 FRED CPIAUCNS（城市消费者物价指数，未季调）最新月度读数与 12 个月前同月读数计算同比涨幅：(当月 / 12月前 − 1) × 100%。",
    macroRole: "决定美联储货币政策约束边界与家庭现金购买力侵蚀速度。",
    sourceName: "FRED · BLS (CPIAUCNS)",
    sourceCode: "CPIAUCNS",
    sourceUrl: "https://fred.stlouisfed.org/series/CPIAUCNS",
  };
  const usCpi: MacroPulseMetric =
    "points" in cpiRes && cpiRes.points.length >= 13
      ? (() => {
          const pts = cpiRes.points;
          const last = pts[pts.length - 1];
          const yearAgo = pts[pts.length - 13];
          const yoy = ((last.value - yearAgo.value) / yearAgo.value) * 100;
          let prevYoy: number | null = null;
          if (pts.length >= 14) {
            const prevLast = pts[pts.length - 2];
            const prevYearAgo = pts[pts.length - 14];
            prevYoy =
              ((prevLast.value - prevYearAgo.value) / prevYearAgo.value) * 100;
          }
          return {
            ...usCpiBase,
            value: roundTo(yoy, 2),
            displayValue: `${yoy.toFixed(2)}%`,
            deltaDisplay:
              prevYoy !== null
                ? `较上月 ${yoy - prevYoy >= 0 ? "+" : ""}${(yoy - prevYoy).toFixed(2)} pct`
                : null,
            asOfDate: last.date.slice(0, 7),
            freshness: "live",
          };
        })()
      : degradeMetric(
          usCpiBase,
          staleMap.get("us_cpi_yoy"),
          "error" in cpiRes ? cpiRes.error : "CPIAUCNS 历史序列不足 13 个月"
        );

  // 2. Central Bank & Credit
  const walclBase = {
    id: "fed_walcl",
    groupId: "central_bank_credit" as const,
    name: "美联储总资产 (WALCL)",
    shortLabel: "美联储总资产",
    unit: "万亿美元 (原表百万美元)",
    frequency: "周频" as const,
    methodology:
      "FRED WALCL（每周三水平，原始单位 Millions of Dollars，按 ÷1,000,000 换算为万亿美元展示）。",
    macroRole: "衡量美元基础货币供给总盘子及缩表 (QT) / 扩表 (QE) 进度。",
    sourceName: "FRED · Federal Reserve H.4.1",
    sourceCode: "WALCL",
    sourceUrl: "https://fred.stlouisfed.org/series/WALCL",
  };
  const fedWalcl: MacroPulseMetric =
    "points" in walclRes
      ? (() => {
          const pts = walclRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          const trn = last.value / 1_000_000;
          const diffBn = prev ? (last.value - prev.value) / 1_000 : null;
          return {
            ...walclBase,
            value: roundTo(trn, 3),
            displayValue: `$${trn.toFixed(2)}T`,
            deltaDisplay:
              diffBn !== null
                ? `周环比 ${diffBn >= 0 ? "+" : ""}$${diffBn.toFixed(1)}B`
                : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(walclBase, staleMap.get("fed_walcl"), walclRes.error);

  const tgaBase = {
    id: "us_tga",
    groupId: "central_bank_credit" as const,
    name: "美国财政部 TGA 账户余额",
    shortLabel: "美国财政 TGA",
    unit: "十亿美元 (原表百万美元)",
    frequency: "周频" as const,
    methodology:
      "FRED WTREGEN（周平均余额，原始单位 Millions of Dollars，换算为十亿美元展示）。TGA 上升代表财政部吸回现金，下降代表财政向市场投放资金。",
    macroRole: "美国财政发债与支出节奏影响银行准备金的关键阀门。",
    sourceName: "FRED · Federal Reserve H.4.1",
    sourceCode: "WTREGEN",
    sourceUrl: "https://fred.stlouisfed.org/series/WTREGEN",
  };
  const usTga: MacroPulseMetric =
    "points" in wtregenRes
      ? (() => {
          const pts = wtregenRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          // FRED WTREGEN is reported in Millions of Dollars (e.g. 750000 = $750B).
          // Guard if unit ever changes in future, but standard H.4.1 WTREGEN is millions (> 5000 -> divide by 1000).
          const isMillions = last.value > 5000;
          const bn = isMillions ? last.value / 1000 : last.value;
          const prevBn = prev
            ? isMillions
              ? prev.value / 1000
              : prev.value
            : null;
          const diffBn = prevBn !== null ? bn - prevBn : null;
          return {
            ...tgaBase,
            value: roundTo(bn, 1),
            displayValue: `$${bn.toFixed(0)}B`,
            deltaDisplay:
              diffBn !== null
                ? `周环比 ${diffBn >= 0 ? "+" : ""}$${diffBn.toFixed(1)}B`
                : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(tgaBase, staleMap.get("us_tga"), wtregenRes.error);

  const hyOasBase = {
    id: "us_hy_oas",
    groupId: "central_bank_credit" as const,
    name: "美国高收益信用利差 (HY OAS)",
    shortLabel: "高收益信用利差",
    unit: "% (bps)",
    frequency: "日频" as const,
    methodology:
      "FRED BAMLH0A0HYM2：ICE BofA 美国高收益企业债期权调整利差（相对同期限国债的违约与流动性风险溢价）。",
    macroRole:
      "企业信用压力的核心晴雨表：低于 350 bps 通常偏宽松，突破 500 bps 提示信用紧缩升级。",
    sourceName: "FRED · ICE BofA",
    sourceCode: "BAMLH0A0HYM2",
    sourceUrl: "https://fred.stlouisfed.org/series/BAMLH0A0HYM2",
  };
  const usHyOas: MacroPulseMetric =
    "points" in hyOasRes
      ? (() => {
          const pts = hyOasRes.points;
          const last = pts[pts.length - 1];
          const prev = pts.length >= 2 ? pts[pts.length - 2] : null;
          const bps = Math.round(last.value * 100);
          return {
            ...hyOasBase,
            value: roundTo(last.value, 2),
            displayValue: `${last.value.toFixed(2)}% (${bps} bps)`,
            deltaDisplay: prev
              ? formatBpsDelta(last.value - prev.value, "较前值 ")
              : null,
            asOfDate: last.date,
            freshness: "live",
          };
        })()
      : degradeMetric(hyOasBase, staleMap.get("us_hy_oas"), hyOasRes.error);

  const cnAnchor = buildPbocAnchorMetric();

  // 3. FX & Cross-border
  const dxyBase = {
    id: "dxy",
    groupId: "fx_cross_border" as const,
    name: "美元指数 (DXY)",
    shortLabel: "美元指数 DXY",
    unit: "指数点",
    frequency: "日频" as const,
    methodology:
      "Yahoo Finance DX-Y.NYB：美元兑一篮子六种主要发达经济体货币（欧元权重 57.6%）的加权汇率指数。",
    macroRole: "衡量美元全球强弱与非美市场资金外流压力。",
    sourceName: "Yahoo Finance",
    sourceCode: "DX-Y.NYB",
    sourceUrl: "https://finance.yahoo.com/quote/DX-Y.NYB/",
  };
  const dxy: MacroPulseMetric =
    "latest" in dxyRes
      ? {
          ...dxyBase,
          value: roundTo(dxyRes.latest.value, 2),
          displayValue: dxyRes.latest.value.toFixed(2),
          deltaDisplay: formatPctChange(
            dxyRes.latest.value,
            dxyRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: dxyRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(dxyBase, staleMap.get("dxy"), dxyRes.error);

  const usdcnyBase = {
    id: "usdcny",
    groupId: "fx_cross_border" as const,
    name: "美元兑人民币 (USD/CNY)",
    shortLabel: "美元/人民币",
    unit: "CNY / 1 USD",
    frequency: "日频" as const,
    methodology:
      "Yahoo Finance CNY=X：1 美元折合人民币即期参考汇率。数值上升表示美元走强、人民币相对贬值。",
    macroRole:
      "人民币本位家庭配置美元资产时，决定“外币名义收益 → 人民币真实购买力”折算的关键变量。",
    sourceName: "Yahoo Finance",
    sourceCode: "CNY=X",
    sourceUrl: "https://finance.yahoo.com/quote/CNY=X/",
  };
  const usdcny: MacroPulseMetric =
    "latest" in cnyRes
      ? {
          ...usdcnyBase,
          value: roundTo(cnyRes.latest.value, 4),
          displayValue: cnyRes.latest.value.toFixed(4),
          deltaDisplay: formatPctChange(
            cnyRes.latest.value,
            cnyRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: cnyRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(usdcnyBase, staleMap.get("usdcny"), cnyRes.error);

  // 4. Real Economy & Commodities
  const wtiBase = {
    id: "wti",
    groupId: "real_economy_commodities" as const,
    name: "WTI 原油期货 (CL=F)",
    shortLabel: "WTI 原油",
    unit: "美元/桶",
    frequency: "日频" as const,
    methodology: "Yahoo Finance CL=F：纽约商品交易所西德克萨斯轻质原油主力连续合约收盘价。",
    macroRole: "全球能源成本与整体通胀预期的重要前瞻变量。",
    sourceName: "Yahoo Finance",
    sourceCode: "CL=F",
    sourceUrl: "https://finance.yahoo.com/quote/CL=F/",
  };
  const wti: MacroPulseMetric =
    "latest" in wtiRes
      ? {
          ...wtiBase,
          value: roundTo(wtiRes.latest.value, 2),
          displayValue: `$${wtiRes.latest.value.toFixed(2)}`,
          deltaDisplay: formatPctChange(
            wtiRes.latest.value,
            wtiRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: wtiRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(wtiBase, staleMap.get("wti"), wtiRes.error);

  const copperBase = {
    id: "copper",
    groupId: "real_economy_commodities" as const,
    name: "COMEX 铜期货 (HG=F)",
    shortLabel: "COMEX 铜",
    unit: "美元/磅",
    frequency: "日频" as const,
    methodology: "Yahoo Finance HG=F：COMEX 高品位铜期货连续合约（报价单位为美元/磅）。",
    macroRole: "“铜博士”：同时映射全球制造业周期、电网投资与数据中心资本开支。",
    sourceName: "Yahoo Finance",
    sourceCode: "HG=F",
    sourceUrl: "https://finance.yahoo.com/quote/HG=F/",
  };
  const copper: MacroPulseMetric =
    "latest" in hgRes
      ? {
          ...copperBase,
          value: roundTo(hgRes.latest.value, 3),
          displayValue: `$${hgRes.latest.value.toFixed(3)}`,
          deltaDisplay: formatPctChange(
            hgRes.latest.value,
            hgRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: hgRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(copperBase, staleMap.get("copper"), hgRes.error);

  const goldBase = {
    id: "gold",
    groupId: "real_economy_commodities" as const,
    name: "COMEX 黄金期货 (GC=F)",
    shortLabel: "COMEX 黄金",
    unit: "美元/盎司",
    frequency: "日频" as const,
    methodology: "Yahoo Finance GC=F：COMEX 黄金期货连续合约收盘价。",
    macroRole: "同时定价实际利率机会成本、主权信用对冲与央行购金需求。",
    sourceName: "Yahoo Finance",
    sourceCode: "GC=F",
    sourceUrl: "https://finance.yahoo.com/quote/GC=F/",
  };
  const gold: MacroPulseMetric =
    "latest" in gcRes
      ? {
          ...goldBase,
          value: roundTo(gcRes.latest.value, 1),
          displayValue: `$${gcRes.latest.value.toFixed(1)}`,
          deltaDisplay: formatPctChange(
            gcRes.latest.value,
            gcRes.previous?.value ?? null,
            "日环比 "
          ),
          asOfDate: gcRes.latest.date,
          freshness: "live",
        }
      : degradeMetric(goldBase, staleMap.get("gold"), gcRes.error);

  // Derived Copper / Gold ratio: (HG=F USD/lb * 1000) / (GC=F USD/oz)
  const copperGoldBase = {
    id: "copper_gold_ratio",
    groupId: "real_economy_commodities" as const,
    name: "铜金比 (派生口径)",
    shortLabel: "铜金比 (派生)",
    unit: "比值 (铜×1000÷金)",
    frequency: "日频" as const,
    methodology:
      "明确派生计算口径：COMEX 铜 (HG=F, 美元/磅) × 1000 ÷ COMEX 黄金 (GC=F, 美元/盎司)，非独立交易所合约，用于对照全球增长预期与避险情绪相对强弱。",
    macroRole:
      "铜代表顺周期工业需求、金代表避险与信用对冲；比值上行通常呼应名义增长改善，下行常提示避险升温。",
    sourceName: "派生自 Yahoo Finance (HG=F / GC=F)",
    sourceCode: "DERIVED:HG*1000/GC",
    sourceUrl: "https://finance.yahoo.com/quote/HG=F/",
  };

  let copperGoldRatio: MacroPulseMetric;
  if (
    copper.value !== null &&
    gold.value !== null &&
    gold.value > 0
  ) {
    const ratio = (copper.value * 1000) / gold.value;
    const bothLive = copper.freshness === "live" && gold.freshness === "live";
    let prevRatio: number | null = null;
    if (
      "latest" in hgRes &&
      "latest" in gcRes &&
      hgRes.previous &&
      gcRes.previous &&
      gcRes.previous.value > 0
    ) {
      prevRatio = (hgRes.previous.value * 1000) / gcRes.previous.value;
    }
    copperGoldRatio = {
      ...copperGoldBase,
      value: roundTo(ratio, 3),
      displayValue: ratio.toFixed(3),
      deltaDisplay: formatPctChange(ratio, prevRatio, "日环比 "),
      asOfDate:
        copper.asOfDate === gold.asOfDate
          ? copper.asOfDate
          : `${copper.asOfDate} / ${gold.asOfDate}`,
      freshness: bothLive ? "live" : "cached",
      unverifiableReason: bothLive
        ? undefined
        : "至少一条基础腿（铜或黄金）来自缓存快照，派生比值同步标注为缓存。",
    };
  } else {
    copperGoldRatio = degradeMetric(
      copperGoldBase,
      staleMap.get("copper_gold_ratio"),
      "铜或黄金基础数据暂不可核验"
    );
  }

  const snapshot: MacroPulseSnapshot = {
    fetchedAt: new Date(nowMs).toISOString(),
    cacheTtlHours: 6,
    fromCache: false,
    editorialNote:
      "仅展示低频、可核验的原口径世界经济慢变量（保留各指标原生单位、频率与截至日期），绝不拼凑伪综合“宏观温度计”。",
    groups: [
      {
        id: "rates_inflation",
        title: "利率与通胀",
        subtitle: "无风险折现率与购买力侵蚀锚",
        metrics: [usReal10y, usNom10y, usCurve, usCpi],
      },
      {
        id: "central_bank_credit",
        title: "央行与信用",
        subtitle: "美元准备金阀门、企业信用利差与中国社融锚",
        metrics: [fedWalcl, usTga, usHyOas, cnAnchor],
      },
      {
        id: "fx_cross_border",
        title: "跨境与汇率",
        subtitle: "全球美元强弱与人民币折算汇率",
        metrics: [dxy, usdcny],
      },
      {
        id: "real_economy_commodities",
        title: "实体与大宗",
        subtitle: "能源成本、工业周期与主权避险定价",
        metrics: [wti, copper, gold, copperGoldRatio],
      },
    ],
  };

  // Persist cache when at least one live metric succeeded
  const hasAnyLive = snapshot.groups.some((g) =>
    g.metrics.some((m) => m.freshness === "live")
  );
  if (hasAnyLive) {
    await writeCacheAtomic(cachePath, snapshot);
  }

  return snapshot;
}
