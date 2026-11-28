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

// =========================================================================
// v3: Quantified Reconciled Double-Entry Sector Accounting Cases (US & CN)
// =========================================================================

export interface QuantifiedLineItem {
  item: string;
  delta: number;
  counterparty: string;
}

export interface QuantifiedSectorAccount {
  sectorId: MacroSectorId;
  sectorName: string;
  assetChanges: QuantifiedLineItem[];
  liabilityChanges: QuantifiedLineItem[];
  equityDelta: number;
  equityNote?: string;
  liquidityTakeaway: string;
}

export interface QuantifiedLedgerVariant {
  id: string;
  label: string;
  summary: string;
  keyLiquidityVerdict: string;
  sectors: QuantifiedSectorAccount[];
}

export interface QuantifiedLedgerCase {
  id: string;
  region: "US" | "CN";
  title: string;
  shortTitle: string;
  unitLabel: string;
  currencyPrefix: string;
  scaleDescription: string;
  source?: { label: string; url: string };
  teachingPoint: string;
  variants: QuantifiedLedgerVariant[];
}

export interface SectorBalanceCheck {
  sectorName: string;
  totalAssetDelta: number;
  totalLiabilityDelta: number;
  equityDelta: number;
  /** Δ资产 − (Δ负债 + Δ净值)，严格应等于 0 */
  balanceDiff: number;
  isBalanced: boolean;
  /** 本部门净金融交易流：Δ资产 − Δ负债 */
  netFinancialFlow: number;
}

export interface QuantifiedVariantReconciliation {
  sectorChecks: SectorBalanceCheck[];
  allSectorsBalanced: boolean;
  totalSystemAssetDelta: number;
  totalSystemLiabilityDelta: number;
  totalSystemEquityDelta: number;
  /** 跨部门净金融交易合计 Σ(Δ资产 − Δ负债)，封闭对账体系严格应等于 0 */
  crossSectorNetFlowSum: number;
  isFullyReconciled: boolean;
}

export function verifyQuantifiedLedgerVariant(
  variant: QuantifiedLedgerVariant
): QuantifiedVariantReconciliation {
  const sectorChecks: SectorBalanceCheck[] = variant.sectors.map((sec) => {
    const totalAssetDelta = sec.assetChanges.reduce((s, x) => s + x.delta, 0);
    const totalLiabilityDelta = sec.liabilityChanges.reduce(
      (s, x) => s + x.delta,
      0
    );
    const balanceDiff = totalAssetDelta - (totalLiabilityDelta + sec.equityDelta);
    return {
      sectorName: sec.sectorName,
      totalAssetDelta,
      totalLiabilityDelta,
      equityDelta: sec.equityDelta,
      balanceDiff,
      isBalanced: Math.abs(balanceDiff) < 1e-9,
      netFinancialFlow: totalAssetDelta - totalLiabilityDelta,
    };
  });

  const totalSystemAssetDelta = sectorChecks.reduce(
    (s, x) => s + x.totalAssetDelta,
    0
  );
  const totalSystemLiabilityDelta = sectorChecks.reduce(
    (s, x) => s + x.totalLiabilityDelta,
    0
  );
  const totalSystemEquityDelta = sectorChecks.reduce(
    (s, x) => s + x.equityDelta,
    0
  );
  const crossSectorNetFlowSum = sectorChecks.reduce(
    (s, x) => s + x.netFinancialFlow,
    0
  );
  const allSectorsBalanced = sectorChecks.every((c) => c.isBalanced);
  const isFullyReconciled =
    allSectorsBalanced &&
    Math.abs(crossSectorNetFlowSum) < 1e-9 &&
    Math.abs(totalSystemEquityDelta) < 1e-9;

  return {
    sectorChecks,
    allSectorsBalanced,
    totalSystemAssetDelta,
    totalSystemLiabilityDelta,
    totalSystemEquityDelta,
    crossSectorNetFlowSum,
    isFullyReconciled,
  };
}

