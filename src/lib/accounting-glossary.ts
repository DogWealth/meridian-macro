export type CrossLinkGroup =
  | "net_income_bridge"
  | "cash_bridge"
  | "capex_bridge"
  | "working_capital_bridge"
  | "equity_balance";

export interface AccountingLineMeta {
  labelZh: string;
  whatItIs: string;
  howToRead: string;
  beginnerTip?: string;
  crossLink?: {
    group: CrossLinkGroup;
    badge: string;
    targetStatement: "income" | "balance_sheet" | "cash_flow";
    targetHint: string;
  };
}

export const CROSS_LINK_LEGEND: Record<
  CrossLinkGroup,
  { label: string; shortDesc: string; colorClass: string }
> = {
  net_income_bridge: {
    label: "① 净利润桥（利润表 → 现金流）",
    shortDesc: "利润表最底部的净利润，直接作为经营现金流量表的第一行起点",
    colorClass: "bg-brand-wash text-brand border-brand/40",
  },
  cash_bridge: {
    label: "② 期末现金桥（现金流 → 资产负债表）",
    shortDesc: "现金流量表算出的期末现金余额，必须对应落回资产负债表第一行现金科目",
    colorClass: "bg-gemini-wash text-gemini border-gemini/40",
  },
  capex_bridge: {
    label: "③ 资本开支与折旧桥（现金流 ↔ 资产负债表 ↔ 利润表）",
    shortDesc: "买设备花出去的现金（CapEx）先记为固定资产，再按年限折旧慢慢进利润表",
    colorClass: "bg-caution-wash text-caution border-caution/40",
  },
  working_capital_bridge: {
    label: "④ 营运资金桥（资产负债表 ↔ 现金流）",
    shortDesc: "应收账款或存货大增，意味着账面卖了货但还没收回现金，会暂时占用经营现金流",
    colorClass: "bg-gpt-wash text-gpt border-gpt/40",
  },
  equity_balance: {
    label: "⑤ 会计恒等式配平（资产 = 负债 + 权益）",
    shortDesc: "资产负债表任何一天都必须严格配平：总资产 = 总负债 + 股东权益总计",
    colorClass: "bg-brand-wash text-brand border-brand/40",
  },
};

/**
 * Keyed by normalized SEC XBRL tag suffix (without `us-gaap_` or company prefix),
 * matched case-insensitively first, then fallback by English label patterns.
 */
