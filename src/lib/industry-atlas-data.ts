import type { PrimerInlineTerm } from "./types";
import { INDUSTRY_ATLAS_MID } from "./industry-atlas-mid";
import { INDUSTRY_ATLAS_TAIL } from "./industry-atlas-tail";

export interface IndustryProfitEngine {
  summary: string;
  formulaTitle: string;
  formulaLatex: string;
  variableNotes: Array<{ symbol: string; meaning: string }>;
  marginTrap: string;
}

export interface IndustryValueChain {
  upstream: string;
  midstream: string;
  downstream: string;
  pricingPowerVerdict: string;
  whoGetsSqueezed: string;
}

export interface IndustryCycleDynamics {
  cycleType: string;
  rateSensitivity: "高" | "中" | "低";
  rateLogic: string;
  inflationSensitivity: string;
  earlySignals: string;
  boomToBustPattern: string;
}

export interface IndustryUsChinaContrast {
  usModel: string;
  chinaModel: string;
  keyStructuralDifference: string;
}

export interface IndustryKeyMetric {
  name: string;
  whatItMeasures: string;
  bullishSignal: string;
  warningSignal: string;
  whereToCheck: string;
}

export interface IndustryHistoricalLesson {
  era: string;
  title: string;
  whatHappened: string;
  lastingLesson: string;
}

export interface IndustryMacroLink {
  chapterKey: string;
  chapterLabel: string;
  whyConnected: string;
}

export interface IndustryCompanyLink {
  ticker: string;
  name: string;
  roleInChain: string;
  hasEarningsLab?: boolean;
}

export interface IndustryProfile {
  id: string;
  code: string;
  name: string;
  englishName: string;
  tagline: string;
  worldRole: string;
  readingMinutes: number;
  lifeAnchor: {
    title: string;
    story: string;
  };
  profitEngine: IndustryProfitEngine;
  valueChain: IndustryValueChain;
  cycleDynamics: IndustryCycleDynamics;
  usVsChina: IndustryUsChinaContrast;
  keyMetrics: IndustryKeyMetric[];
  historicalLesson: IndustryHistoricalLesson;
  relatedMacroChapters: IndustryMacroLink[];
  relatedCompanies: IndustryCompanyLink[];
  selfCheckQuestion: {
    question: string;
    hint: string;
    answer: string;
  };
  terms: PrimerInlineTerm[];
}