function remittanceVariant(
  id: string,
  amount: number,
  centralBank: string,
  treasury: string
): QuantifiedLedgerVariant {
  return {
    id,
    label: "央行向财政划付利润",
    summary: "把已披露的累计划付金额按一次结算复算。央行负债端增加国库存款，同时减少可分配利润。财政端增加存款，同时确认收入。",
    keyLiquidityVerdict: "国库存款增加。仅看划款环节，银行准备金和居民、企业存款均不变。",
    sectors: [
      {
        sectorId: "government",
        sectorName: treasury,
        assetChanges: [{ item: "央行国库存款", delta: amount, counterparty: centralBank }],
        liabilityChanges: [],
        equityDelta: amount,
        equityNote: "收到央行利润上缴",
        liquidityTakeaway: "财政获得可用于后续支出的国库资金。",
      },
      {
        sectorId: "central_bank",
        sectorName: centralBank,
        assetChanges: [],
        liabilityChanges: [{ item: "国库存款负债", delta: amount, counterparty: treasury }],
        equityDelta: -amount,
        equityNote: "划出可分配利润",
        liquidityTakeaway: "央行总资产在这笔结算中不变。",
      },
    ],
  };
}

export const QUANTIFIED_LEDGER_CASES: QuantifiedLedgerCase[] = [
  {
    id: "us_tga_100b_reconciliation",
    region: "US",
    title: "美国案例：财政部净发债 $1,000 亿并回补 TGA 账户（双资金源配平对照）",
    shortTitle: "美国 · 发债与 TGA",
    unitLabel: "十亿美元 ($B)",
    currencyPrefix: "$",
    scaleDescription: "课堂算例，假设发行额相同，用两种资金来源对照。每笔金额单位为十亿美元。",
    teachingPoint:
      "同样是财政部净发债 $100B 回补 TGA，如果由货币基金 (MMF) 动用美联储 ON RRP 买单，银行准备金纹丝不动；如果由私营储户提款买单，商业银行准备金直接蒸发 -$100B！看懂复式记账就能避免被“发债必抽水”的口号误导。",
    variants: [
      {
        id: "us_tga_via_on_rrp",
        label: "路径 A：货币基金从 ON RRP 买单（准备金零流失）",
        summary:
          "财政部发行 $100B 短期国库券 (T-Bills)，货币市场基金 (MMF) 退出美联储隔夜逆回购 (ON RRP) 来认购。美联储总资产不变，负债端只是 ON RRP → TGA 内部腾挪。",
        keyLiquidityVerdict: "商业银行准备金变动 $0B · 银行存款变动 $0B（对银行流动性中性）",
        sectors: [
          {
            sectorId: "government",
            sectorName: "美国财政部 (Treasury)",
            assetChanges: [
              {
                item: "TGA 财政存款（存美联储）",
                delta: 100,
                counterparty: "美联储 (Fed)",
              },
            ],
            liabilityChanges: [
              {
                item: "短期国库券 (T-Bills)",
                delta: 100,
                counterparty: "货币市场基金 (MMF)",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "资产与负债同步扩表 +$100B，现金先锁在 TGA 账户待拨付。",
          },
          {
            sectorId: "corporates",
            sectorName: "货币市场基金 (MMF / 非银)",
            assetChanges: [
              {
                item: "持有短期国库券 (T-Bills)",
                delta: 100,
                counterparty: "美国财政部",
              },
              {
                item: "美联储 ON RRP 逆回购头寸",
                delta: -100,
                counterparty: "美联储 (Fed)",
              },
            ],
            liabilityChanges: [
              {
                item: "MMF 基金份额（无赎回）",
                delta: 0,
                counterparty: "居民与企业投资者",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "仅是资产端内部置换（ON RRP → T-Bills），未抽走一分钱银行存款。",
          },
          {
            sectorId: "central_bank",
            sectorName: "美联储 (Federal Reserve)",
            assetChanges: [
              {
                item: "持有证券总资产 (WALCL)",
                delta: 0,
                counterparty: "无变化",
              },
            ],
            liabilityChanges: [
              {
                item: "财政部 TGA 账户余额",
                delta: 100,
                counterparty: "美国财政部",
              },
              {
                item: "隔夜逆回购协议 (ON RRP)",
                delta: -100,
                counterparty: "货币市场基金 (MMF)",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "负债端内部一增一减，银行准备金余额保持原样（$0B 流失）。",
          },
          {
            sectorId: "commercial_banks",
            sectorName: "商业银行体系",
            assetChanges: [
              {
                item: "美联储准备金余额",
                delta: 0,
                counterparty: "美联储 (Fed)",
              },
            ],
            liabilityChanges: [
              {
                item: "私营部门存款",
                delta: 0,
                counterparty: "居民与企业",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "完全绕过商业银行表内，这也是 2023 下半年 TGA 重建未砸盘美股的账本真相。",
          },
        ],
      },
      {
        id: "us_tga_via_bank_reserves",
        label: "路径 B：居民/机构提存款买债（准备金直抽 -$100B）",
        summary:
          "当 ON RRP 已接近枯竭或发行中长期附息国债时，非银/居民动用商业银行存款购买 $100B 美债，银行必须划转等额准备金至美联储 TGA 账户。",
        keyLiquidityVerdict: "商业银行准备金 -$100B · 商业银行存款 -$100B（实质抽紧美元流动性）",
        sectors: [
          {
            sectorId: "government",
            sectorName: "美国财政部 (Treasury)",
            assetChanges: [
              {
                item: "TGA 财政存款（存美联储）",
                delta: 100,
                counterparty: "美联储 (Fed)",
              },
            ],
            liabilityChanges: [
              {
                item: "中长期附息国债 (Notes/Bonds)",
                delta: 100,
                counterparty: "居民与私营机构",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "财政部负债增加 +$100B，现金回笼至 TGA 账户。",
          },
          {
            sectorId: "households",
            sectorName: "居民与私营买家",
            assetChanges: [
              {
                item: "持有中长期美债",
                delta: 100,
                counterparty: "美国财政部",
              },
              {
                item: "商业银行活期/定期存款",
                delta: -100,
                counterparty: "商业银行体系",
              },
            ],
            liabilityChanges: [
              {
                item: "负债端无变化",
                delta: 0,
                counterparty: "无变化",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "私营部门把高流动性银行存款换成了有久期价格波动的美债。",
          },
          {
            sectorId: "commercial_banks",
            sectorName: "商业银行体系",
            assetChanges: [
              {
                item: "美联储准备金余额",
                delta: -100,
                counterparty: "美联储 (Fed)",
              },
            ],
            liabilityChanges: [
              {
                item: "居民与私营部门存款",
                delta: -100,
                counterparty: "居民与私营买家",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "银行体系同步缩表 -$100B，准备金率下降、拆借与回购利率承压。",
          },
          {
            sectorId: "central_bank",
            sectorName: "美联储 (Federal Reserve)",
            assetChanges: [
              {
                item: "持有证券总资产 (WALCL)",
                delta: 0,
                counterparty: "无变化",
              },
            ],
            liabilityChanges: [
              {
                item: "财政部 TGA 账户余额",
                delta: 100,
                counterparty: "美国财政部",
              },
              {
                item: "商业银行准备金",
                delta: -100,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "准备金 = WALCL − TGA − ON RRP：当 ON RRP 耗尽，TGA 每涨 $1 准备金直掉 $1。",
          },
        ],
      },
    ],
  },
  {
    id: "cn_fiscal_1t_rrr_credit",
    region: "CN",
    title: "中国案例：财政增发 ¥10,000 亿国债 + 央行降准与银行信用派生对照",
    shortTitle: "中国 · 发债与降准",
    unitLabel: "亿元 (¥)",
    currencyPrefix: "¥",
    scaleDescription: "课堂算例，发债、降准和放贷金额均为设定值。每笔金额单位为亿元人民币。",
    teachingPoint:
      "用复式记账拆穿常见误区：发国债本身先抽走银行超额准备金、降准只是把“冻结的法定准备金”解锁为“可用超额准备金”（基础货币总量不变！）；唯有当财政把钱花给实体、且商业银行把钱贷出去时，广义货币 M2 才真正派生增长。",
    variants: [
      {
        id: "cn_stage1_issuance_rrr",
        label: "阶段 1：发债 ¥10,000 亿 + 降准释放 ¥5,000 亿（M2 尚未增加）",
        summary:
          "商业银行动用超额准备金认购 ¥10,000 亿新发国债，资金划入央行国库存款；同期央行下调法定存款准备金率，将 ¥5,000 亿法定准备金转为超额准备金以对冲流动性缺口。",
        keyLiquidityVerdict: "缴款使银行准备金及基础货币减少 ¥10,000 亿，降准调整准备金结构。实体 M2 变动 ¥0 亿。",
        sectors: [
          {
            sectorId: "government",
            sectorName: "中央财政",
            assetChanges: [
              {
                item: "央行国库存款（待支出）",
                delta: 10000,
                counterparty: "中国人民银行 (PBOC)",
              },
            ],
            liabilityChanges: [
              {
                item: "未偿国债存量",
                delta: 10000,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "国债发行完毕但财政资金尚停留在央行国库，未进入实体经济。",
          },
          {
            sectorId: "commercial_banks",
            sectorName: "商业银行体系",
            assetChanges: [
              {
                item: "持有国债资产",
                delta: 10000,
                counterparty: "中央财政",
              },
              {
                item: "超额准备金（认购国债缴款）",
                delta: -10000,
                counterparty: "中国人民银行 (PBOC)",
              },
              {
                item: "法定存款准备金（降准下调）",
                delta: -5000,
                counterparty: "中国人民银行 (PBOC)",
              },
              {
                item: "超额准备金（降准解锁回补）",
                delta: 5000,
                counterparty: "中国人民银行 (PBOC)",
              },
            ],
            liabilityChanges: [
              {
                item: "实体企业与居民存款",
                delta: 0,
                counterparty: "企业与居民部门",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "超额准备金净变动 -¥5,000 亿（缴款 -10,000 + 降准释放 +5,000），法定准备金另减 ¥5,000 亿。",
          },
          {
            sectorId: "central_bank",
            sectorName: "中国人民银行 (PBOC)",
            assetChanges: [
              {
                item: "央行总资产（未扩表）",
                delta: 0,
                counterparty: "无变化",
              },
            ],
            liabilityChanges: [
              {
                item: "政府财政存款",
                delta: 10000,
                counterparty: "中央财政",
              },
              {
                item: "商业银行法定存款准备金",
                delta: -5000,
                counterparty: "商业银行体系",
              },
              {
                item: "商业银行超额准备金（净变动）",
                delta: -5000,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "降准不改变央行资产负债表规模，而是通过调整准备金结构平滑财政发债扰动。",
          },
          {
            sectorId: "corporates",
            sectorName: "企业与居民部门",
            assetChanges: [
              {
                item: "银行存款（M2 组成）",
                delta: 0,
                counterparty: "商业银行体系",
              },
            ],
            liabilityChanges: [
              {
                item: "银行贷款",
                delta: 0,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "财政支拨前，实体账上现金与广义货币 M2 均无变化。",
          },
        ],
      },
      {
        id: "cn_stage2_spend_and_credit_creation",
        label: "阶段 2：财政支拨 ¥10,000 亿 + 银行放贷 ¥15,000 亿（M2 派生 +¥25,000 亿）",
        summary:
          "财政将 ¥10,000 亿国库资金全额拨付实体项目（形成企业存款并回流银行准备金）；随后商业银行依托充裕准备金向实体新增 ¥15,000 亿贷款（贷款创造等额存款）。",
        keyLiquidityVerdict:
          "财政拨款使准备金回流 ¥10,000 亿。私人部门净金融资产增加 ¥10,000 亿，广义货币 M2 增加 ¥25,000 亿。",
        sectors: [
          {
            sectorId: "government",
            sectorName: "中央财政",
            assetChanges: [
              {
                item: "央行国库存款（财政支拨）",
                delta: -10000,
                counterparty: "中国人民银行 / 实体收款方",
              },
            ],
            liabilityChanges: [
              {
                item: "国债存量不变",
                delta: 0,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: -10000,
            equityNote: "财政净赤字支出 -¥10,000 亿（对应实体私人部门净金融资产增加 +¥10,000 亿）",
            liquidityTakeaway: "政府赤字是私人部门净金融盈余的镜像来源。",
          },
          {
            sectorId: "central_bank",
            sectorName: "中国人民银行 (PBOC)",
            assetChanges: [
              {
                item: "央行总资产不变",
                delta: 0,
                counterparty: "无变化",
              },
            ],
            liabilityChanges: [
              {
                item: "政府财政存款减少",
                delta: -10000,
                counterparty: "中央财政",
              },
              {
                item: "商业银行准备金回流",
                delta: 10000,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "财政把钱花出去，准备金自动从国库回流商业银行体系。",
          },
          {
            sectorId: "commercial_banks",
            sectorName: "商业银行体系",
            assetChanges: [
              {
                item: "央行准备金（财政支出回流）",
                delta: 10000,
                counterparty: "中国人民银行 (PBOC)",
              },
              {
                item: "新增实体企业贷款",
                delta: 15000,
                counterparty: "企业与居民部门",
              },
            ],
            liabilityChanges: [
              {
                item: "企业存款（收到财政拨款）",
                delta: 10000,
                counterparty: "企业与居民部门",
              },
              {
                item: "企业存款（贷款同步派生）",
                delta: 15000,
                counterparty: "企业与居民部门",
              },
            ],
            equityDelta: 0,
            liquidityTakeaway: "商业银行扩表 +¥25,000 亿：直观演示“财政投放 + 贷款创造存款”共同推升 M2。",
          },
          {
            sectorId: "corporates",
            sectorName: "企业与居民部门",
            assetChanges: [
              {
                item: "银行存款（财政拨款入账）",
                delta: 10000,
                counterparty: "商业银行 / 中央财政",
              },
              {
                item: "银行存款（获贷派生资金）",
                delta: 15000,
                counterparty: "商业银行体系",
              },
            ],
            liabilityChanges: [
              {
                item: "新增商业银行贷款负债",
                delta: 15000,
                counterparty: "商业银行体系",
              },
            ],
            equityDelta: 10000,
            equityNote: "实体部门净金融资产 +¥10,000 亿（恰好配平中央财政赤字 -¥10,000 亿）",
            liquidityTakeaway: "实体存款（M2）大增 +¥25,000 亿；其中财政投放不增加私人负债，银行贷款同时增加私人负债。",
          },
        ],
      },
    ],
  },
  {
    id: "us_fed_remittances_2022",
    region: "US",
    title: "美联储 2022 年向财政部划付利润 760.31 亿美元",
    shortTitle: "美国 · 2022 利润上缴",
    unitLabel: "十亿美元 ($B)",
    currencyPrefix: "$",
    scaleDescription: "2022 年累计实际披露金额。分录按收付合并口径复算划款环节，单位为十亿美元。",
    source: {
      label: "美联储年报 · 储备银行收支表",
      url: "https://www.federalreserve.gov/publications/2023-ar-payment-system-and-reserve-bank-oversight.htm",
    },
    teachingPoint: "对照财政发债案例。两笔交易都可能增加国库存款，各自对应的负债与净值变动可以逐项核对。",
    variants: [remittanceVariant("fed_remit_2022", 76.031, "美联储", "美国财政部")],
  },
  {
    id: "cn_pboc_remittances_2022",
    region: "CN",
    title: "人民银行 2022 年前三季度向财政上缴结存利润 1.13 万亿元",
    shortTitle: "中国 · 2022 利润上缴",
    unitLabel: "亿元 (¥)",
    currencyPrefix: "¥",
    scaleDescription: "2022 年前三季度累计实际披露金额。分录按收付合并口径复算划款环节，单位为亿元人民币。",
    source: {
      label: "人民银行 2022 年第三季度货币政策执行报告",
      url: "https://www.pbc.gov.cn/zhengcehuobisi/125207/125227/125957/4584071/41e6caf3396f4e96b37f400bfa148b6d/2022111619490056498.pdf",
    },
    teachingPoint: "区分央行先把利润划入国库、财政随后支出这两个环节。第一个环节增加了财政存款。",
    variants: [remittanceVariant("pboc_remit_2022", 11_300, "中国人民银行", "中央财政")],
  },
];