const TAG_GLOSSARY: Record<string, AccountingLineMeta> = {
  // === INCOME STATEMENT ===
  revenues: {
    labelZh: "营业收入",
    whatItIs: "公司在报告期内通过卖产品或提供服务确认的全部销售总额（俗称“顶线 Top Line”）。",
    howToRead: "先看同比增速（今年比去年涨了多少），再看增速是否来自真实销量/提价而非一次性并表。",
    beginnerTip: "注意会计上“确认收入”不等于“现金已经收齐”，如果客户赊账，钱会先挂在资产负债表的应收账款里。",
  },
  revenuefromcontractwithcustomerexcludingassessedtax: {
    labelZh: "营业收入（客户合同收入）",
    whatItIs: "扣除流转税后，公司向客户交付商品或服务所确认的主营业务总收入。",
    howToRead: "与去年同期对比增长率，并与成本和应收账款增速交叉核验。",
    beginnerTip: "看清表头单位（如 $ in Millions），例如 215,938 代表 2,159.38 亿美元，不是 21 万美元。",
  },
  salesrevenuenet: {
    labelZh: "营业收入净额",
    whatItIs: "扣除退货与折扣后的净销售收入。",
    howToRead: "利润表的第一行，所有毛利率、营业利润率、净利率都以这一行为分母。",
  },
  costofrevenue: {
    labelZh: "营业成本",
    whatItIs: "直接用来生产产品或交付云服务所花的硬成本（如晶圆代工、封装、服务器折旧、供应链成本）。",
    howToRead: "营收 − 营业成本 = 毛利。营业成本增速如果比营收快，毛利率就会下滑。",
    beginnerTip: "营业成本不含研发费用和管理工资，那些归在下面的“营业费用”里。",
  },
  costofgoodsandservicessold: {
    labelZh: "营业成本（销售成本）",
    whatItIs: "直接归属于已售商品或已交付服务的成本支出。",
    howToRead: "用（营收 − 营业成本）÷ 营收 = 毛利率，是观察定价权和竞争格局的第一道窗口。",
  },
  grossprofit: {
    labelZh: "毛利",
    whatItIs: "卖货收入减掉直接生产成本后剩下的钱，用来支付研发、营销、房租和交税。",
    howToRead: "公式：毛利 = 营业收入 − 营业成本。毛利率越高，通常说明技术壁垒、品牌溢价或软件规模效应越强。",
    beginnerTip: "不同行业毛利率天生差异极大（芯片/软件常在 65%–75%，零售商如 Costco 仅 12% 左右），不能跨行业硬比。",
  },
  operatingexpensesabstract: {
    labelZh: "营业费用（期间费用）",
    whatItIs: "为了研发新产品、做市场推广和维持公司日常运转发生的费用总括。",
    howToRead: "通常拆为研发费用（R&D）与销售管理费用（SG&A）。",
  },
  researchanddevelopmentexpense: {
    labelZh: "研发费用（R&D）",
    whatItIs: "投入到新技术、新芯片、新软件开发的工程师薪酬、流片与实验支出。",
    howToRead: "看研发费用占营收比例（研发费用率）：科技公司需要持续研发维持护城河，但收入暴涨时费用率往往会因规模杠杆下降。",
    beginnerTip: "美国会计准则要求绝大多数研发费用当期直接进利润表扣掉，不能像买厂房那样慢慢折旧。",
  },
  sellinggeneralandadministrativeexpense: {
    labelZh: "销售、一般及行政费用（SG&A）",
    whatItIs: "销售团队佣金、市场广告、高管及职能部门薪酬、法务与办公费用。",
    howToRead: "优秀公司营收扩张时，SG&A 占营收比重往往稳中有降，体现经营杠杆。",
  },
  sellingandmarketingexpense: {
    labelZh: "销售与市场费用",
    whatItIs: "获取客户、品牌投放与销售渠道相关的支出。",
    howToRead: "对比营收增速：如果花越来越多营销费才换来一点收入增长，说明获客变难了。",
  },
  generalandadministrativeexpense: {
    labelZh: "一般及行政管理费用",
    whatItIs: "财务、法务、人事、高管与总部运转相关的管理支出。",
    howToRead: "关注其占营收比重是否稳定可控。",
  },
  operatingexpenses: {
    labelZh: "营业费用合计",
    whatItIs: "研发、销售与管理等各项期间费用的总和。",
    howToRead: "毛利 − 营业费用合计 = 营业利润。",
  },
  operatingincomeloss: {
    labelZh: "营业利润（EBIT 口径）",
    whatItIs: "靠主营业务本身赚到的核心利润，还没算利息收支、炒股/投资收益和所得税。",
    howToRead: "公式：营业利润 = 毛利 − 营业费用。专业投资者往往比净利润更看重营业利润，因为它剥离了投资浮盈和税率波动。",
    beginnerTip: "如果一家公司净利润大涨但营业利润没涨，很可能是靠投资收益或退税撑出来的。",
  },
  investmentincomeinterest: {
    labelZh: "利息收入",
    whatItIs: "公司账上巨额现金和债券理财产生的利息收益。",
    howToRead: "现金储备充沛的巨头在高利率时期往往能赚到数十亿美元的利息收入。",
  },
  interestexpensenonoperating: {
    labelZh: "利息支出",
    whatItIs: "公司借债（公司债、银行贷款）需要支付的利息成本。",
    howToRead: "括号里的数字代表支出/扣减。对比营业利润看偿息压力（利息覆盖倍数）。",
  },
  othernonoperatingincomeexpense: {
    labelZh: "其他营业外收益（支出）净额",
    whatItIs: "主业之外的收益或损失，例如对外股权投资的公允价值变动、汇兑损益等。",
    howToRead: "这一行波动往往很大，属于非经常性或投资类损益，阅读时要把它和主业营业利润区分开。",
    beginnerTip: "注意：未卖出股权的账面浮盈会记进这一行推高净利润，但并没有真金白银流进银行！",
  },
  nonoperatingincomeexpense: {
    labelZh: "营业外收支净额合计",
    whatItIs: "利息收入、利息支出与其他非经营性损益相加后的净额。",
    howToRead: "营业利润 + 营业外收支净额 = 税前利润。",
  },
  incomelossfromcontinuingoperationsbeforeincometaxesextraordinaryitemsnoncontrollinginterest: {
    labelZh: "税前利润",
    whatItIs: "缴纳企业所得税之前的总利润。",
    howToRead: "公式：营业利润 + 营业外收支净额。用所得税 ÷ 税前利润即可算出实际有效税率。",
  },
  incometaxexpensebenefit: {
    labelZh: "所得税费用",
    whatItIs: "公司按各国家和地区税法计提的企业所得税。",
    howToRead: "税前利润 − 所得税费用 = 净利润。注意有效税率异常偏低或偏高时，要去所得税附注看原因。",
  },
  netincomeloss: {
    labelZh: "净利润（底线 Bottom Line）",
    whatItIs: "扣除全部成本、费用、利息和税金后，最终归属于股东的账面盈利。",
    howToRead: "利润表的终点，同时也是现金流量表“经营活动现金流”的起点！一定要去现金流量表核对它有多少变成了真金白银。",
    beginnerTip: "账面净利润 ≠ 银行里多出来的现金，一定要对照现金流量表的 OCF 与 FCF。",
    crossLink: {
      group: "net_income_bridge",
      badge: "① 净利润桥",
      targetStatement: "cash_flow",
      targetHint: "去现金流量表看这一行如何作为起点调整为经营现金流",
    },
  },
  earningspersharebasic: {
    labelZh: "基本每股收益（Basic EPS）",
    whatItIs: "净利润除以普通股加权平均股数，代表每一股分摊到多少账面利润。",
    howToRead: "单位通常是美元/股（in USD per share），不是百万美元。",
  },
  earningspersharediluted: {
    labelZh: "摊薄每股收益（Diluted EPS）",
    whatItIs: "假设员工期权、限制性股票（RSU）全部行权转股后，每股分摊到的净利润。",
    howToRead: "市场谈论财报 EPS 与市盈率（PE）时，默认看的都是“摊薄 EPS”，因为它更保守、计入了潜在股权稀释。",
  },
  weightedaveragenumberofsharesoutstandingbasic: {
    labelZh: "基本加权平均股数",
    whatItIs: "报告期内流通在外的加权平均普通股数量。",
    howToRead: "观察股数逐年减少还是增加：持续减少通常说明公司在真金白银回购注销股票。",
  },
  weightedaveragenumberofdilutedsharesoutstanding: {
    labelZh: "摊薄加权平均股数",
    whatItIs: "计入员工股权激励等潜在增发股份后的总股数。",
    howToRead: "如果公司大举发 SBC 股权激励又没回购对冲，这里股数就会不断膨胀稀释老股东。",
  },

  // === BALANCE SHEET ===
  assetscurrentabstract: {
    labelZh: "流动资产（1 年内可变现或耗用）",
    whatItIs: "资产负债表上半部分，按变现难易度从上往下排：现金最先，其次有价证券、应收账款、存货。",
    howToRead: "流动资产总计 ÷ 流动负债总计 = 流动比率，用来衡量短期还债安全垫。",
  },
  cashandcashequivalentsatcarryingvalue: {
    labelZh: "现金及现金等价物",
    whatItIs: "截至报表日公司银行活期存款及 3 个月内到期的超高流动性货币工具。",
    howToRead: "这一行的数字直接承接现金流量表最底部的“期末现金及现金等价物”（若含受限现金则见现金流附注调节）。",
    beginnerTip: "大型科技公司常把闲钱买成短期国债/债券放在下一行「有价证券」，看公司有多少“广义现金”要把这两行加起来看！",
    crossLink: {
      group: "cash_bridge",
      badge: "② 期末现金桥",
      targetStatement: "cash_flow",
      targetHint: "去现金流量表核对这一行如何由“期初现金 + 本期净变动”算出来",
    },
  },
  marketablesecuritiescurrent: {
    labelZh: "有价证券（短期投资/债券理财）",
    whatItIs: "随时可以卖掉变现的国债、商业票据、债券等高流动性金融资产。",
    howToRead: "和“现金及现金等价物”相加，才是公司真正随时可动用的现金储备。",
  },
  marketablesecuritiesandequitysecuritiesfvni: {
    labelZh: "有价证券（短期债与可交易证券）",
    whatItIs: "公司用闲置现金购买的国债、企业债与公开市场证券，流动性极高。",
    howToRead: "把这一行加上上面的“现金及现金等价物”，才能看清公司真正的总现金家底。",
  },
  accountsreceivablenetcurrent: {
    labelZh: "应收账款净额",
    whatItIs: "货已经发给客户、收入也已记进利润表，但客户还没打款到账的赊账金额。",
    howToRead: "对比营收增速：如果应收账款增速长期远超营收，可能意味着客户回款变慢或在靠放宽账期冲业绩。",
    crossLink: {
      group: "working_capital_bridge",
      badge: "④ 营运资金桥",
      targetStatement: "cash_flow",
      targetHint: "应收账款增加会在现金流量表的营运资金变动里显示为现金流出（括号负数）",
    },
  },
  inventorynet: {
    labelZh: "存货",
    whatItIs: "仓库里的原材料、在制品和尚未卖出的成品芯片/商品。",
    howToRead: "在硬件/半导体/制造企业里极其关键：业务爆发期需要主动备货，但若需求拐点来临而存货暴涨，就可能面临降价减值风险。",
    crossLink: {
      group: "working_capital_bridge",
      badge: "④ 营运资金桥",
      targetStatement: "cash_flow",
      targetHint: "存货增加意味着先垫钱买料生产，在现金流量表里表现为现金流出",
    },
  },
  prepaidexpenseandotherassetscurrent: {
    labelZh: "预付费用及其他流动资产",
    whatItIs: "提前付给供应商的定金、预付税费等短期杂项资产。",
    howToRead: "通常占比较小，若突然暴增可去资产负债表附注查明细。",
  },
  assetscurrent: {
    labelZh: "流动资产合计",
    whatItIs: "所有 1 年内可变现资产的总和。",
    howToRead: "与下面的“流动负债合计”对比，只要显著大于流动负债，公司短期流动性通常无忧。",
  },
  propertyplantandequipmentnet: {
    labelZh: "物业、厂房及设备净额（固定资产）",
    whatItIs: "公司拥有的办公楼、数据中心、服务器、机器设备扣除累计折旧后的账面净值。",
    howToRead: "重资产公司（制造、云巨头）这一行占比极大；轻资产芯片设计公司（如 Fabless 模式的英伟达）这一行占比相对很小。",
    crossLink: {
      group: "capex_bridge",
      badge: "③ 资本开支桥",
      targetStatement: "cash_flow",
      targetHint: "现金流量表的 CapEx 会增加这一行，利润表的折旧会逐年扣减这一行",
    },
  },
  operatingleaserightofuseasset: {
    labelZh: "经营租赁使用权资产",
    whatItIs: "租用办公楼、数据中心机房等长期租赁合同按准则确认的资产。",
    howToRead: "通常在负债端会有对应一笔“租赁负债”成对出现。",
  },
  goodwill: {
    labelZh: "商誉",
    whatItIs: "收购其他公司时，支付价格超过对方可辨认净资产公允价值的溢价部分。",
    howToRead: "商誉不是能直接变现的钱。如果收购的公司日后表现不及预期，商誉会发生“减值”直接砸向利润表。",
  },
  intangibleassetsnetexcludinggoodwill: {
    labelZh: "无形资产净额（不含商誉）",
    whatItIs: "外购的专利、核心技术授权、客户关系、商标等，需按年限摊销。",
    howToRead: "并购频繁的公司这一行和商誉往往很大。",
  },
  deferredincometaxassetsnet: {
    labelZh: "递延所得税资产",
    whatItIs: "因为税法与会计记账时间差，未来可以用来抵扣企业所得税的资产。",
    howToRead: "属于会计时间差项，了解即可，不必过度纠结。",
  },
  equitysecuritiesfvninoncurrent: {
    labelZh: "非上市股权投资（长期股权证券）",
    whatItIs: "公司对外投资的未上市科技初创公司等股权资产。",
    howToRead: "估值变动会影响利润表的“其他收益”，也是观察大厂产业生态布局的窗口。",
  },
  otherassetsnoncurrent: {
    labelZh: "其他非流动资产",
    whatItIs: "未单独列示的长期预付款、长期押金等资产。",
    howToRead: "金额较大时可查阅资产负债表附注明细。",
  },
  assets: {
    labelZh: "资产总计",
    whatItIs: "截至报表日，公司名下控制的全部流动与非流动资产总和。",
    howToRead: "会计第一铁律：资产总计 = 负债总计 + 股东权益总计（必须严丝合缝配平）。",
    crossLink: {
      group: "equity_balance",
      badge: "⑤ 资产配平",
      targetStatement: "balance_sheet",
      targetHint: "核对：资产总计 = 负债总计 + 股东权益总计",
    },
  },
  liabilitiescurrentabstract: {
    labelZh: "流动负债（1 年内需偿还的债务与应付款）",
    whatItIs: "公司未来 12 个月内需要支付给供应商、员工、税务局或债主的钱。",
    howToRead: "区分“无息经营负债（应付账款/预收款，说明议价权强）”与“有息短期借款（到期必须还本付息）”。",
  },
  accountspayablecurrent: {
    labelZh: "应付账款",
    whatItIs: "已经收到供应商的货或服务、还没到账期付款的钱。",
    howToRead: "龙头企业往往能占用供应商账期，属于“免息营运资金”。",
  },
  accruedliabilitiescurrent: {
    labelZh: "应计费用及其他流动负债",
    whatItIs: "已计提但尚未发放的员工奖金、返利、质保准备金、应付税款等。",
    howToRead: "随业务规模自然增长，明细见 Balance Sheet Components 附注。",
  },
  debtcurrent: {
    labelZh: "短期债务（1 年内到期借款）",
    whatItIs: "将在未来 12 个月内到期偿还的债券或银行借款。",
    howToRead: "拿它和账上现金及有价证券对比，判断短期偿债是否存在任何压力。",
  },
  longtermdebtcurrent: {
    labelZh: "一年内到期的长期债务",
    whatItIs: "原本的长期债券只剩不到 1 年就要还本的部分。",
    howToRead: "和现金储备比较即可评估偿付安全度。",
  },
  liabilitiescurrent: {
    labelZh: "流动负债合计",
    whatItIs: "所有 1 年内到期债务和应付款的总和。",
    howToRead: "流动资产合计 − 流动负债合计 = 净营运资本。",
  },
  longtermdebtnoncurrent: {
    labelZh: "长期债务",
    whatItIs: "到期日在 1 年以上的公司债、银行长期贷款等有息负债。",
    howToRead: "对比账上现金（判断是“净现金”还是“净负债”）以及每年经营现金流，看杠杆是否稳健。",
  },
  operatingleaseliabilitynoncurrent: {
    labelZh: "长期经营租赁负债",
    whatItIs: "1 年以上需要支付的长期机房/办公楼租金现值。",
    howToRead: "与资产端的“经营租赁使用权资产”对应。",
  },
  otherliabilitiesnoncurrent: {
    labelZh: "其他长期负债",
    whatItIs: "长期应付税款、递延收入及其他 1 年以上负债。",
    howToRead: "可在附注中查看构成。",
  },
  liabilities: {
    labelZh: "负债总计",
    whatItIs: "公司欠外部债权人、供应商、税务机关的全部负债总和。",
    howToRead: "资产负债率 = 负债总计 ÷ 资产总计。同时满足：负债总计 + 股东权益总计 = 资产总计。",
    crossLink: {
      group: "equity_balance",
      badge: "⑤ 负债配平",
      targetStatement: "balance_sheet",
      targetHint: "负债总计 + 股东权益总计 = 资产总计",
    },
  },
  retainedearningsaccumulateddeficit: {
    labelZh: "留存收益（累计未分配利润）",
    whatItIs: "公司成立以来历年赚到的净利润，扣掉分红和回购注销后留在公司里的累计盈利。",
    howToRead: "盈利强且稳健扩张的公司，留存收益会像滚雪球一样越滚越大。",
  },
  additionalpaidincapital: {
    labelZh: "资本公积（额外实收资本）",
    whatItIs: "发行股票超过面值的溢价及员工股权激励（SBC）计入权益的部分。",
    howToRead: "了解公司历年融资与股权激励累积情况。",
  },
  stockholdersequity: {
    labelZh: "股东权益总计（净资产）",
    whatItIs: "全部资产还清全部欠债后，真正归全体股东所有的账面净家底。",
    howToRead: "公式：股东权益 = 资产总计 − 负债总计。净资产收益率 ROE = 净利润 ÷ 平均股东权益。",
    crossLink: {
      group: "equity_balance",
      badge: "⑤ 权益配平",
      targetStatement: "balance_sheet",
      targetHint: "负债总计 + 股东权益总计 = 资产总计",
    },
  },
  liabilitiesandstockholdersequity: {
    labelZh: "负债及股东权益总计",
    whatItIs: "负债总计与股东权益总计之和，永远等于上方的“资产总计”。",
    howToRead: "这就是资产负债表被称为“平衡表（Balance Sheet）”的原因：钱从哪来（负债+权益）永远等于钱变成什么（资产）。",
    crossLink: {
      group: "equity_balance",
      badge: "⑤ 平衡验证",
      targetStatement: "balance_sheet",
      targetHint: "这一行必须严格等于上方的「资产总计」",
    },
  },

  // === CASH FLOW STATEMENT ===
  netcashprovidedbyusedinoperatingactivitiesabstract: {
    labelZh: "一、经营活动现金流（主业真实造血）",
    whatItIs: "从账面净利润出发，加回非现金费用、扣除营运资金占用，还原主业到底收进多少真金白银。",
    howToRead: "现金流量表最核心的一块：好公司必须靠主业源源不断流入正现金。",
  },
  sharebasedcompensation: {
    labelZh: "股权激励费用（SBC）",
    whatItIs: "发给员工的股票/期权奖励。利润表里扣了成本，但当期没有掏现金，所以现金流表里先加回来。",
    howToRead: "新手最常踩坑的科目！虽然不花现金，但它会稀释老股东股份，而且公司往往要花真金白银回购股票来对冲。",
    beginnerTip: "看科技股时，一定要看 SBC 占营收和自由现金流的比例，不要盲目把加回 SBC 的现金流当免费午餐。",
  },
  depreciationdepletionandamortization: {
    labelZh: "折旧与摊销（D&A）",
    whatItIs: "以前买机器/建机房的钱分摊到今年的账面折旧，利润表扣了但今年没新花现金，因此在经营现金流里加回。",
    howToRead: "对比下面的资本开支（CapEx）：若 CapEx 远大于折旧，说明公司在激进扩产，未来几年折旧还会继续上升。",
    crossLink: {
      group: "capex_bridge",
      badge: "③ 折旧与资本开支桥",
      targetStatement: "balance_sheet",
      targetHint: "折旧会逐年扣减资产负债表上的固定资产净额",
    },
  },
  gainlossoninvestments: {
    labelZh: "投资收益（损失）非现金调整",
    whatItIs: "利润表里计入的股权投资账面浮盈（还没卖变现），在算经营现金流时必须用负数扣除掉。",
    howToRead: "如果这里出现大额括号负数，说明利润表里有大笔“纸面投资浮盈”并没有带来真实现金流。",
  },
  deferredincometaxexpensebenefit: {
    labelZh: "递延所得税调整",
    whatItIs: "账面计提的所得税与实际交给税务局现金之间的时间差调整。",
    howToRead: "属于正常非现金调节项。",
  },
  increasedecreaseinaccountsreceivable: {
    labelZh: "应收账款变动",
    whatItIs: "客户赊账变多（显示为括号负数，说明钱还没收回来）或加快回款（正数）。",
    howToRead: "高速增长期应收账款增加很正常，但如果长期失控占用大量现金，就得警惕回款质量。",
    crossLink: {
      group: "working_capital_bridge",
      badge: "④ 营运资金桥",
      targetStatement: "balance_sheet",
      targetHint: "对应资产负债表上的「应收账款净额」同比增加",
    },
  },
  increasedecreaseininventories: {
    labelZh: "存货变动",
    whatItIs: "仓库备货增加（括号负数，意味着掏现金买了原料/备了库存）或去库存变现（正数）。",
    howToRead: "结合营收增速看：营收爆发期的备货是良性的，营收放缓期的存货飙升是危险信号。",
    crossLink: {
      group: "working_capital_bridge",
      badge: "④ 营运资金桥",
      targetStatement: "balance_sheet",
      targetHint: "对应资产负债表上的「存货」同比增加",
    },
  },
  increasedecreaseinaccountspayable: {
    labelZh: "应付账款变动",
    whatItIs: "欠供应商货款增加（正数，相当于暂时多留了一笔免息现金在手里）。",
    howToRead: "正数说明公司在供应链上议价权不错。",
  },
  netcashprovidedbyusedinoperatingactivities: {
    labelZh: "经营活动产生的现金流量净额（OCF）",
    whatItIs: "主营业务在报告期内真正流进公司银行账户的现金净额。",
    howToRead: "黄金标尺之一：长期来看，健康公司的 OCF 应该接近或超过净利润。用它减去资本开支（CapEx）就是自由现金流（FCF）！",
    beginnerTip: "如果净利润连年上涨但 OCF 长期为负，几乎可以立刻拉响“纸面富贵”警报。",
  },
  netcashprovidedbyusedininvestingactivitiesabstract: {
    labelZh: "二、投资活动现金流（扩产、理财与并购）",
    whatItIs: "买机器建厂（CapEx）、买理财债券、收购公司所花或收回的现金。",
    howToRead: "成长期和现金牛公司这一项通常为负（在买设备扩张或买国债理财），关键要拆开看钱是买了设备还是买了理财。",
  },
  paymentstoacquireproductiveassets: {
    labelZh: "购置物业、设备及无形资产支出（资本开支 CapEx）",
    whatItIs: "为了维持和扩张产能（如买服务器、建厂房、买测试设备）当期掏出的真金白银。",
    howToRead: "核心公式：自由现金流（FCF）= 经营现金流（OCF）− 资本开支（CapEx）。注意现金流表里支出带括号，算 FCF 时取绝对值相减。",
    crossLink: {
      group: "capex_bridge",
      badge: "③ 资本开支桥",
      targetStatement: "balance_sheet",
      targetHint: "这笔现金支出会沉淀到资产负债表的「物业、厂房及设备」里",
    },
  },
  paymentstoacquirepropertyplantandequipment: {
    labelZh: "购置物业及设备支出（资本开支 CapEx）",
    whatItIs: "建数据中心、买 GPU 服务器、建工厂等硬资本开支当期付出的现金。",
    howToRead: "核心公式：自由现金流（FCF）= 经营现金流（OCF）− 资本开支（CapEx）。今天的 CapEx 会变成明后年的折旧成本。",
    crossLink: {
      group: "capex_bridge",
      badge: "③ 资本开支桥",
      targetStatement: "balance_sheet",
      targetHint: "这笔现金支出会变成资产负债表上的固定资产，再按年折旧进入利润表",
    },
  },
  paymentstoacquirebusinessesnetofcashacquired: {
    labelZh: "收购企业支付的现金净额",
    whatItIs: "并购其他公司所掏出的真金白银（扣除被收购公司账上自带的现金）。",
    howToRead: "大额并购会同步推高资产负债表里的“商誉”和“无形资产”。",
  },
  paymentstoacquirebusinesstwonetofcashacquired: {
    labelZh: "重大专项收购现金支出",
    whatItIs: "针对特定大型并购交易支付的现金净额（详见财报对应附注）。",
    howToRead: "这类大额一次性收购需到对应附注看交易结构、技术目的和商誉确认金额。",
  },
  netcashprovidedbyusedininvestingactivities: {
    labelZh: "投资活动产生的现金流量净额",
    whatItIs: "资本开支、有价证券买卖与并购支出合并后的投资现金净额。",
    howToRead: "不要只看合计负数就恐慌，要分清是“把多余现金买了国债理财”还是“重金建厂/大举并购”。",
  },
  netcashprovidedbyusedinfinancingactivitiesabstract: {
    labelZh: "三、筹资活动现金流（借债、还债、回购与分红）",
    whatItIs: "公司和债主、股东之间的资金往来：发债/借钱是流入，还债、分红、回购股票是流出。",
    howToRead: "成熟现金牛公司这一项往往是大额负数——说明它不需要借钱，反而在大举回购股票和分红回报股东！",
  },
  paymentsforrepurchaseofcommonstock: {
    labelZh: "回购普通股支付的现金",
    whatItIs: "公司用真金白银在二级市场买回自家股票注销，从而减少总股数、提升每股含金量。",
    howToRead: "美股科技巨头最主要的股东回报方式之一；同时也要对比 SBC 金额，看回购是在“真缩股”还是仅仅“填员工股权激励的坑”。",
  },
  paymentsofdividends: {
    labelZh: "支付现金股利（分红）",
    whatItIs: "直接打进股东账户的现金分红。",
    howToRead: "稳健分红加上合理回购，共同构成股东现金回报。",
  },
  repaymentsofdebt: {
    labelZh: "偿还债务支付的现金",
    whatItIs: "到期偿还银行贷款或公司债本金所支付的现金。",
    howToRead: "结合债务附注看公司是在降杠杆还是借新还旧。",
  },
  netcashprovidedbyusedinfinancingactivities: {
    labelZh: "筹资活动产生的现金流量净额",
    whatItIs: "借款、还债、股权融资、回购和分红后的净筹资现金流。",
    howToRead: "经营现金流 + 投资现金流 + 筹资现金流（+ 汇率影响）= 本期现金净变动。",
  },
  cashcashequivalentsrestrictedcashandrestrictedcashequivalentsperiodincreasedecreaseincludingexchangerateeffect: {
    labelZh: "现金及现金等价物净变动额",
    whatItIs: "经营、投资、筹资三大现金流加总后，本期银行账上现金到底多了还是少了多少。",
    howToRead: "期初现金 + 本期净变动 = 期末现金。",
  },
  cashcashequivalentsrestrictedcashandrestrictedcashequivalents: {
    labelZh: "期初 / 期末现金及现金等价物余额",
    whatItIs: "报告期开始或结束时账上的现金余额（若含受限现金会在附注注明）。",
    howToRead: "期末这一行的数字必须能够和资产负债表第一行「现金及现金等价物」严丝合缝对上（含受限现金时需加总核对）。",
    crossLink: {
      group: "cash_bridge",
      badge: "② 期末现金桥",
      targetStatement: "balance_sheet",
      targetHint: "去资产负债表第一行核对同一日期的「现金及现金等价物」",
    },
  },
  incometaxespaidnet: {
    labelZh: "实际支付所得税现金（补充披露）",
    whatItIs: "报告期内真正打给税务局的现金税款，用来对照利润表里的“所得税费用”。",
    howToRead: "如果利润表写着赚大钱、税费很高，但实际交税现金微乎其微，值得进一步核查税务附注。",
  },

  // === BANKING (JPM) ===
  interestanddividendincomeoperating: {
    labelZh: "利息及股息收入（银行核心收入）",
    whatItIs: "银行放贷、买债券收到的利息总收入。",
    howToRead: "银行股不看传统“营业成本和毛利率”，而看利息收入减利息支出后的「净利息收入（NII）」。",
  },
  interestexpense: {
    labelZh: "利息支出（存款与同业付息）",
    whatItIs: "银行支付给储户的存款利息以及发行债券/同业拆借的资金成本。",
    howToRead: "利率环境变化时，存款搬家和付息率上升会直接挤压银行净息差（NIM）。",
  },
  interestincomeexpensenet: {
    labelZh: "净利息收入（NII）",
    whatItIs: "银行赚到的“存贷利差”，即利息收入减去利息支出。",
    howToRead: "商业银行最核心的盈利引擎，需结合利率周期和净息差（NIM）分析。",
  },
  noninterestincome: {
    labelZh: "非利息收入（投行、资管、交易与手续费）",
    whatItIs: "除存贷利差外，银行靠投行承销、财富管理、信用卡手续费与做市交易赚的钱。",
    howToRead: "多元化非息收入能帮银行对冲降息周期的利差收窄。",
  },
  revenuesnetofinterestexpense: {
    labelZh: "净营收（净利息收入 + 非利息收入）",
    whatItIs: "银行扣除存款与借款利息支出后的真实营收总额。",
    howToRead: "看银行体量和增速时，以这一行为核心基准。",
  },
  provisionforloanleaseandotherlosses: {
    labelZh: "信贷损失拨备（坏账准备计提）",
    whatItIs: "银行预先计提出来应对未来贷款违约的坏账缓冲金。",
    howToRead: "银行排雷第一窗口！经济衰退或信贷周期恶化时，拨备飙升会直接吞噬银行利润。",
  },
  noninterestexpense: {
    labelZh: "非利息费用（员工薪酬与运营开支）",
    whatItIs: "银行的人力薪酬、网点、IT 技术与合规支出。",
    howToRead: "非利息费用 ÷ 净营收 = 成本收入比（效率比率），越低说明经营效率越高。",
  },
};

