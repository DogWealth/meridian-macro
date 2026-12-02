import type { IndustryId } from "./types";

export const INDUSTRY_LABELS: Record<IndustryId, { code: string; name: string }> = {
  "energy-power": { code: "IND-01", name: "能源与电力" },
  "semiconductors-ai": { code: "IND-02", name: "半导体与 AI 算力" },
  "internet-software-cloud": { code: "IND-03", name: "互联网、软件与云平台" },
  "banking-financials": { code: "IND-04", name: "商业银行与金融中介" },
  "property-infra-commodities": { code: "IND-05", name: "房地产、基建与大宗原材料" },
  "consumer-retail": { code: "IND-06", name: "消费与零售" },
  "manufacturing-auto-export": { code: "IND-07", name: "高端制造、汽车与出海供应链" },
  "healthcare-utilities": { code: "IND-08", name: "医药与公用事业" },
};

export interface IndustryInterlockEdge {
  id: string;
  fromIndustryId: IndustryId;
  toIndustryId: IndustryId;
  channel: string;
  physicalLogic: string;
  signalToWatch: string;
}

export const INDUSTRY_INTERLOCKS: IndustryInterlockEdge[] = [
  {
    id: "ai-load-to-grid",
    fromIndustryId: "semiconductors-ai",
    toIndustryId: "energy-power",
    channel: "算力园区扎堆抢电",
    physicalLogic: "一座大型 AI 园区里，成排的算力机柜和冷却塔得全天候连轴吃电。新建机房扎堆的片区，电网一时扛不住，只能排队等变电站和输电线扩容；等不及的项目，干脆直接抢订现场发电用的燃气轮机。",
    signalToWatch: "电网新增大负荷排队规模（兆瓦）、燃气轮机排产与交付周期。",
  },
  {
    id: "grid-to-rack-delivery",
    fromIndustryId: "energy-power",
    toIndustryId: "semiconductors-ai",
    channel: "机柜到了位，还得干等通电",
    physicalLogic: "服务器摆进机房并不算完，还得闯过并网审批、变压器到货和整柜带载测试几道关。电价走高会直接垫高每笔 AI 推理的底成本；只要承诺送电日一推再推，机柜上架和算力变现就只能跟着顺延。",
    signalToWatch: "电网承诺送电日期、长期购电协议价格、机柜上架到正式投运的间隔。",
  },
  {
    id: "ai-buildout-to-materials",
    fromIndustryId: "semiconductors-ai",
    toIndustryId: "property-infra-commodities",
    channel: "高密机房开建，先吃掉铜缆与配电材料",
    physicalLogic: "AI 机房的功率密度远高于传统机房，里头要密密麻麻铺设中压铜缆、铜母线和液冷管路，园区外往往还得配套新建变电站。土建一动工，图纸上的算力规划就会实打实变成导电铜、特种电缆和散热材料的硬订单。",
    signalToWatch: "数据中心开工面积、高压电缆与变压器招标量、液冷组件交付周期。",
  },
  {
    id: "gpu-depreciation-to-cloud",
    fromIndustryId: "semiconductors-ai",
    toIndustryId: "internet-software-cloud",
    channel: "GPU 折旧天天在跑，逼着云厂加速变现",
    physicalLogic: "昂贵的 GPU 服务器一上架点亮，折旧账单就开始按天计提，哪怕机柜空转，机位、电费和资金成本也一分不少。云厂必须把算力利用率拉起来，靠长期包机合约和持续增长的付费 AI 调用，才能把巨额折旧挣回来。",
    signalToWatch: "云厂服务器折旧增速、GPU 算力利用率、云业务营业利润率。",
  },
  {
    id: "cloud-capex-to-chip-orders",
    fromIndustryId: "internet-software-cloud",
    toIndustryId: "semiconductors-ai",
    channel: "四大云厂的钱袋子，定调芯片订单节奏",
    physicalLogic: "微软、亚马逊、谷歌和 Meta 财报里的资本开支，只有真正落到服务器采购和自研芯片投片上，才会化成上游 GPU、高带宽内存（HBM）和先进封装的排产单。看这份预算时得拆开算：盖机房的土建钱和买芯片的钱，落袋节奏并不一样。",
    signalToWatch: "四大云厂年度资本开支指引、AI 服务器整机交付量、先进封装产能利用率。",
  },
  {
    id: "energy-inputs-to-factory-margins",
    fromIndustryId: "energy-power",
    toIndustryId: "manufacturing-auto-export",
    channel: "油价顺着化工原料和海运费，两头夹击工厂",
    physicalLogic: "原油一涨，石脑油、化纤和车用塑料件的进货价跟着水涨船高；另一头，船用燃油涨价很快会变成货轮的燃油附加费，抬高出海物流账单。工厂能不能把这笔账转给海外买家，得看长单报价和运费条款多久才能重签。",
    signalToWatch: "石脑油与塑料粒子报价、集装箱船燃油附加费、出口制造订单毛利率。",
  },
  {
    id: "energy-bills-to-discretionary-spending",
    fromIndustryId: "energy-power",
    toIndustryId: "consumer-retail",
    channel: "油费电费先扣钱，顺手挤瘪消费钱包",
    physicalLogic: "开车通勤要加油，家里过日子得交水电账单，这笔刚性开销跑不掉。油电一贵，中低收入家庭的可支配现金马上变紧，换车、换家电和下馆子最先被往后推，零售商想动销就不得不加大折扣。",
    signalToWatch: "加油站零售汽油价、居民月度电费账单、可选消费品实际销量与促销折扣率。",
  },
  {
    id: "property-sales-to-bank-credit",
    fromIndustryId: "property-infra-commodities",
    toIndustryId: "banking-financials",
    channel: "卖房遇冷、抵押物缩水，压扁银行息差与利润",
    physicalLogic: "房子卖不动，新办房贷和开发商回款同时慢下来。银行为了抢有限的优质按揭客户，只能压低放贷利率，偏偏存款端利息降得慢，净息差就被两头挤窄；更棘手的是，房价下行让抵押物变薄，一旦违约变现打折，银行就得提前多计提坏账拨备。",
    signalToWatch: "商品房成交面积、新发放房贷利率、涉房贷款不良率与拨备计提力度。",
  },
  {
    id: "mortgage-and-credit-to-construction",
    fromIndustryId: "banking-financials",
    toIndustryId: "property-infra-commodities",
    channel: "房贷与开发贷松紧，决定工地何时动土",
    physicalLogic: "按揭利率降不降，直接关系到买房人的月供门槛；开发贷放不放款，则决定房企手里有没有活钱给施工队结账。只有卖房回款和银行项目贷款同步通畅，工地才会真正复工拿地，钢材、水泥和玻璃的需求才能接得上。",
    signalToWatch: "按揭审批与放款周期、房地产开发贷净增额、房屋新开工面积及水泥发运率。",
  },
  {
    id: "housing-wealth-to-retail",
    fromIndustryId: "property-infra-commodities",
    toIndustryId: "consumer-retail",
    channel: "房价账面缩水加月供压身，改写家庭花钱顺序",
    physicalLogic: "房子往往占了家庭资产的大头，房价一跌，业主心里顿时觉得家底变薄，花钱自然缩手缩脚；沉重的房贷月供更像每月的固定抽水机，直接抽走日常消费现金。加上新房交付放缓，装修、家具和大家电这类大宗配套消费也会跟着降温。",
    signalToWatch: "重点城市二手房挂牌与成交价、居民月供收入比、新房竣工交付量及家居家电销量。",
  },
  {
    id: "credit-spreads-to-factory-capacity",
    fromIndustryId: "banking-financials",
    toIndustryId: "manufacturing-auto-export",
    channel: "中长期信贷水龙头，管着工厂扩产还是收缩",
    physicalLogic: "买一台高端机床、建一条新产线，回本周期动辄三五年，靠短期周转贷根本撑不住。一旦银行收紧中长期贷款，或企业发债成本飙升，老板们就会按下扩产暂停键；借新还旧吃紧的高负债工厂，甚至不得不关停旧产线、卖设备换现金。",
    signalToWatch: "制造业中长期贷款增速、产业债信用利差、工业机床订单与产能利用率。",
  },
  {
    id: "retail-inventory-to-factory-output",
    fromIndustryId: "consumer-retail",
    toIndustryId: "manufacturing-auto-export",
    channel: "门店压货打价格战，订单寒意很快传回车间",
    physicalLogic: "4S 店和零售门店货卖不动时，先是暗地送礼包、打折清库，接着就会砍掉下一轮进货单。成品库存越积越高，整车厂和品牌商只能一边调低车间排产、给渠道发返点补贴，一边回过头向上游零部件供应商砍价。",
    signalToWatch: "经销商库存预警天数、终端成交折扣率、厂商批发量与终端零售量的差值。",
  },
  {
    id: "ev-solar-and-export-to-metals",
    fromIndustryId: "manufacturing-auto-export",
    toIndustryId: "property-infra-commodities",
    channel: "电车、光伏与出海基建，重写工业金属账本",
    physicalLogic: "新产业的每一项实物扩张都在吃不同的金属：动力电池离不开碳酸锂，电动车高压线束和海外电网改造最耗铜，光伏边框和车身轻量化则拉动铝材。哪条赛道排产提速、哪条赛道降温，很快就会反映在铜、铝、锂的订单分化上。",
    signalToWatch: "动力电池月度装机量、光伏组件排产计划、海外电网工程订单及铜铝锂显性库存。",
  },
  {
    id: "retail-budgets-to-platform-revenue",
    fromIndustryId: "consumer-retail",
    toIndustryId: "internet-software-cloud",
    channel: "商家清库存还是缩预算，直接牵动平台变现",
    physicalLogic: "货刚卖不动时，商家往往还会咬牙在站内买流量、冲大促来回笼现金；可要是终端需求久久不见起色，广告预算就会被果断砍掉，商品成交额（GMV）跟着放缓，互联网平台的广告费和交易佣金自然一起承压。",
    signalToWatch: "社零实物商品销量、电商平台成交额（GMV）、商家站内广告投放额与平台货币化率。",
  },
  {
    id: "ai-power-demand-to-utility-assets",
    fromIndustryId: "energy-power",
    toIndustryId: "healthcare-utilities",
    channel: "算力长约兜底，把老牌电网公司拉回增长通道",
    physicalLogic: "大型数据中心签下长达十余年的用电长约后，地方电力公用事业公司才敢放心砸钱扩建变电站和配电网。只要这批新投运的线路获监管机构核准计入费率基数（可据此核算电价的资产池），就能转化为多年稳健的受监管回报。",
    signalToWatch: "大客户签约用电负荷、电网年度资本开支、监管核准的费率基数与准许收益率。",
  },
  {
    id: "long-rates-to-drug-and-utility-valuations",
    fromIndustryId: "banking-financials",
    toIndustryId: "healthcare-utilities",
    channel: "长债利率一抬头，创新药和收息股一起承压",
    physicalLogic: "一款创新药从临床研发到卖钱动辄五到十年，长债收益率一走高，市场把这笔遥远的未来现金流折算到今天，估值就会明显打折；公用事业虽然现金流稳，但发债借新还旧的利息变贵了，手里的股息在无风险国债面前也显得没那么香。",
    signalToWatch: "十年期国债收益率、生物医药一级市场融资热度、公用事业股息率与国债收益率之差。",
  },
  {
    id: "critical-facilities-to-backup-power",
    fromIndustryId: "healthcare-utilities",
    toIndustryId: "energy-power",
    channel: "医院和水厂断不得电，撑起备用电源刚需",
    physicalLogic: "手术室的无影灯、疫苗冷库和城市供水泵站，哪怕停电几分钟都可能出大事。医院与水务集团升级供电韧性时，会持续采购柴油发电机、工商业储能和园区微电网，并配套签下长期应急燃料与运维合约。",
    signalToWatch: "医院与水厂备用电源招标规模、工商业储能装机量、应急燃料长期保供合约。",
  },
  {
    id: "drug-production-to-equipment-orders",
    fromIndustryId: "healthcare-utilities",
    toIndustryId: "manufacturing-auto-export",
    channel: "重磅药放量扩产，先养肥制药装备和冷链",
    physicalLogic: "重磅生物药一旦获批热销，药企就得抓紧扩建无菌灌装线、冻干机和全程温控冷链。由于医药装备进厂后还得经过漫长的合规验证才能验收记账，设备厂的新签订单通常会比财报收入提前几个季度露头。",
    signalToWatch: "药企新建产线与设备招标、无菌灌装线交付周期、医药冷链装备在手订单。",
  },
  {
    id: "factory-receivables-to-bank-credit",
    fromIndustryId: "manufacturing-auto-export",
    toIndustryId: "banking-financials",
    channel: "出口账期一拉长，银行贸易融资马上收紧",
    physicalLogic: "外贸工厂接单后，常拿出口合同或应收账款去银行办备货贷款和保理。一旦海外买家延迟提货、把付款账期越拖越长，工厂回款变慢，银行就会调低应收账款的质押放款比例，同时悄悄上调坏账拨备。",
    signalToWatch: "制造业出口新订单指数、企业应收账款周转天数、银行贸易融资逾期率。",
  },
  {
    id: "platform-fulfillment-to-retail",
    fromIndustryId: "internet-software-cloud",
    toIndustryId: "consumer-retail",
    channel: "平台把仓库搬到家门口，改写零售周转与成本",
    physicalLogic: "电商与本地生活平台把爆款提前铺进离消费者最近的前置仓，靠算法随时调拨补货。送达速度越快，消费者越爱复购；但要是畅销货算错了、滞销品散落在各地分仓里，零售商的压货和单票履约成本反而会被一起抬高。",
    signalToWatch: "当日达与次日达覆盖率、平台单均履约成本、商家库存周转天数。",
  },
];

export function getInterlocksForIndustry(industryId: IndustryId): {
  incoming: IndustryInterlockEdge[];
  outgoing: IndustryInterlockEdge[];
} {
  return {
    incoming: INDUSTRY_INTERLOCKS.filter((edge) => edge.toIndustryId === industryId),
    outgoing: INDUSTRY_INTERLOCKS.filter((edge) => edge.fromIndustryId === industryId),
  };
}
