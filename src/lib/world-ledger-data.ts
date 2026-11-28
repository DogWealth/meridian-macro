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
    coreRole: "消费主体与储蓄来源。资产端决定财富效应，负债端决定偿债对消费的挤压程度。",
    usBalanceSheet: {
      mainAssets: "股票、共同基金与退休账户（401k / IRA）、房产、货币市场基金",
      mainLiabilities: "30 年期固定利率房贷、信用卡与汽车消费贷",
      structuralFeature:
        "股票等金融资产占比高，存量房贷多为 30 年低息固定利率。因此，加息对存量偿债的即时冲击较弱，居民支出更易受股市财富效应影响。",
    },
    cnBalanceSheet: {
      mainAssets: "银行存款、住宅房产、银行理财与保险",
      mainLiabilities: "浮动或按 LPR 重定价的房贷、经营贷与消费贷",
      structuralFeature:
        "存款与房产占绝对主导。当房价预期转弱，或存量房贷利率高于理财收益时，居民倾向于提前还贷、主动缩表，进而压低货币乘数与消费意愿。",
    },
  },
  {
    id: "corporates",
    name: "非金融企业",
    englishName: "Non-Financial Corporates",
    coreRole: "资本开支（CapEx）、就业与信用派生的主要引擎。",
    usBalanceSheet: {
      mainAssets: "现金、短期国库券、应收账款、知识产权与机器厂房",
      mainLiabilities: "以直接融资为主，包括投资级与高收益企业债、商业票据和股权融资",
      structuralFeature:
        "大型企业高度依赖债券市场直接融资。高收益债信用利差（HY OAS）是观察企业再融资压力最敏感的晴雨表。",
    },
    cnBalanceSheet: {
      mainAssets: "固定资产、存货、应收账款与银行活期存款",
      mainLiabilities: "以银行贷款等间接融资为主，辅以信用债与票据",
      structuralFeature:
        "企业融资高度依赖银行信贷。民营与中小微企业对土地、房产等抵押品及回款周期格外敏感，M1 活期存款增速往往折射出企业的扩产意愿。",
    },
  },
  {
    id: "commercial_banks",
    name: "商业银行",
    englishName: "Commercial Banks",
    coreRole: "通过“贷款创造存款”扩张广义货币，连接央行基础货币与实体信用。",
    usBalanceSheet: {
      mainAssets: "央行准备金、美债与住房抵押支持证券（MBS）、工商及商业地产贷款",
      mainLiabilities: "居民与企业存款、同业拆借、联邦住房贷款银行借款",
      structuralFeature:
        "银行存款长期面临货币市场基金（MMF）的分流竞争。高利率环境下，银行持有的长久期美债容易积累账面浮亏，2023 年硅谷银行风波便是典型案例。",
    },
    cnBalanceSheet: {
      mainAssets: "企业与居民贷款、国债及地方政府债、央行准备金",
      mainLiabilities: "居民定期与企业存款、同业存单、向央行借款（MLF / 逆回购）",
      structuralFeature:
        "商业银行是金融体系的核心枢纽。当净息差收窄、有效信贷需求不足时，资金易在金融体系内沉淀或流向利率债，社融扩张未必迅速转化为实体通胀。",
    },
  },
  {
    id: "central_bank",
    name: "中央银行",
    englishName: "Fed vs PBOC",
    coreRole: "最终流动性供给者与无风险利率之锚，通过资产负债表吞吐基础货币。",
    usBalanceSheet: {
      mainAssets: "美国国债、机构 MBS、紧急流动性贴现窗口",
      mainLiabilities: "银行准备金、隔夜逆回购（ON RRP）、财政部 TGA 账户、流通现钞",
      structuralFeature:
        "核心流动性恒等式为：银行准备金 ≈ 美联储总资产（WALCL）− TGA − ON RRP − 流通现钞。无论是央行缩表（QT）还是财政部回补 TGA，都会挤压准备金空间。",
    },
    cnBalanceSheet: {
      mainAssets: "外汇占款（历史主力）、对存款性机构债权（MLF、逆回购与再贷款）",
      mainLiabilities: "法定与超额准备金、货币发行、政府存款",
      structuralFeature:
        "数量型工具（降准、MLF、买断式逆回购）与价格型工具（7 天逆回购利率、LPR）并用，需在稳增长、稳汇率与守住银行净息差之间保持平衡。",
    },
  },
  {
    id: "government",
    name: "政府与财政",
    englishName: "Treasury / Fiscal",
    coreRole: "通过发债与财政支出调节全社会净金融资产存量：政府赤字在账面上对应私人部门的净金融盈余。",
    usBalanceSheet: {
      mainAssets: "财政部在美联储的 TGA 存款账户、税收债权",
      mainLiabilities: "短期国库券（T-Bills）、中长期附息国债（Notes / Bonds）",
      structuralFeature:
        "依托美元的全球储备货币地位，美国财政赤字通过发债吸收全球储蓄。发债的久期结构（多发短债还是多发长债）会直接牵动 10 年期美债期限溢价。",
    },
    cnBalanceSheet: {
      mainAssets: "国库存款、国有股权与基建资产、土地财政收入权",
      mainLiabilities: "国债、地方政府一般债与专项债，以及广义口径下的地方平台债务",
      structuralFeature:
        "中央政府杠杆率相对较低，地方政府及广义平台杠杆偏高。化债周期中，中央加杠杆置换地方高息债务，是打破通缩循环的关键政策抓手。",
    },
  },
  {
    id: "external_bop",
    name: "跨境与国际收支",
    englishName: "External / BoP",
    coreRole: "连接中外利差、贸易顺差与汇率波动，决定跨境资本的流入与流出。",
    usBalanceSheet: {
      mainAssets: "美国居民与机构持有的海外股权及直接投资",
      mainLiabilities: "全球央行与海外机构持有的美债、美股与美元存款",
      structuralFeature:
        "长期呈现经常账户逆差、资本金融账户顺差的格局。全球贸易盈余持续回流购买美债与美股，使美元流动性成为全球资产的定价之锚。",
    },
    cnBalanceSheet: {
      mainAssets: "官方外汇储备、商业银行与出口企业持有的海外美元存款及债券",
      mainLiabilities: "外资持有的 A 股与港股、在华外商直接投资（FDI）及境内债券",
      structuralFeature:
        "巨额货物贸易顺差构成了人民币的基本盘，但出口企业的结汇意愿深受中美利差左右。利差倒挂期间，美元留存海外，汇率便容易承压。",
    },
  },
];