const LABEL_PATTERNS: Array<{ pattern: RegExp; meta: AccountingLineMeta }> = [
  { pattern: /^total revenue|^revenue(s)?$|^net sales$/i, meta: TAG_GLOSSARY.revenues },
  { pattern: /^cost of (revenue|sales|goods)/i, meta: TAG_GLOSSARY.costofrevenue },
  { pattern: /^gross profit|^gross margin$/i, meta: TAG_GLOSSARY.grossprofit },
  { pattern: /^research and development/i, meta: TAG_GLOSSARY.researchanddevelopmentexpense },
  { pattern: /^sales, general|^selling, general/i, meta: TAG_GLOSSARY.sellinggeneralandadministrativeexpense },
  { pattern: /^total operating expenses/i, meta: TAG_GLOSSARY.operatingexpenses },
  { pattern: /^operating income|^income from operations/i, meta: TAG_GLOSSARY.operatingincomeloss },
  { pattern: /^income before (income )?tax/i, meta: TAG_GLOSSARY.incomelossfromcontinuingoperationsbeforeincometaxesextraordinaryitemsnoncontrollinginterest },
  { pattern: /^(provision for )?income tax/i, meta: TAG_GLOSSARY.incometaxexpensebenefit },
  { pattern: /^net income$|^net earnings$/i, meta: TAG_GLOSSARY.netincomeloss },
  { pattern: /^cash and cash equivalents$/i, meta: TAG_GLOSSARY.cashandcashequivalentsatcarryingvalue },
  { pattern: /^marketable securities|^short-term investments/i, meta: TAG_GLOSSARY.marketablesecuritiescurrent },
  { pattern: /^accounts receivable/i, meta: TAG_GLOSSARY.accountsreceivablenetcurrent },
  { pattern: /^inventor(y|ies)/i, meta: TAG_GLOSSARY.inventorynet },
  { pattern: /^total current assets/i, meta: TAG_GLOSSARY.assetscurrent },
  { pattern: /^property,? (plant )?and equipment/i, meta: TAG_GLOSSARY.propertyplantandequipmentnet },
  { pattern: /^goodwill$/i, meta: TAG_GLOSSARY.goodwill },
  { pattern: /^total assets$/i, meta: TAG_GLOSSARY.assets },
  { pattern: /^accounts payable/i, meta: TAG_GLOSSARY.accountspayablecurrent },
  { pattern: /^total current liabilities/i, meta: TAG_GLOSSARY.liabilitiescurrent },
  { pattern: /^long-term debt/i, meta: TAG_GLOSSARY.longtermdebtnoncurrent },
  { pattern: /^total liabilities$/i, meta: TAG_GLOSSARY.liabilities },
  { pattern: /^retained earnings/i, meta: TAG_GLOSSARY.retainedearningsaccumulateddeficit },
  { pattern: /^total (shareholders'|stockholders') equity$/i, meta: TAG_GLOSSARY.stockholdersequity },
  { pattern: /^total liabilities and (shareholders'|stockholders') equity$/i, meta: TAG_GLOSSARY.liabilitiesandstockholdersequity },
  { pattern: /^stock-based compensation|^share-based compensation/i, meta: TAG_GLOSSARY.sharebasedcompensation },
  { pattern: /^depreciation and amortization/i, meta: TAG_GLOSSARY.depreciationdepletionandamortization },
  { pattern: /^net cash provided by operating|^net cash from operations/i, meta: TAG_GLOSSARY.netcashprovidedbyusedinoperatingactivities },
  { pattern: /^additions to property|^purchases.*property and equipment|^payments for acquisition of property|^capital expenditures/i, meta: TAG_GLOSSARY.paymentstoacquirepropertyplantandequipment },
  { pattern: /^net cash (used in|provided by) investing/i, meta: TAG_GLOSSARY.netcashprovidedbyusedininvestingactivities },
  { pattern: /^net cash (used in|provided by) financing/i, meta: TAG_GLOSSARY.netcashprovidedbyusedinfinancingactivities },
  { pattern: /repurchase(s)? of common stock/i, meta: TAG_GLOSSARY.paymentsforrepurchaseofcommonstock },
  { pattern: /^dividends paid|^cash dividends paid/i, meta: TAG_GLOSSARY.paymentsofdividends },
  { pattern: /^net interest income/i, meta: TAG_GLOSSARY.interestincomeexpensenet },
  { pattern: /^noninterest income/i, meta: TAG_GLOSSARY.noninterestincome },
  { pattern: /^provision for credit losses/i, meta: TAG_GLOSSARY.provisionforloanleaseandotherlosses },
];