export const INDUSTRY_ATLAS: IndustryProfile[] = [
  {
    id: "energy-power",
    code: "IND-01",
    name: "能源与电力",
    englishName: "Energy & Power",
    tagline: "盯紧决定油价的最后一桶油，也看懂卡住新项目落地的最后一段电网。",
    worldRole:
      "能源是整个经济运转的底火，交通出行、工厂机器和数据中心都离不开它。石油和天然气还能装船、入罐、跨洲调配，但港口、管道和储罐的运力终究有天花板；电力则苛刻得多，发出来就得瞬间用掉。哪怕一个地区账面上发电装机绰绰有余，只要输电线路、变电站或并网审批卡了壳，新项目照样无电可用。",
    readingMinutes: 8,
    lifeAnchor: {
      title: "涨价的油表，和排队等电的机房",
      story:
        "加油站一涨价，下周一你还是得开车上班，短时间内顶多先缩减别的日常开销。另一头，一座新建的数据中心哪怕服务器早就摆满机柜，也必须等当地电网签字承诺稳定供电——变压器还没到货，或者输电线路还在审批，整座机房就只能干等着。前者说明能源需求在短期内弹性极低，后者则提醒我们：供给从来不只是账面上的产能数字，更取决于电能不能按时送到需要它的地方。",
    },
    profitEngine: {
      summary:
        "决定油价的往往不是最便宜的那口油井，而是为了满足新增需求不得不启用的那一批高成本产能，也就是所谓的边际开采成本。油价走高时，低成本油田自然赚走最丰厚的超额差价。对已经投产的老井来说，只要油价能盖住日常抽油成本就值得继续开工；但要决定是否打新井，还得算上高昂的钻井投资能不能收回。欧佩克及伙伴国（OPEC+）可以通过限产稳住市场，不过效果取决于各成员国是否真按配额执行，以及手里还有多少能迅速顶上的闲置产能。美国页岩油的建设周期短、反应快，但单井产量衰减得也快，想补上产量还得看资本纪律、钻井队和外输管线够不够用。至于燃气电厂，账算得更直接：卖电收进来的钱，扣掉买气和其他变动开销后，到底还能剩下多少。",
      formulaTitle: "燃气电厂每兆瓦时的贡献利润",
      formulaLatex: String.raw`m_{\mathrm{gas}} = P_{\mathrm{power}} - hP_{\mathrm{gas}} - c_{\mathrm{var}}`,
      variableNotes: [
        { symbol: String.raw`m_{\mathrm{gas}}`, meaning: "每发出一兆瓦时电，扣除买气和其他变动成本后留下的贡献利润，用来覆盖电厂的固定开支。" },
        { symbol: String.raw`P_{\mathrm{power}}`, meaning: "电厂所在电网节点、对应交付时段能卖出的批发上网电价（按每兆瓦时计）。" },
        { symbol: String.raw`h`, meaning: "热耗率，即发出一兆瓦时电需要消耗多少燃气热量，需与燃气报价采用同一热量单位。" },
        { symbol: String.raw`P_{\mathrm{gas}}`, meaning: "送到电厂交货点的单位热量燃气价格。" },
        { symbol: String.raw`c_{\mathrm{var}}`, meaning: "每兆瓦时除燃料外的变动成本，例如耗材损耗和按发电量计缴的排放成本。" },
      ],
      marginTrap:
        "电价涨了，电厂未必就更赚钱——如果气价涨得比电价还凶，燃气发电价差反而会被压扁。算这笔账时，气价和电价的交货地点、时段和币种必须严格对齐，还要查清电厂提前签了多少长协或套期保值，锁死了多少收入与成本。别忘了，贡献利润转正只是第一步，后面还有人工、检修、折旧和利息等着分摊。",
    },
    valueChain: {
      upstream: "油气勘探开发、煤矿与发电燃料供应。新增一桶油或一吨煤要花多少钱，取决于地下地质条件、油服价格、外运通道以及从立项到出产的时间。",
      midstream: "管道、液化天然气接收站、储罐和炼油厂负责把原料运过来、存起来再加工转化；发电厂把一次能源变成电，输变电网再把电送到城市与工业负荷中心。",
      downstream: "加油站、普通家庭、工厂和数据中心是最终买单的人。数据中心这类用电大户虽然可以签长期购电协议，但归根结底还得先落实并网容量和供电可靠性。",
      pricingPowerVerdict: "供应偏紧时，成本最低、又能马上交货的上游生产商最容易把涨价变成真金白银；而电网属于自然垄断环节，它的回报空间更多由监管规则和电价核定来决定。",
      whoGetsSqueezed: "两类企业最先吃亏：一是电价早早锁定、燃料却要按现货高价采购的电厂；二是能源成本占比高、又很难找到替代品或向下游涨价的制造企业。",
    },
    cycleDynamics: {
      cycleType: "油气走的是全球库存与资本开支大周期，电力则跟着天气变化、本地用电负荷和电网建设节奏走。",
      rateSensitivity: "中",
      rateLogic: "利率走高会抬升油气开发、电厂和电网这类重资产项目的融资门槛。不过短期内，油气价格更直接地跟着库存、产量和航运中断跑；相比之下，回报周期动辄十几二十年的电力与电网项目，对长期利率的变化要敏感得多。",
      inflationSensitivity: "油价、燃气费和电费会第一时间推高整体消费者价格指数（整体通胀）。当工资一时半会儿涨不上来时，家庭的实际购买力先挨一刀；过一段时间，更高的运费和生产电费才会慢慢渗进其他商品的价格里。",
      earlySignals: "盯紧商业原油库存和期货近远月价差，再对照 OPEC+ 的实际出口量与美国页岩油完井节奏；电力端则重点看核心负荷区的供电备用裕度，以及真正获批的并网容量。",
      boomToBustPattern: "高油价会刺激企业大举扩钻、批复长周期项目。可等这些新产能跨越漫长工期集中投产时，需求往往已经转凉，库存堆积后高成本油田率先停工。电力端则常出现另一种错位：哪怕发电装机上来了，局部的电网拥堵仍可能一直拖到输变电工程完工才真正缓解。",
    },
    usVsChina: {
      usModel: "美国本土油气储量丰富，页岩油开发机制灵活。电力方面，不少地区通过区域批发市场按地点和时段实时撮合电价，不过居民和工商业的终端电价仍受各州监管机构约束。",
      chinaModel: "中国原油高度依赖进口，电力系统则由煤电托底，叠加水电和快速扩张的风电、光伏。中长期交易合同、现货试点以及监管定价交织在一起，共同决定了燃料成本如何传到终端。",
      keyStructuralDifference: "国际油价大涨时，美国本土油气企业能直接分走一大块红利，而中国作为净进口国，整体进口账单会立刻变厚。至于终端电价怎么变，两国都深受各自电源结构、长协比例和监管调价节奏的影响。",
    },
    keyMetrics: [
      { name: "商业原油库存与近远月价差", whatItMeasures: "现有库存还能撑多久，以及现货买家愿意为马上拿到油多掏多少溢价。", bullishSignal: "剔除季节因素后库存持续下降，同时近月期货比远月更贵，说明眼下现货确实偏紧。", warningSignal: "库存长期高于往年同期，远月价格反超近月，意味着卖家可能得靠更大折扣才能把现货卖出去。", whereToCheck: "美国能源信息署（EIA）周度石油报告、主要期货交易所原油合约结算价。" },
      { name: "可用闲置产能与页岩完井", whatItMeasures: "主要产油国短期内能多拧开多少水龙头，以及美国页岩产区有多少新井正准备投产。", bullishSignal: "需求走强时，闲置产能不断收窄，页岩完井也没有明显提速，已经投产的低成本油田最容易赚取高额利润。", warningSignal: "需求转弱之际，可用产能却在回升、完井数仍在增加，新增供应很容易把油价砸下来。", whereToCheck: "EIA 短期能源展望、OPEC 月度报告，以及美国各产油州监管机构的钻完井统计。" },
      { name: "供电备用裕度与并网进度", whatItMeasures: "用电高峰之上还有多少可靠余量，以及新电厂、新负荷和输变电工程实际接上电网的速度。", bullishSignal: "电力紧缺的核心区域里，项目已经签好长协、拿到核准，并且有明确的并网时间表。", warningSignal: "数据中心等新负荷申请一路飙升，但获批容量、输电线路建设或变压器交付一再延误。", whereToCheck: "区域电网负荷预测与并网排队清单、电力可靠性评估报告、公用事业公司的电网资本开支披露。" },
    ],
    historicalLesson: {
      era: "2021–2022 年欧洲能源危机",
      title: "天然气一涨价，全欧洲的电费单跟着起飞",
      whatHappened:
        "2021 年起欧洲天然气库存本就偏低，俄乌冲突爆发后，俄罗斯对欧管道气进一步断崖式缩减。在欧洲的电力出清机制下，只要燃气电厂是满足最后一段负荷的兜底电源，高昂的气价就会把整个批发市场的电价一起拉高。哪怕欧洲紧急从全球抢购液化天然气，补库速度依然卡在国际货源、接收站能力和内陆管线上。",
      lastingLesson: "分析电价冲击，先看清是谁在做最后兜底的那批电源，再查清合同条款和监管怎么分摊成本。同样一场批发电价风暴，在不同国家、不同月份，最终买单的人可能完全不同。",
    },
    relatedMacroChapters: [
      { chapterKey: "supply-demand-elasticity-incentives", chapterLabel: "M1.1 · 微观供需弹性与涨价逻辑", whyConnected: "通勤用车和发电设备短期内都没法说换就换，油气增产又需要时间，供需只要出现一小道缺口，价格就可能剧烈波动。" },
      { chapterKey: "inflation-slowdown-real-rates", chapterLabel: "M2.1 · 通胀放缓与实际利率", whyConnected: "能源涨价会率先推高整体通胀、压缩居民的实际购买力；即便能源价格回落，也要接着观察服务业价格和工资有没有形成二次传导。" },
      { chapterKey: "bop-fx-carry-transmission", chapterLabel: "M5.1 · 国际收支与汇率传导", whyConnected: "能源进口国必须拿本币换外汇去结账，国际油价走势和本币汇率叠加在一起，共同决定了国内感受到的真实进口成本。" },
    ],
    relatedCompanies: [
      { ticker: "XOM", name: "埃克森美孚", roleInChain: "横跨上游油气开采、中游炼化与下游成品油销售，一体化布局让它在不同油价阶段拥有天然的缓冲垫。", hasEarningsLab: true },
      { ticker: "0883.HK", name: "中国海油", roleInChain: "专注海上油气勘探开发，看懂它的关键在于盯紧实现油价、桶油完全成本和新油田的投产节奏。" },
      { ticker: "600900.SS", name: "长江电力", roleInChain: "大型水电龙头，发电量高度看流域来水丰枯，利润则由发电量与上网电价共同决定。" },
    ],
    selfCheckQuestion: {
      question: "区域批发电价明明涨了，一家燃气电厂却说每多发一度电反而赚得更少了，这可能吗？",
      hint: "别只看电价，把燃气价格按热耗率折算成每兆瓦时的燃料成本，再两相对比。",
      answer: "完全可能。一方面，折算到每兆瓦时的燃气交付成本涨幅可能超过了电价涨幅；另一方面，如果电厂大部分电量早早按较低价格签了长协锁死，却要按高企的现货价买气，新增收入追不上新增变动成本，单位贡献利润就会缩水。",
    },
    terms: [
      { id: "marginal-extraction-cost", term: "边际开采成本", englishTerm: "Marginal Extraction Cost", shortDefinition: "为了再多采出一单位油气所需新增的成本。", intuitionNote: "老井要不要继续抽，只需看日常运行成本；新井值不值得打，则必须把钻井投资也算进增量成本里。" },
      { id: "opec-plus", term: "OPEC+", aliases: ["欧佩克及伙伴国"], shortDefinition: "石油输出国组织成员与若干非成员产油伙伴共同组成的产量协调机制。", intuitionNote: "限产声明听起来很响亮，但市场真正在意的，是各成员国执行了多少、到底有多少桶油退出了供应。" },
      { id: "shale-oil", term: "页岩油", englishTerm: "Shale Oil", shortDefinition: "通过水平钻井和水力压裂技术从低渗透岩层采出的原油，特点是投产快，但单井产量衰减得也快。" },
      { id: "spare-production-capacity", term: "闲置产能", englishTerm: "Spare Production Capacity", shortDefinition: "目前闲置不用、但能在较短时间内重启并稳定出产的富余产能。" },
      { id: "spark-spread", term: "燃气发电价差", englishTerm: "Spark Spread", shortDefinition: "每单位售电价格减去发这单位电所需燃气成本后的差额。", intuitionNote: "把发电价差再扣掉其他随发电量变动的开销，才是电厂真正赚到的贡献利润。" },
      { id: "grid-interconnection", term: "并网", englishTerm: "Grid Interconnection", shortDefinition: "新电厂或大型用电项目办妥审批、装好设备并实际接入电网的全过程。" },
      { id: "headline-cpi", term: "整体消费者价格指数", englishTerm: "Headline CPI", aliases: ["整体通胀"], shortDefinition: "衡量居民日常消费篮子价格变化的总体指标，直接包含波动较大的食品和能源。" },
    ],
  },
  {
    id: "semiconductors-ai",
    code: "IND-02",
    name: "半导体与 AI 算力",
    englishName: "Semiconductors & AI Compute",
    tagline: "从芯片设计图纸到按小时计费的算力，看清短缺怎么演变成扩产，又怎么变成闲置。",
    worldRole:
      "半导体负责把精妙的电路设计变成可以海量复制的计算芯片。但要把芯片变成真正可用的人工智能（AI）算力，还得把加速芯片、高带宽内存、先进封装、高速网络和稳定供电严丝合缝地拼成一整套系统——整条链上最慢的那一环，就决定了最终什么时候能交付。",
    readingMinutes: 8,
    lifeAnchor: {
      title: "芯片明明订到了，为什么还是租不到服务器？",
      story:
        "一支创业团队打算租云服务器训练模型。云厂商其实早就拿到了加速芯片的订单，但配套的高带宽内存和先进封装还没齐货，机房的增容供电也在排队。对客户来说，愿意掏钱买单的是开机就能跑的算力时长；而等服务器终于全部上架通电后，云厂商又面临下一道考题：必须找到足够多持续付费的客户，才能把提前砸进去的巨额设备款赚回来。",
    },
    profitEngine: {
      summary:
        "芯片设计公司的商业模式讲究摊薄研发——同一套设计卖出的芯片越多，单颗分摊的研发费就越低。晶圆代工厂走的是另一条路：动工建厂和采购设备的资本开支必须先掏出去，设备投产后逐期化作刚性折旧。只要订单一转弱，折旧和厂务开支立刻压在更少的可售晶圆上，这就是重资产制造典型的经营杠杆。再往下游走，云厂商算的是另一笔账：服务器到底租出去多少小时、每小时能收多少钱，够不够覆盖设备折旧、电费和日常运维。",
      formulaTitle: "单一产品组合下的代工营业利润率",
      formulaLatex: String.raw`m_{\mathrm{op}} = \frac{p-c_v}{p} - \frac{F + D}{pKu}`,
      variableNotes: [
        { symbol: String.raw`m_{\mathrm{op}}`, meaning: "简化后的营业利润率，即营业利润占销售额的比例。" },
        { symbol: String.raw`p`, meaning: "平均单位售价，这里先假设产品结构与定价保持不变。" },
        { symbol: String.raw`c_v`, meaning: "每产出单位合格可售产品对应的变动成本，包括硅片材料和随产量浮动的制造开销。" },
        { symbol: String.raw`F`, meaning: "短期内不随产量明显变化的期间固定经营成本（折旧单独列出）。" },
        { symbol: String.raw`D`, meaning: "当期折旧费用，也就是把已经投用的厂房和昂贵设备按使用年限摊到这一期的成本。" },
        { symbol: String.raw`K`, meaning: "同一统计期内，以合格可售产品计量的工厂满负荷产能。" },
        { symbol: String.raw`u`, meaning: "有效产能利用率；假设产销同步，实际卖出的数量就等于满产能力乘以利用率。" },
      ],
      marginTrap:
        "终端客户下订、芯片厂确认营收、算力真正被付费使用，这三步之间往往隔着好几个季度。即便代工厂的产能利用率回升了，如果新增订单里低毛利产品居多，或者新工艺的良率还没爬上来，利润率依然难看。至于云厂商，把服务器预计使用年限拉长虽然能让当期折旧变轻、报表更好看，但早先买设备流出去的现金一分钱也没少。",
    },
    valueChain: {
      upstream: "电子设计自动化（EDA）软件和基础芯片模块帮工程师把电路画出来、验证通；光刻机、刻蚀设备和特种材料厂商，则给晶圆厂提供规模量产的看家工具。",
      midstream: "无晶圆厂设计商负责定义芯片规格和性能，再交给晶圆代工厂把电路刻到硅片上；最后由封装测试厂把逻辑芯片和高带宽内存等部件集成为可直接装机的完整成品。",
      downstream: "超大规模云服务商买回芯片、装进服务器并对外出租算力；模型公司和应用团队则把算力转化为训练、推理和具体软件产品。整条链能走多远，最终要看终端用户愿不愿意持续掏钱。",
      pricingPowerVerdict: "短期内谁卡着脖子，谁就有定价权——难以替代的核心设备、最前沿的制造工艺，以及绑定了成熟软件生态的加速平台，在紧缺期最能拿走高额溢价。但稀缺环节不是铁板一块，随着扩产落地和技术替代，话语权也会悄悄转移。",
      whoGetsSqueezed: "最容易两头受气的是两类玩家：一类是先高价签下设备长约、再去满世界找租客的算力二房东；另一类是产品高度同质、库存高企的成熟制程芯片厂，行情一冷往往同时挨上开工率下滑和降价清货两记重拳。",
    },
    cycleDynamics: {
      cycleType: "渠道补库存的小周期叠加多年的建厂扩产大周期；而且消费电子、存储芯片和 AI 加速器常常各自走在不同的节奏里。",
      rateSensitivity: "高",
      rateLogic: "利率抬升会直接拔高新建晶圆厂和大型机房的回报门槛，也会把多年后才兑现的成长利润折现得更便宜。现金流充沛的云巨头虽然不太愁借钱，但利率高企同样会逼着它们更严格地审视算力投资到底划不划算。",
      inflationSensitivity: "设备、建厂工程和电费上涨都会实打实抬高成本。需求火爆时，芯片提价尚能把成本转嫁出去；一旦供过于求，企业就会撞上“售价往下掉、成本还在涨”的窘境。",
      earlySignals: "别把整个半导体混成一锅看，而要把交货周期、客户库存、存储合约价、代工利用率，连同云厂商的资本开支指引和 AI 付费使用率放在一起交叉印证，免得单一热门品类的狂热掩盖了其他领域的去库存寒意。",
      boomToBustPattern: "一缺货，下游客户生怕断供就会翻倍下单，上游看到订单暴涨便大举扩厂。等真实需求一降温，重复订单瞬间砍掉、渠道库存反手抛售，而几年前开工的新厂却偏偏在这时候完工投产、开始计提折旧。不过如果 AI 应用的真实需求足够强劲，也有可能在其他品类去库存时独自撑起算力景气。",
    },
    usVsChina: {
      usModel: "美国企业在芯片架构设计、EDA 工具和超大规模云采购上掌握着核心话语权，但先进制程制造和关键设备高度依赖台湾、韩国、荷兰、日本等跨国供应链节点。",
      chinaModel: "中国背靠庞大的电子整机和消费市场，国产替代正在拉动本土设备、设计工具、成熟制程制造和算力基础设施建设，但尖端设备与部分高端芯片的获取仍受出口管制掣肘。",
      keyStructuralDifference: "美国芯片与云巨头更习惯按全球市场空间和资本回报率来拍板扩产；中国企业的投资账本里，除了商业回报，还得把关键环节替代、设备供应安全与下游客户验证进度算在一起。",
    },
    keyMetrics: [
      { name: "代工产能利用率与良率", whatItMeasures: "产线到底有多忙，以及投进去的晶圆最终有多少能做成合格可卖的成品。", bullishSignal: "利用率和良率同步走高，同时先进制程的收入占比或平均售价保持坚挺。", warningSignal: "产线看着满负荷运转，但合格产出一直上不去；或者新厂折旧刚开始爬坡，成熟制程的订单却先掉了链子。", whereToCheck: "代工厂财报与业绩会的产能爬坡说明，结合月度营收和产品结构拆解。" },
      { name: "客户库存天数与交货周期", whatItMeasures: "下游手里的备货够卖多久，以及现在下新单要排多久的队才能拿到货。", bullishSignal: "库存回到健康水位后终端销售开始回暖，交货期温和拉长，砍单现象明显减少。", warningSignal: "交货期突然大幅缩短，渠道库存却依然高悬，客户还在陆续削减订单。", whereToCheck: "芯片厂与电子整机厂的季度存货和营业成本数据，以及业绩会对渠道水位和交期的表态。" },
      { name: "云资本开支与算力变现", whatItMeasures: "云厂商往服务器、机房和网络里砸了多少真金白银，以及这些新增算力到底换回了多少付费业务。", bullishSignal: "同口径的算力投入增长的同时，付费调用量、客户续约率和云分部利润率跟着稳步改善。", warningSignal: "设备到货和折旧费用一路走高，但算力出租率、真实付费收入和现金回收却迟迟跟不上。", whereToCheck: "大型云厂的现金流量表、融资租赁附注和云业务业绩会，注意区分总资本开支与 AI 专项投入。" },
    ],
    historicalLesson: {
      era: "2020–2023 年缺芯与库存调整",
      title: "汽车还在到处找芯片，消费电子已经开始清库存",
      whatHappened:
        "疫情催生的居家办公热潮瞬间引爆了电脑和网络设备需求，随后汽车产销回暖，又把部分成熟制程芯片推向严重短缺。可短短一年多后，消费电子需求迅速降温，手机、电脑和存储芯片客户纷纷砍单去库存；等到新一轮 AI 加速器热潮兴起时，行业里不少其他品类仍在消化过剩存货。",
      lastingLesson: "一定要把“终端真卖出多少”、“客户下单多少”和“工厂开工多少”这三笔账分开看。虚高的重复订单可以一夜之间撤光，但几年前拍板新建的晶圆厂和订购的设备，还是会按时到货并开始摊销折旧。",
    },
    relatedMacroChapters: [
      { chapterKey: "supply-demand-elasticity-incentives", chapterLabel: "M1.1 · 微观供需弹性与涨价逻辑", whyConnected: "芯片设备、晶圆厂和先进封装的扩产动辄论年计算，短期供给缺乏弹性会让价格剧烈飙升；但拉长周期看，替代方案、新产能落地和需求回落迟早会重塑格局。" },
      { chapterKey: "valuation-discount-vs-cashflow", chapterLabel: "M6.1 · 资产估值与周期错配", whyConnected: "资本开支是今天真金白银掏出去的，产能爬坡和算力收费却要留到未来兑现。一旦贴现率走高，远期利润在今天值多少钱就得重新打折。" },
      { chapterKey: "bop-fx-carry-transmission", chapterLabel: "M5.1 · 国际收支与汇率传导", whyConnected: "从芯片设计、光刻设备到晶圆代工横跨多个币种结算，汇率波动会同时改写采购成本、出口折算收入和跨国建厂的投资回报。" },
    ],
    relatedCompanies: [
      { ticker: "NVDA", name: "英伟达", roleInChain: "AI 加速器与配套高速网络的核心设计商，依靠深厚的软件生态绑定开发者，制造环节交给外部晶圆厂完成。", hasEarningsLab: true },
      { ticker: "TSM", name: "台积电", roleInChain: "全球领先的晶圆代工与先进封装巨头，承接最前沿制程的大规模量产与复杂芯片集成。" },
      { ticker: "ASML", name: "阿斯麦", roleInChain: "核心光刻设备的全球主力供应商，既是前沿制程突破的守门人，也支撑着多条成熟制程产线。" },
      { ticker: "MSFT", name: "微软", roleInChain: "一边大举采购芯片建设云基础设施，一边通过 Azure 和办公应用把算力打包成面向企业和开发者的付费服务。", hasEarningsLab: true },
    ],
    selfCheckQuestion: {
      question: "代工厂售价没跌、机器也没出故障，为什么订单只是小幅下滑，利润却可能跌去一大截？",
      hint: "想想厂房建好、设备装完之后，有哪些账单不管开不开工都得按月照付。",
      answer: "每少卖出一片晶圆，损失的是“售价减去变动成本”的整块毛利；但厂房折旧、洁净室运维和核心人员工资这类固定成本短期内一分钱省不下来。结果就是变动成本省得太少，挡不住营收下滑，留下的每片晶圆被迫分摊更多固定成本，经营杠杆反过来放大了利润跌幅。",
    },
    terms: [
      { id: "electronic-design-automation", term: "电子设计自动化", englishTerm: "Electronic Design Automation", aliases: ["EDA"], shortDefinition: "帮助工程师完成芯片电路设计、仿真、版图排布和验证的专业软件工具。" },
      { id: "fabless", term: "无晶圆厂设计商", englishTerm: "Fabless", shortDefinition: "专注芯片架构设计与市场销售，但自己不建晶圆厂、把制造外包给代工厂的企业。" },
      { id: "foundry", term: "晶圆代工", englishTerm: "Foundry", shortDefinition: "拥有自家生产线，专门按照客户交付的设计图纸在晶圆上代工制造芯片的工厂。" },
      { id: "advanced-packaging", term: "先进封装", englishTerm: "Advanced Packaging", shortDefinition: "把多颗逻辑芯片或高带宽内存紧密集成并实现高速互连，让它们协同运行如同一体的精密封装工艺。" },
      { id: "semiconductor-yield", term: "良率", englishTerm: "Manufacturing Yield", shortDefinition: "投入生产的芯片中，最终达到质量标准、可以继续流转或对外销售的合格比例。" },
      { id: "chip-operating-leverage", term: "经营杠杆", englishTerm: "Operating Leverage", shortDefinition: "当企业固定成本占比较高时，销量的小幅波动会放大成营业利润的大幅起落。", intuitionNote: "售价和成本结构稳定时，多接一笔订单只要扣掉变动成本，剩下的几乎都直接变成利润；反之亦然。" },
      { id: "hyperscaler", term: "超大规模云服务商", englishTerm: "Hyperscaler", shortDefinition: "在全球多地建设并运营超大型数据中心和计算集群，对外提供云计算与存储服务的科技巨头。" },
    ],
  },
  ...INDUSTRY_ATLAS_MID,
  ...INDUSTRY_ATLAS_TAIL,
];

export function getIndustriesForMacroChapter(chapterKey: string): IndustryProfile[] {
  return INDUSTRY_ATLAS.filter((industry) =>
    industry.relatedMacroChapters.some((chapter) => chapter.chapterKey === chapterKey),
  );
}