export const WORLD_LEDGER_SHOCKS: WorldLedgerShockScenario[] = [
  {
    id: "us_treasury_tga_drain",
    title: "冲击 1：美国财政大额发债与 TGA 账户回补",
    regionFocus: "US",
    regionLabel: "美国财政与央行资金管道",
    triggerSummary:
      "美国财政部为补充国库一般账户（TGA）现金密集发债。市场主体付款认购美债，资金便从私营金融体系回流至美联储账上的财政部账户。",
    moneyFlowChain: [
      {
        step: 1,
        from: "美国财政部",
        to: "商业银行、货币基金与非银机构",
        instrument: "新发美债（短债或中长期国债）",
        note: "财政部发债增加负债，买家以美元现金支付。",
      },
      {
        step: 2,
        from: "商业银行准备金或隔夜逆回购（ON RRP）",
        to: "美联储负债端 · TGA 账户",
        instrument: "基础货币划转",
        note: "在财政部花出这笔钱之前，资金从私营金融体系转入 TGA 账户，相当于暂时冻结。",
      },
      {
        step: 3,
        from: "财政部 TGA 支出（滞后发生）",
        to: "居民与企业存款",
        instrument: "基建、补贴与利息支出",
        note: "待财政部拨付资金后，流动性才会重新回流银行准备金与私营部门存款。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "government",
        sectorName: "美国财政部",
        region: "US",
        assetChange: "TGA 现金存款上升",
        assetDirection: "up",
        liabilityChange: "未偿国债存量上升",
        liabilityDirection: "up",
        netLiquidityEffect: "发债资金拨付前，净回笼市场流动性",
        mechanismNote: "资产与负债同步扩张，待财政支拨后才向私营部门释放流动性。",
      },
      {
        sectorId: "central_bank",
        sectorName: "美联储",
        region: "US",
        assetChange: "总资产（WALCL）不变",
        assetDirection: "flat",
        liabilityChange: "TGA 增加，银行准备金或 ON RRP 减少",
        liabilityDirection: "down",
        netLiquidityEffect: "负债端内部腾挪；若消耗银行准备金，则会收紧金融条件",
        mechanismNote: "流动性恒等式：准备金 = 总资产 − TGA − ON RRP − 流通现钞。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "商业银行与非银买家",
        region: "US",
        assetChange: "美债持仓增加，准备金或现金减少",
        assetDirection: "flat",
        liabilityChange: "若储户提款买债，则银行存款减少",
        liabilityDirection: "down",
        netLiquidityEffect: "高流动性现金置换成带有久期波动的国债",
        mechanismNote: "若新债集中在长端，一级交易商资产负债表承压，容易推高 10 年期期限溢价。",
      },
    ],
    assetImplications: {
      rates: "长端国债供给增加，推升 10 年期名义与实际利率，收益率曲线趋陡。",
      equities: "若直接消耗银行准备金，高估值成长股会面临贴现率上行与流动性收紧的双重压制。",
      fx: "美元流动性边际收紧，短期往往支撑美元指数（DXY）。",
      commodities: "实际利率走高短期压制黄金，除非市场开始担忧美国财政可持续性。",
    },
    counterExampleBoundary:
      "如果财政部主要发行短期国库券（T-Bills），且由货币市场基金动用存放在美联储隔夜逆回购（ON RRP）的闲置资金认购，账面上只是 ON RRP 减少、TGA 增加，商业银行准备金几乎不流失。此时“TGA 回补必然打压美股”的常见推断就会失效，2023 年下半年便是经典例证。",
    verifyWithMetricIds: ["us_tga", "fed_walcl", "us_real_10y", "us_nom_10y"],
  },
  {
    id: "cn_tsf_household_prepay",
    title: "冲击 2：中国社融扩张与居民提前还贷并存",
    regionFocus: "CN",
    regionLabel: "中国信用与资产负债表修复",
    triggerSummary:
      "政府债与政策性信贷稳住了社融总量，但因存量房贷利率高于理财收益、收入预期偏谨慎，居民持续提前还贷，广义货币活跃度因此偏低。",
    moneyFlowChain: [
      {
        step: 1,
        from: "居民存款",
        to: "商业银行按揭贷款回笼",
        instrument: "提前还贷（信用收缩）",
        note: "放贷创造存款，提前还贷则同步注销存款与银行贷款资产。",
      },
      {
        step: 2,
        from: "财政发债（国债与专项债）",
        to: "商业银行认购及财政支出",
        instrument: "政府债券纳入社融",
        note: "政府加杠杆对冲私营部门去杠杆，稳住社融总量增速。",
      },
      {
        step: 3,
        from: "企业活期与居民消费",
        to: "居民定期存款沉淀",
        instrument: "活期向定期转化（M1 弱于 M2）",
        note: "货币并未凭空消失，但流通速度下降，表现为 M1 与 M2 剪刀差扩大。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "households",
        sectorName: "中国居民部门",
        region: "CN",
        assetChange: "银行存款减少",
        assetDirection: "down",
        liabilityChange: "房贷负债同步减少",
        liabilityDirection: "down",
        netLiquidityEffect: "居民主动缩表，现金流优先用于减债而非消费",
        mechanismNote: "当无风险理财收益低于存量房贷利率时，提前还贷是最理性的确定性选择。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "中国商业银行",
        region: "CN",
        assetChange: "个人按揭减少，增配国债与低息企业贷",
        assetDirection: "flat",
        liabilityChange: "居民还款抵消存款，存款定期化比例上升",
        liabilityDirection: "down",
        netLiquidityEffect: "高息资产流失，净息差承压，倒逼银行增配长久期利率债",
        mechanismNote: "这也是中国债券牛市与“资产荒”长期并存的账本根源。",
      },
      {
        sectorId: "government",
        sectorName: "财政部门",
        region: "CN",
        assetChange: "财政存款增加（发债后待拨付）",
        assetDirection: "up",
        liabilityChange: "国债与专项债存量扩大",
        liabilityDirection: "up",
        netLiquidityEffect: "承担全社会信用托底角色，支出落地速度决定名义增长斜率",
        mechanismNote: "关键在于追踪财政资金是否真正转化为企业订单与居民收入，而不只是用于债务滚续。",
      },
    ],
    assetImplications: {
      rates: "境内无风险收益率易下难上，长债持续获得银行配置需求支撑。",
      equities: "高股息红利资产受类债资金青睐；顺周期消费与地产链仍需等待 M1 企稳回升确认。",
      fx: "若中美利差持续倒挂，人民币短期承压，需依靠出口顺差与结汇缓冲。",
      commodities: "螺纹钢、铁矿等中国地产敏感品种承压，铜等受全球电网与 AI 需求支撑的品种表现分化。",
    },
    counterExampleBoundary:
      "若政策大幅下调存量房贷利率，并配合中央财政直接向居民与消费端发力，提前还贷的动机便会迅速减弱。届时即便社融总量尚未飙升，M1 环比回暖与高频消费数据也会先于信贷总量触发股市重估。",
    verifyWithMetricIds: ["cn_tsf_m1m2", "usdcny", "copper", "gold"],
  },
  {
    id: "energy_price_spike",
    title: "冲击 3：供给冲击引发原油与能源价格跳涨",
    regionFocus: "US_CN_LINK",
    regionLabel: "中美联动 · 滞胀供给冲击",
    triggerSummary:
      "地缘冲突或供给中断推高原油与航运成本，直接抬升全球 CPI 预期，同时相当于对能源净进口国居民征收了一笔“隐性石油税”。",
    moneyFlowChain: [
      {
        step: 1,
        from: "居民与制造企业现金流",
        to: "上游能源生产商与资源出口国",
        instrument: "能源采购与终端油电支出",
        note: "收入从消费倾向较高的普通家庭，转移至上游能源生产部门。",
      },
      {
        step: 2,
        from: "能源涨价推高整体 CPI",
        to: "央行降息空间受限，利率维持高位",
        instrument: "货币政策反应函数",
        note: "央行担忧通胀预期脱锚，被迫推迟降息，甚至维持更高的实际利率。",
      },
      {
        step: 3,
        from: "高利率叠加成本挤压",
        to: "中下游企业毛利率收缩",
        instrument: "企业盈利下修",
        note: "若终端需求偏弱、企业无法顺利提价转嫁，便会形成典型的滞胀压力。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "households",
        sectorName: "居民部门（中美）",
        region: "CROSS_BORDER",
        assetChange: "实际储蓄与可支配现金流受挤压",
        assetDirection: "down",
        liabilityChange: "名义债务不变，但生活刚性支出占比上升",
        liabilityDirection: "flat",
        netLiquidityEffect: "挤出非必需消费支出",
        mechanismNote: "美国汽油价格直接牵动居民通胀预期；中国能源对外依存度高，会抬升制造业成本。",
      },
      {
        sectorId: "corporates",
        sectorName: "上游能源与中下游制造",
        region: "CROSS_BORDER",
        assetChange: "上游现金大增，中下游存货与成本抬升",
        assetDirection: "flat",
        liabilityChange: "弱资质中下游企业营运借贷压力上升",
        liabilityDirection: "up",
        netLiquidityEffect: "利润在产业链内部剧烈再分配",
        mechanismNote: "需区分具备定价权的上游龙头与纯成本承压的加工环节。",
      },
      {
        sectorId: "central_bank",
        sectorName: "美联储与全球央行",
        region: "US",
        assetChange: "政策操作受通胀约束",
        assetDirection: "flat",
        liabilityChange: "高利率维持，宽松周期被迫推迟",
        liabilityDirection: "down",
        netLiquidityEffect: "难以轻易通过降息对冲经济放缓",
        mechanismNote: "供给冲击是央行最棘手的局面：加息会压抑需求，降息又可能助长通胀预期。",
      },
    ],
    assetImplications: {
      rates: "通胀预期抬升叠加降息推迟，推高 10 年期名义利率，长债价格承压。",
      equities: "上游资源与能源板块跑赢，长久期科技成长及航空、化工等中下游行业承压。",
      fx: "美国已是能源净出口国，油价跳涨往往改善美元贸易条件，压制纯能源进口国货币。",
      commodities: "WTI 原油领涨，黄金受益于通胀与避险需求，铜则可能因衰退担忧走弱，铜金比回落。",
    },
    counterExampleBoundary:
      "若油价跳涨发生在需求本就疲弱的阶段，高油价很快会抑制终端消费（需求破坏）。核心通胀难以持续蔓延，长端美债收益率反而在冲高后因衰退预期迅速回落。",
    verifyWithMetricIds: ["wti", "us_cpi_yoy", "us_nom_10y", "copper_gold_ratio"],
  },
  {
    id: "fed_hike_qt",
    title: "冲击 4：美联储加息与缩表（QT）收紧全球美元信用",
    regionFocus: "US_CN_LINK",
    regionLabel: "全球美元流动性周期",
    triggerSummary:
      "美联储上调政策利率，并让到期国债与 MBS 自然退出不再续作，在抬高无风险利率的同时回笼基础货币，推升全球资产贴现率。",
    moneyFlowChain: [
      {
        step: 1,
        from: "美联储资产端（国债与 MBS 到期）",
        to: "财政部再融资发债由私营部门承接",
        instrument: "量化紧缩（QT）",
        note: "美联储退出最大买家位置，私营市场必须承接更多债券供给。",
      },
      {
        step: 2,
        from: "商业银行低息活期存款",
        to: "高息货币市场基金（MMF）",
        instrument: "存款搬家",
        note: "高短端利率吸引存款流出中小银行，推高银行负债成本。",
      },
      {
        step: 3,
        from: "高估值长久期资产与新兴市场",
        to: "高息美元短债与现金",
        instrument: "跨境资金回流与贴现率重估",
        note: "美元无风险现金收益升至 4%–5%，显著抬高一切风险资产的机会成本。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "central_bank",
        sectorName: "美联储",
        region: "US",
        assetChange: "持仓国债与 MBS 减少（WALCL 下降）",
        assetDirection: "down",
        liabilityChange: "银行准备金与 ON RRP 合计下降",
        liabilityDirection: "down",
        netLiquidityEffect: "基础货币收缩",
        mechanismNote: "直接压缩金融体系的超额流动性缓冲垫。",
      },
      {
        sectorId: "commercial_banks",
        sectorName: "美国商业银行",
        region: "US",
        assetChange: "准备金减少，长债持仓浮亏扩大",
        assetDirection: "down",
        liabilityChange: "低息存款流失至货币市场基金",
        liabilityDirection: "down",
        netLiquidityEffect: "银行信贷标准收紧，中小企业融资门槛抬高",
        mechanismNote: "高收益信用利差（HY OAS）往往滞后 3–9 个月，待企业再融资高峰临近时才显露压力。",
      },
      {
        sectorId: "external_bop",
        sectorName: "新兴市场与跨境资本",
        region: "CROSS_BORDER",
        assetChange: "外资阶段性回流美元资产",
        assetDirection: "down",
        liabilityChange: "美元外债还本付息成本飙升",
        liabilityDirection: "up",
        netLiquidityEffect: "非美货币及港股等离岸流动性敏感市场承压",
        mechanismNote: "这也是港股与新兴市场高度紧盯 10 年期美债实际利率与美元指数的原因。",
      },
    ],
    assetImplications: {
      rates: "短端利率迅速上移，10 年期与 2 年期收益率曲线往往出现倒挂。",
      equities: "盈利兑现靠后的高估值板块首当其冲，现金流充沛的巨头相对抗跌。",
      fx: "美元利差优势扩大，美元指数走强，美元兑人民币（USD/CNY）上行，人民币承压。",
      commodities: "10 年期实际利率走高通常压制无息黄金，工业金属则受全球信贷收缩拖累。",
    },
    counterExampleBoundary:
      "2023—2024 年，美联储将利率维持在 5% 以上并持续缩表，但美国财政赤字占 GDP 超过 6%，叠加 AI 资本开支强劲，私营部门持续获得收入与现金流。财政扩张对冲了部分货币紧缩，美股与黄金并未按传统周期单边下跌。",
    verifyWithMetricIds: ["fed_walcl", "us_curve_10y2y", "us_hy_oas", "dxy"],
  },
  {
    id: "cn_trade_surplus_fx",
    title: "冲击 5：中国出口大额顺差与企业集中结汇",
    regionFocus: "US_CN_LINK",
    regionLabel: "跨境贸易与汇率账本",
    triggerSummary:
      "中国出口维持高顺差，积累了大量海外美元头寸。当美联储转入降息预期、中美利差收窄时，出口企业将留存美元集中结汇换回人民币。",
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
        to: "商业银行外汇头寸与人民币活期存款",
        instrument: "银行代客结汇",
        note: "当企业担心美元贬值而集中结汇时，外汇市场的人民币买盘会显著增加。",
      },
      {
        step: 3,
        from: "商业银行境内人民币流动性",
        to: "实体企业运营与境内资产配置",
        instrument: "结汇资金回流",
        note: "改善境内企业现金流与汇率预期，减轻央行稳汇率的外部约束。",
      },
    ],
    doubleEntryRows: [
      {
        sectorId: "external_bop",
        sectorName: "跨境国际收支（中国）",
        region: "CROSS_BORDER",
        assetChange: "货物贸易净外汇收入增加",
        assetDirection: "up",
        liabilityChange: "未结汇美元头寸转为境内人民币存款",
        liabilityDirection: "flat",
        netLiquidityEffect: "外汇供给大于需求，推动 USD/CNY 回落、人民币升值",
        mechanismNote: "汇率短期看利差，中期看经常账户顺差与企业结汇节奏。",
      },
      {
        sectorId: "corporates",
        sectorName: "中国出口企业",
        region: "CN",
        assetChange: "美元存款减少，人民币存款增加",
        assetDirection: "flat",
        liabilityChange: "负债不变，但汇兑损益影响当期利润",
        liabilityDirection: "flat",
        netLiquidityEffect: "境内可用人民币现金改善，有助于提升 M1 活跃度",
        mechanismNote: "对未做外汇套保的出口商而言，人民币急升会压缩毛利率。",
      },
      {
        sectorId: "central_bank",
        sectorName: "中国人民银行",
        region: "CN",
        assetChange: "放宽波动则外储平稳；若入市干预，外汇占款随之回升",
        assetDirection: "up",
        liabilityChange: "汇率约束缓解，国内降息与宽松空间打开",
        liabilityDirection: "flat",
        netLiquidityEffect: "货币政策的外部掣肘显著减轻",
        mechanismNote: "内外部平衡改善，往往是观察人民币资产风险偏好回暖的重要窗口。",
      },
    ],
    assetImplications: {
      rates: "汇率压力缓释后，国内央行降准、降息的操作空间打开。",
      equities: "外资回流与人民币升值预期往往提振港股与 A 股核心资产，但纯美元收入型标的面临汇兑逆风。",
      fx: "美元兑人民币（USD/CNY）回落、人民币升值，中国家庭未对冲的美元资产在折回人民币后收益会被明显稀释。",
      commodities: "以人民币计价的进口大宗商品成本相对下降。",
    },
    counterExampleBoundary:
      "即使贸易顺差创下新高，只要中美短端利差依然倒挂、境内资产回报预期偏低，出口企业仍可能“只收汇、不结汇”，将美元留存海外获取高息。在此情形下，巨额顺差并不会立刻推动人民币升值。",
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
    title: "美国案例：财政部净发债 1,000 亿美元回补 TGA（两种资金来源对照）",
    shortTitle: "美国 · 发债与 TGA",
    unitLabel: "十亿美元 ($B)",
    currencyPrefix: "$",
    scaleDescription: "课堂算例，假设发行额相同，用两种资金来源对照。每笔金额单位为十亿美元。",
    teachingPoint:
      "同样是财政部净发债 1,000 亿美元回补 TGA，资金来源不同，后果截然不同。若由货币基金动用美联储 ON RRP 认购，银行准备金纹丝不动；若由私营储户动用银行存款购买，商业银行准备金将直接减少 1,000 亿美元。看懂复式记账，便不会被“发债必然收紧流动性”的口号误导。",
    variants: [
      {
        id: "us_tga_via_on_rrp",
        label: "路径 A：货币基金动用 ON RRP 认购（准备金不变）",
        summary:
          "财政部发行 1,000 亿美元短期国库券（T-Bills），货币市场基金退出美联储隔夜逆回购（ON RRP）认购。美联储总资产不变，负债端只是 ON RRP 与 TGA 之间的内部腾挪。",
        keyLiquidityVerdict: "商业银行准备金与银行存款均不变（变动 $0B），对银行体系流动性呈中性。",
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
        label: "路径 B：居民与机构动用银行存款认购（准备金减少 1,000 亿美元）",
        summary:
          "当 ON RRP 接近枯竭，或财政部增发中长期附息国债时，居民与非银机构动用商业银行存款认购 1,000 亿美元美债，商业银行须向美联储 TGA 账户划转等额准备金。",
        keyLiquidityVerdict: "商业银行准备金减少 $100B，存款同步减少 $100B，美元流动性实质收紧。",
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
            liquidityTakeaway: "按准备金 = WALCL − TGA − ON RRP，当 ON RRP 耗尽后，TGA 每增加 1 美元，银行准备金便直接减少 1 美元。",
          },
        ],
      },
    ],
  },
  {
    id: "cn_fiscal_1t_rrr_credit",
    region: "CN",
    title: "中国案例：财政增发 1 万亿元国债、央行降准与银行信用派生",
    shortTitle: "中国 · 发债与降准",
    unitLabel: "亿元 (¥)",
    currencyPrefix: "¥",
    scaleDescription: "课堂算例，发债、降准和放贷金额均为设定值。每笔金额单位为亿元人民币。",
    teachingPoint:
      "发国债本身会先回笼银行超额准备金，而降准只是把“冻结的法定准备金”转化为“可用的超额准备金”，基础货币总量并未增加。唯有财政将资金拨付实体、商业银行再向实体放贷时，广义货币 M2 才会真正扩张。",
    variants: [
      {
        id: "cn_stage1_issuance_rrr",
        label: "阶段 1：发行 1 万亿元国债并降准释放 5,000 亿元（M2 未变）",
        summary:
          "商业银行动用超额准备金认购 1 万亿元新发国债，资金划入央行国库存款；同期央行下调法定存款准备金率，将 5,000 亿元法定准备金转为超额准备金，对冲资金缺口。",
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
        label: "阶段 2：财政拨付 1 万亿元且银行放贷 1.5 万亿元（M2 净增 2.5 万亿元）",
        summary:
          "财政将 1 万亿元国库资金全额拨付实体项目，形成企业存款并回流银行准备金；随后商业银行依托充裕准备金，向实体新增 1.5 万亿元贷款，同步派生等额存款。",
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