export function lookupLineMeta(
  xbrlTag: string | null,
  labelEn: string,
  statementKey?: string
): AccountingLineMeta | null {
  let meta: AccountingLineMeta | null = null;
  if (xbrlTag) {
    const clean = xbrlTag.replace(/^[a-z0-9-]+_/i, "").toLowerCase();
    if (TAG_GLOSSARY[clean]) {
      meta = { ...TAG_GLOSSARY[clean] };
    }
  }
  if (!meta) {
    for (const p of LABEL_PATTERNS) {
      if (p.pattern.test(labelEn.trim())) {
        meta = { ...p.meta };
        break;
      }
    }
  }
  if (!meta) return null;

  // Adjust cross-link direction depending on which statement the row lives in
  if (meta.crossLink && statementKey) {
    if (
      meta.crossLink.group === "net_income_bridge" &&
      statementKey === "cash_flow"
    ) {
      meta.crossLink = {
        ...meta.crossLink,
        targetStatement: "income",
        targetHint: "回到利润表最底部，核对同一时期的「净利润」是否完全一致",
      };
    } else if (
      meta.crossLink.group === "cash_bridge" &&
      statementKey === "cash_flow" &&
      /beginning/i.test(labelEn)
    ) {
      meta.labelZh = "期初现金及现金等价物余额";
      meta.crossLink = {
        ...meta.crossLink,
        targetStatement: "balance_sheet",
        targetHint: "对应资产负债表上一年（对比列）的「现金及现金等价物」",
      };
    } else if (
      meta.crossLink.group === "cash_bridge" &&
      statementKey === "cash_flow" &&
      /end/i.test(labelEn)
    ) {
      meta.labelZh = "期末现金及现金等价物余额";
    }
  }
  return meta;
}

const NOTE_TITLE_ZH: Array<[RegExp, string]> = [
  [/accounting policies|organization/i, "公司概况与重要会计政策"],
  [/segment/i, "分部业务与地区收入拆解"],
  [/revenue/i, "收入确认与细分构成"],
  [/stock-based|share-based/i, "股权激励（SBC）明细"],
  [/net income per share|earnings per share/i, "每股收益（EPS）与股数计算"],
  [/balance sheet components/i, "资产负债表重要科目明细"],
  [/cash equivalents|marketable securities|financial instruments/i, "现金、有价证券与金融工具"],
  [/non-marketable equity/i, "非上市股权投资明细"],
  [/goodwill/i, "商誉与收购溢价"],
  [/intangible/i, "无形资产与摊销"],
  [/property,? plant|property and equipment/i, "物业、厂房及设备（固定资产与折旧）"],
  [/debt|borrowings/i, "债务期限与利率结构"],
  [/commitments and contingencies/i, "采购承诺、诉讼与或有负债"],
  [/income tax/i, "所得税与有效税率拆解"],
  [/shareholders.*equity|stockholders.*equity/i, "股东权益、回购与分红"],
  [/leases/i, "租赁合同与未来租金承诺"],
  [/derivative/i, "金融衍生品与对冲"],
  [/business combination|acquisition/i, "企业并购交易明细"],
  [/cybersecurity/i, "网络安全治理与风险披露"],
  [/insider trading/i, "内部人交易计划与政策"],
  [/employee.*retirement|benefit/i, "员工福利与退休计划"],
];

export function translateNoteTitle(shortName: string): string | undefined {
  for (const [re, zh] of NOTE_TITLE_ZH) {
    if (re.test(shortName)) return zh;
  }
  return undefined;
}
