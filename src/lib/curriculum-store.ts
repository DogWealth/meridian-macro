import fs from "fs/promises";
import path from "path";
import type {
  DailyBriefing,
  PrimerChapter,
  PrimerInlineTerm,
  PrimerSectionBlock,
  PrimerTopicId,
  StorageMode,
} from "./types";
import { listBriefings } from "./briefings-store";
import { getStorageMode } from "./inbox-store";

export type CurriculumModuleId =
  | "mod-micro-incentives"
  | "mod-inflation-real-rates"
  | "mod-central-bank-credit"
  | "mod-fiscal-bond-pricing"
  | "mod-fx-balance-of-payments"
  | "mod-valuation-cycle-mismatch";

export interface CurriculumModuleSpec {
  id: CurriculumModuleId;
  order: number;
  code: string;
  title: string;
  englishTitle: string;
  coreQuestion: string;
  prerequisites: CurriculumModuleId[];
  relatedTopicIds: PrimerTopicId[];
}

export interface CurriculumTransferQuestion {
  id: string;
  contextLabel: string;
  scenario: string;
  prompt: string;
  hint: string;
  referenceAnswer: string;
  keyPrinciple: string;
}

export interface CurriculumCounterexample {
  title: string;
  commonClaim: string;
  whyItFails: string;
  boundaryCondition: string;
}

export interface CurriculumHistoricalAnchor {
  era: string;
  title: string;
  whatHappened: string;
  mechanismLesson: string;
  modernTakeaway: string;
}

export interface FrozenEvidenceItem {
  id: string;
  text: string;
  metric?: string;
  source?: string;
  url?: string;
  period?: string;
}

export interface AttachedBriefingCase {
  briefingId: string;
  editionDate: string;
  headline: string;
  caseNote?: string;
  evidenceSnapshot?: FrozenEvidenceItem[];
}

export interface StandingCurriculumChapter {
  chapterKey: string;
  moduleId: CurriculumModuleId;
  orderInModule: number;
  chapterNumber: string;
  title: string;
  subtitle: string;
  readingMinutes: number;
  prerequisites: string[];
  status: "published" | "planned";
  corePuzzle: string;
  coreThesis: string;
  learningGoals: string[];
  prerequisiteBlocks?: PrimerChapter["prerequisiteBlocks"];
  sections: PrimerSectionBlock[];
  transferQuestion: CurriculumTransferQuestion;
  delayedTransferQuestion?: CurriculumTransferQuestion;
  counterexample: CurriculumCounterexample;
  historicalAnchor: CurriculumHistoricalAnchor;
  terms: PrimerInlineTerm[];
  attachedCases: AttachedBriefingCase[];
  relatedTrackRecordId?: string;
  source: "builtin" | "briefing_sync" | "manual";
  updatedAt: string;
}

export interface CurriculumDataset {
  modules: CurriculumModuleSpec[];
  chapters: StandingCurriculumChapter[];
  stats: {
    totalModules: number;
    publishedChapters: number;
    syncedBriefingCases: number;
    totalTerms: number;
  };
  storageMode: StorageMode;
}

export const CURRICULUM_MODULES: CurriculumModuleSpec[] = [
  {
    id: "mod-micro-incentives",
    order: 1,
    code: "M1",
    title: "微观供需弹性与激励",
    englishTitle: "Micro Elasticity & Incentives",
    coreQuestion: "价格变化怎样重塑供给与需求，为什么有些涨价一闪而过、有些却极具粘性？",
    prerequisites: [],
    relatedTopicIds: ["industry-earnings"],
  },
  {
    id: "mod-inflation-real-rates",
    order: 2,
    code: "M2",
    title: "通胀与实际利率",
    englishTitle: "Inflation & Real Interest Rates",
    coreQuestion: "名义利率背后的通胀补偿与真实资金成本如何拆分，同比基数如何制造错觉？",
    prerequisites: ["mod-micro-incentives"],
    relatedTopicIds: ["inflation-policy"],
  },
  {
    id: "mod-central-bank-credit",
    order: 3,
    code: "M3",
    title: "央行准备金与信用创造",
    englishTitle: "Central Bank Reserves & Credit",
    coreQuestion: "央行投放基础货币怎样经过商业银行资产负债表，何时传导至实体、何时卡在半路？",
    prerequisites: ["mod-inflation-real-rates"],
    relatedTopicIds: ["growth-credit"],
  },
  {
    id: "mod-fiscal-bond-pricing",
    order: 4,
    code: "M4",
    title: "财政赤字与利率定价",
    englishTitle: "Fiscal Deficits & Bond Pricing",
    coreQuestion: "财政发债扩张何时推高期限溢价、挤出私人投资，何时又托底名义增长？",
    prerequisites: ["mod-central-bank-credit"],
    relatedTopicIds: [],
  },
  {
    id: "mod-fx-balance-of-payments",
    order: 5,
    code: "M5",
    title: "国际收支与汇率传导",
    englishTitle: "Balance of Payments & FX",
    coreQuestion: "利差、贸易顺差与跨境套息怎样联动汇率和全球风险资产流动性？",
    prerequisites: ["mod-fiscal-bond-pricing"],
    relatedTopicIds: ["fx-crossborder"],
  },
  {
    id: "mod-valuation-cycle-mismatch",
    order: 6,
    code: "M6",
    title: "资产估值与周期错配",
    englishTitle: "Valuation & Cycle Mismatch",
    coreQuestion: "折现率、现金流预期与信用周期怎样决定股债相关性与风格轮动？",
    prerequisites: ["mod-inflation-real-rates", "mod-fx-balance-of-payments"],
    relatedTopicIds: ["rates-valuation", "market-microstructure"],
  },
];

const BUILTIN_CHAPTERS: StandingCurriculumChapter[] = [
  {
    chapterKey: "financial-basics-five-pillars",
    moduleId: "mod-micro-incentives",
    orderInModule: 1,
    chapterNumber: "M1.0",
    title: "读懂宏观前必须知道的 5 个金融底盘",
    subtitle: "用一张借条、两本银行账和一篮子商品，理清债券、货币、购买力、股票与汇率",
    readingMinutes: 9,
    prerequisites: [],
    status: "published",
    corePuzzle:
      "早间新闻里常常挤着好几条看似打架的消息：利率涨了、旧债跌了、银行准备金多了、本币却在走弱。同一天里发生的这些变化，背后究竟是哪一笔钱、哪一本账在动？",
    coreThesis:
      "看懂宏观市场，先分清三对底账：今天的价格与未来的付款、央行的钱与银行的存款、账面回报与真实购买力。再结合贴现率、跨币种利差和换汇结果，就能顺着同一条主线读懂股债汇新闻。",
    learningGoals: [
      "从固定还款出发，看懂债券价格与到期收益率为何反向变动，并用同一套折现思路理解股票估值",
      "分清央行发行的现金、银行准备金与居民存款，说清一笔新贷款如何在两本账上落地",
      "会算扣除通胀后的实际回报与换回本币后的跨境收益，明白资金为何未必一味流向高息货币",
    ],
    prerequisiteBlocks: [
      {
        title: "看百分比，先认清基数",
        plainExplanation: "涨跌幅等于变动金额除以原来的基数。连续涨跌时，每一步的基数都在跟着变，不能直接加减抵消。",
        lifeExample: "100 元先涨 10% 变成 110 元，再跌 10% 只剩 99 元，并不是回到原点。",
      },
      {
        title: "把钱的到账时间写清楚",
        plainExplanation: "现金流记录的是“什么时候、进出多少钱”。今天掏出去的买价，和未来陆续收回的钱，是两笔不同时点的账。",
        lifeExample: "今天花 95 元买一张一年后兑付 100 元的券：掏出的 95 元是价格，一年后到账的 100 元是未来现金流。",
      },
      {
        title: "同一笔钱，在两边账上身份相反",
        plainExplanation: "合同里别人欠你的钱，在你的账上是资产，在对方账上就是负债。看银行体系的账，先问清楚“谁欠谁”。",
        lifeExample: "朋友向你借了 100 元：你手里多了一笔 100 元的债权，朋友账上则多了一笔 100 元的债务。",
      },
    ],
    sections: [
      {
        id: "m1-0-sec-bond-price",
        numberLabel: "§1",
        title: "为什么固定还款的债券，价格和收益率总是反着走？",
        plainAnalogy: {
          title: "同一张兑换券，买贵了就赚得少",
          story: "两个人各买了一张一年后能兑 100 元的券：小周花 95 元拿下，小林只花了 90 元。到期那天两人都领回 100 元，花得少的小林，无论赚到的金额还是收益率都更高。",
          bridgeToFormal: "兑换券今天的买价就是债券价格，到期领回的 100 元就是未来现金流。只要未来还款的金额和日期写死了，你今天买得越贵，倒算出来的到期收益率就越低。",
        },
        summaryLine: "对固定现金流的债券来说，价格与到期收益率天生反着走：市场要求更高回报时，旧债只能靠降价来把收益率抬上去。",
        paragraphs: [
          "买债券，本质上是把钱借给发行人。票息是白纸黑字写好的利息，而到期收益率是用今天的成交价和未来合同付款倒算出来的年化回报——财经新闻里常说的国债收益率，指的正是后者。",
          "先拿最简单的零息债券来说：一年后只还 100 元，中间不付息。如果新买家在同等风险下别处能赚 5%，他今天最多只愿出约 95.24 元买这张券；要是市场要求的回报升到 10%，他愿出的买价就会跌到约 90.91 元。至于按期付息的普通固息债，原理完全一样，只是把每一笔票息和到期本金分别折回今天，再加总起来。",
        ],
        formulaBlock: {
          title: "一年期零息债券的定价与到期收益率",
          formula: String.raw`P_0=\frac{F}{1+y}, \qquad y=\frac{F}{P_0}-1`,
          variableNotes: [
            { symbol: "P_0", meaning: "今天买入这张债券的价格。" },
            { symbol: "F", meaning: "一年后按合同收到的金额。" },
            { symbol: "y", meaning: "根据当前买入价与约定付款倒算出的到期收益率。" },
          ],
          boundaryNote: "反向变动针对的是同一组固定的合同现金流；如果债券带有浮动票息、提前赎回条款，或者出现违约风险，市场定价和实际回报还会受额外因素左右。",
        },
        workedExample: {
          title: "同一笔 100 元付款，两种市场报价",
          setup: "课堂假设：债券一年后兑付 100 元，期间无票息、税费及违约风险。",
          rows: [
            {
              scenario: "市场要求 5%",
              inputs: "100 ÷ 1.05",
              result: "今天值 95.24 元",
              takeaway: "花约 95.24 元，到期收回 100 元，隐含回报约 5%。",
            },
            {
              scenario: "市场要求 10%",
              inputs: "100 ÷ 1.10",
              result: "今天值 90.91 元",
              takeaway: "只有买入价跌得够便宜，同一笔 100 元付款才能凑出约 10% 的回报。",
            },
          ],
          conclusion: "旧债的合同付款纹丝不动，市场只能靠压低现价，把新买家的到期收益率顶上去。",
        },
        comparisonTable: {
          title: "三个最容易混为一谈的债券数字",
          columns: ["概念", "它回答什么", "市场利率变动时"],
          rows: [
            ["票息", "合同规定每期付多少利息？", "普通固定利率债券的票息自始至终不变。"],
            ["价格", "今天在市场上买它要花多少钱？", "其他条件不变时，同类市场利率一升，旧债价格就跌。"],
            ["到期收益率", "按现价买入并拿满全程，年化回报是多少？", "现金流固定时，价格越低，算出来的收益率越高。"],
          ],
        },
        keyTakeaway: "以后看到“债市大跌”，脑中立刻切到两面看：手里的旧债价格在跌，但对应的到期收益率正在往上走。",
      },
      {
        id: "m1-0-sec-two-bank-ledgers",
        numberLabel: "§2",
        title: "央行怎样管基础货币，商业银行又怎样创造存款？",
        plainAnalogy: {
          title: "一笔跨行转账，背后动了两本账",
          story: "你向甲银行贷款 1,000 元买电脑，甲银行先把 1,000 元记到你的账户里。等你把钱转给在乙银行开户的商家，商家的账户多了存款，甲、乙两家银行之间还得把这笔欠款结清。",
          bridgeToFormal: "你和商家手机上看到的余额，是商业银行的存款账；而甲、乙两家银行之间，靠各自存在央行的准备金账户完成最终清算。",
        },
        summaryLine: "央行发行现金和银行准备金，商业银行则通过放贷创造存款——每放出一笔新贷款，账上便同步多出一笔贷款资产和一笔存款负债。",
        paragraphs: [
          "央行直接发行的流通现金，加上商业银行存在央行的准备金，合起来叫基础货币。但我们平时在手机上能查到、买东西能直接刷掉的余额，绝大多数并不是基础货币，而是商业银行欠我们的存款。",
          "当商业银行批出一笔新贷款并打进借款人账户时，存款就在记账那一刻同步产生。等这笔钱转去另一家银行，放贷行就得动用准备金完成跨行结算。银行到底愿不愿、能不能持续放贷，背后还要看资金成本、自有资本、借款人还款能力以及实体信贷需求。",
        ],
        formulaBlock: {
          title: "基础货币与新发放贷款的初始分录",
          formula: String.raw`\begin{aligned}
            B &= C + R \\
            \Delta L &= \Delta D \quad \text{（新贷款记入借款人账户时）}
          \end{aligned}`,
          variableNotes: [
            { symbol: "B", meaning: "基础货币。" },
            { symbol: "C", meaning: "公众手里持有的流通现金（此处将银行库存现金归入准备金口径）。" },
            { symbol: "R", meaning: "商业银行持有的准备金，包含银行在央行的余额与库存现金。" },
            { symbol: String.raw`\Delta L`, meaning: "银行新发放并入账的贷款金额。" },
            { symbol: String.raw`\Delta D`, meaning: "发放这笔贷款时，同步记入客户账户的新增存款。" },
          ],
          boundaryNote: "第二行刻画的是单笔贷款入账那一瞬间的变化；放眼整个银行体系，存款总量还会随还贷、买卖金融资产等因素增减。",
        },
        workedExample: {
          title: "追踪 1,000 元贷款在两本账上的去向",
          setup: "课堂假设：银行将消费贷款直接打入借款人账户，借款人随即向另一家银行的商户全额付款。",
          rows: [
            {
              scenario: "贷款到账",
              inputs: "新增贷款 1,000 元",
              result: "银行贷款资产和客户存款各增 1,000 元",
              takeaway: "借款人手里多了 1,000 元可花的存款，同时也背上 1,000 元债务。",
            },
            {
              scenario: "跨行支付",
              inputs: "借款人向商户转账 1,000 元",
              result: "存款从借款人转到商户，银行间以准备金结算",
              takeaway: "这笔支付没有改变全系统的存款和准备金总量，只是各自换了主人。",
            },
          ],
          conclusion: "新贷款负责创造存款，跨行支付再调动准备金；看央行新闻时，把这两条线分开追踪才不会混作一谈。",
        },
        comparisonTable: {
          title: "三种常见余额，分别由谁记账、谁在用",
          columns: ["项目", "谁发行或记账", "主要用途"],
          rows: [
            ["流通中的现金", "央行", "居民和企业可以直接持有并当面支付。"],
            ["银行在央行的准备金余额", "央行", "商业银行用于跨行清算和调剂流动性。"],
            ["银行存款", "商业银行", "企业和家庭日常转账、消费的主力资金，银行放贷是其重要来源。"],
          ],
        },
        keyTakeaway: "看到央行向体系投放准备金时，别急着下结论——紧接着要看企业和居民的贷款、存款与真实支出有没有跟着动起来。",
      },
      {
        id: "m1-0-sec-real-value-fx",
        numberLabel: "§3",
        title: "把收益算明白：购买力、股票现值与汇率三笔账",
        plainAnalogy: {
          title: "同样一笔收入，揣回口袋真能买多少？",
          story: "一家小店答应明年分给你 105 元。你会先掂量：明年的 105 元还能买多少东西？为了等这一年，今天出多少钱买下这份收益才划算？如果店家付的是外币，你还得盘算到期换回本币能剩多少。",
          bridgeToFormal: "算真实购买力要扣掉通胀，算今天值多少钱要用贴现率折现，比拼跨境收益则必须先把两边换算成同一种货币。",
        },
        summaryLine: "账面收益要用物价校准，股票估值要同时看未来现金流和贴现率，外币投资则必须算上最终换汇的盈亏。",
        paragraphs: [
          "账户里的 100 元一年后变成 105 元，账面上的名义回报是 5%。但如果当初 100 元能买的一篮子日用品，现在涨到了 102 元，你的真实购买力其实只增加了约 2.94%——这才是扣除通胀后的实际回报。",
          "买股票，买的是公司的一份所有权，它的内在价值来自股东未来有望拿到手的现金流。哪怕一家公司眼下不分红，留下来继续经营的利润，最终也是为了支撑未来的分红或回购。贴现率就是投资者为“等待时间”和“承担风险”开出的回报门槛：未来现金流预期不变时，门槛抬得越高，大家今天愿意给的买价就越低。",
          "外币利率升高时，确实常常吸引资金涌入该币种；但持有外币最终赚还是亏，还得看汇率走势与风险补偿。如果到期时外币贬值幅度太大，换回本币连多赚的利息都可能倒贴进去。因此，政策预期、汇率变动和避险情绪，随时都能扭转资金的流向。",
        ],
        formulaBlock: {
          title: "购买力、现值与本币回报的计算",
          formula: String.raw`\begin{aligned}
            r_{\mathrm{real}} &= \frac{1+r_{\mathrm{nom}}}{1+\pi}-1 \\
            V_0 &= \sum_{t=1}^{T}\frac{\mathbb{E}_0[\mathrm{CF}_t]}{(1+k)^t} \\
            r_{\mathrm{home}} &= (1+i_{\mathrm{for}})\frac{S_1}{S_0}-1
          \end{aligned}`,
          variableNotes: [
            { symbol: String.raw`r_{\mathrm{real}},\ r_{\mathrm{nom}}`, meaning: "同一期间扣除物价变化后的实际回报，与直接按金额计算的名义回报。" },
            { symbol: String.raw`\pi`, meaning: "同一期间一篮子商品的价格涨幅。" },
            { symbol: String.raw`V_0,\ \mathbb{E}_0[\mathrm{CF}_t]`, meaning: "今天的估值，以及站在今天对第 t 期股东现金流的预期。" },
            { symbol: "k, T", meaning: "每期贴现率与最后一期期限；若公司在预测期后继续经营，最后一期需计入剩余价值。" },
            { symbol: String.raw`r_{\mathrm{home}},\ i_{\mathrm{for}}`, meaning: "换回本币后的最终回报，以及同一期间的外币存款利率。" },
            { symbol: "S_0, S_1", meaning: "期初和到期时，每单位外币能兑换的本币金额。" },
          ],
          boundaryNote: "估值算式以固定贴现率做简化演示；汇率算式假设未做汇率对冲，也未扣除税费与交易成本。",
        },
        workedExample: {
          title: "围绕 100 元，算清三笔容易混淆的账",
          setup: "以下为三组独立的课堂情景，分别演示 100 元本金的购买力、105 元未来现金流的现值，以及一笔外币存款换回本币后的回报。",
          rows: [
            {
              scenario: "存款购买力",
              inputs: "名义回报 5%，通胀 2%",
              result: "1.05 ÷ 1.02 − 1 ≈ 2.94%",
              takeaway: "账面增幅高于真实购买力增幅。",
            },
            {
              scenario: "一年后股东只收到 105 元",
              inputs: "贴现率从 5% 升到 10%",
              result: "现值从 100 元降到 95.45 元",
              takeaway: "未来收款预期没变，但市场要求的回报门槛抬高，今天愿意给的买价随之缩水。",
            },
            {
              scenario: "外币存款换回本币",
              inputs: "外币利率 5%，本币利率 2%，每单位外币由 7 元跌至 6.72 元",
              result: "1.05 × 6.72 ÷ 7 − 1 = 0.8%",
              takeaway: "虽然外币利息更高，但汇兑损失吃掉了利差，换回本币反而不如直接存本币。",
            },
          ],
          conclusion: "动笔比较收益前，先明确你比的是购买力、今日现值，还是换回本币后的最终到手价，再去找对应的物价、贴现率或汇率。",
        },
        comparisonTable: {
          title: "面对三类财经新闻，先追问哪两个数字在动",
          columns: ["你关心的事", "要对照的变量", "常见结果"],
          rows: [
            ["存款到底多赚了多少购买力", "名义回报与同期通胀", "只要通胀跑赢名义回报，存钱的真实购买力反而缩水。"],
            ["某只股票为什么突然重估", "未来股东现金流与贴现率", "即便贴现率走高，更强劲的盈利预期照样可能撑起股价。"],
            ["资金为什么流向另一种货币", "利差、汇率预期与风险", "如果市场担心汇率贬值，高息货币照样会失去吸引力。"],
          ],
        },
        keyTakeaway: "比较任何两笔收益前，先统一币种、时间和购买力口径；拆解资产涨跌时，永远同时盯住未来现金流与贴现率两端。",
      },
    ],
    transferQuestion: {
      id: "tq-m1-0-fixed-bond-and-store",
      contextLabel: "换素材迁移题 · 债券与股票",
      scenario: "一张一年期短债到期确定兑付 100 元；一家小店的股票也预计一年后一次性向股东支付 100 元。此时市场对两者要求的回报率同时从 4% 升到 6%，但小店客流大涨，预计一年后能多拿出 10 元。",
      prompt: "短债和小店股票的估值一定会跟着一起跌吗？试着分别算一算。",
      hint: "先把两者的原现值都写成 100 ÷ 1.04，再分别代入新的预期付款额和 6% 的贴现率。",
      referenceAnswer: "两者的旧现值都约为 96.15 元。变化后，短债现值降为 100 ÷ 1.06，约 94.34 元；小店股票现值变为 110 ÷ 1.06，约 103.77 元，不跌反涨——因为现金流预期上调的拉动力，盖过了贴现率抬升的压力。",
      keyPrinciple: "固定还款的债券，收益率一升价格必跌；但股票的未来现金流也会变，必须把分子和分母两股力量合在一起算。",
    },
    delayedTransferQuestion: {
      id: "dtq-m1-0-foreign-deposit",
      contextLabel: "隔周换素材复答 · 两种货币的存款",
      scenario: "假设一年期本币存款利率为 2%，外币存款利率为 6%。一年后，每单位外币可兑换的本币减少 5%，同期本国物价上涨 3%。",
      prompt: "两种存款换算成本币各赚多少？一年后各自能买到的东西变多了吗？",
      hint: "先算出换回本币后的名义收益，再除以本国物价变动倍数 1.03。",
      referenceAnswer: "本币存款名义赚 2%，实际回报约为 1.02 ÷ 1.03 − 1 = −0.97%；外币存款换回本币名义赚 1.06 × 0.95 − 1 = 0.7%，实际回报约为 1.007 ÷ 1.03 − 1 = −2.23%。两种方案的本国购买力都缩水了。",
      keyPrinciple: "跨币种比收益，先统一换算成同一种货币，再拿同一篮子商品去量真实购买力。",
    },
    counterexample: {
      title: "利息更高的货币，资金就一定会往里流吗？",
      commonClaim: "哪种货币的利率给得高，投资者就会一直买哪种货币。",
      whyItFails: "如果市场担心高息货币会贬值，或者汇率波动太剧烈，多赚的那点利息很可能连汇兑亏损和风险成本都盖不住。",
      boundaryCondition: "在期限、信用风险和交易条件相近的前提下，仍要比较预期贬值幅度或实际锁汇成本会不会把利差吃掉。",
    },
    historicalAnchor: {
      era: "2022 年 · 美国加息",
      title: "美联储连续加息，旧债价格承压但合同付款不变",
      whatHappened: "2022 年美国通胀高企，美联储连续大幅加息。长期美国国债的市场收益率随之走高，许多此前发行的固定利率旧债价格明显下跌。",
      mechanismLesson: "新买家在市场上能找到更高回报，手里的旧债只能靠降价才能卖出去；但旧债合同里写好的票息和到期本金，本身并未改变。",
      modernTakeaway: "看利率新闻时，先分清二级市场的报价波动与合同写死的现金流，再顺藤摸瓜去看它对股票估值和汇率的传导。",
    },
    terms: [
      {
        id: "term-yield-to-maturity",
        term: "到期收益率",
        englishTerm: "Yield to Maturity",
        shortDefinition: "把债券未来按约支付的利息和本金折回今天、使其总和恰好等于当前市价的年化利率。",
      },
      {
        id: "term-monetary-base",
        term: "基础货币",
        englishTerm: "Monetary Base",
        shortDefinition: "央行直接发行的货币，主要由流通中的现金与商业银行准备金构成。",
      },
      {
        id: "term-bank-reserves",
        term: "银行准备金",
        englishTerm: "Bank Reserves",
        shortDefinition: "商业银行持有的库存现金以及存放在央行的余额，其中央行余额主要用于银行间清算。",
      },
      {
        id: "term-real-return",
        term: "实际回报",
        englishTerm: "Real Return",
        shortDefinition: "扣除物价变动后的投资收益率，用来衡量一笔钱实际多买到了多少商品。",
      },
      {
        id: "term-discount-rate",
        term: "贴现率",
        englishTerm: "Discount Rate",
        shortDefinition: "把未来现金流折算成今天价值时所用的利率，体现了等待时间与承担风险的回报要求。",
        aliases: ["折现率"],
      },
      {
        id: "term-interest-rate-differential",
        term: "利差",
        englishTerm: "Interest Rate Differential",
        shortDefinition: "两种利率之间的差值。衡量跨境投资回报时，还必须一并考虑汇率变动、风险与交易成本。",
      },
    ],
    attachedCases: [],
    source: "builtin",
    updatedAt: "2026-11-29T00:00:00.000Z",
  },
  {
    chapterKey: "supply-demand-elasticity-incentives",
    moduleId: "mod-micro-incentives",
    orderInModule: 2,
    chapterNumber: "M1.1",
    title: "同样是涨价，为什么有的商品一涨就卖不动，有的却越涨越抢？",
    subtitle: "顺着替代品、扩产速度与成本转嫁三条线，看清一次涨价会不会演变成持续通胀",
    readingMinutes: 8,
    prerequisites: ["financial-basics-five-pillars"],
    status: "published",
    corePuzzle: "演出票一提价，观众扭头就换别的消遣；可另一些商品刚涨价，店门口反而排起长队。这两种截然相反的画面，能用同一套供需框架讲清楚吗？",
    coreThesis: "弹性衡量的是价格变动能撬动多大的数量反应。涨价时大家反而抢购，往往不是因为爱买贵的，而是需求本身突然爆发或买家担心以后更贵；至于涨价会延续多久，则取决于供给能多快补上、企业又能把多少成本转嫁到售价里。",
    learningGoals: [
      "用百分比变动测算需求与供给的价格弹性，分清“沿曲线移动”和“整条曲线移动”",
      "对照短期产能上限与长期扩产能力，识别一次供给冲击何时有望退潮",
      "厘清定价权、成本转嫁与持续通胀的边界，学会用量、价与成本线索互相印证",
    ],
    prerequisiteBlocks: [
      {
        title: "替代品越多，买家越有底气说不",
        plainExplanation: "同一种需求往往能用不同商品满足。手头的替代选项越多，某一家贸然涨价时，顾客就越容易转身离开。",
        lifeExample: "常买的面包突然涨价，你大可以改买馒头，或者直接换一家面包店。",
      },
      {
        title: "价格和成交量必须放在一起看",
        plainExplanation: "成交结果由买卖双方共同拉扯出来。如果看到价格和销量一起往上涨，先别急着下结论，要问是不是买的人变多了，或者原来的买家比平时更急着买。",
        lifeExample: "寒潮来临前暖风机涨价，店里反而卖得更多——不是涨价招来了顾客，而是更多家庭在同一天突然需要取暖。",
      },
      {
        title: "涨一次价和月月涨价，是两回事",
        plainExplanation: "价格水平说的是“现在有多贵”，通胀率看的是“这一期比上一期又贵了多少”。就算价格停在高位不动，当期涨幅也会回落到零。",
        lifeExample: "饭团从 10 元涨到 11 元后连着三个月不再调价：第一个月涨了 10%，后三个月的环比涨幅就都是 0%。",
      },
    ],
    sections: [
      {
        id: "m1-1-sec-demand-elasticity",
        numberLabel: "§1",
        title: "同样涨价 10%，顾客会流失多少？",
        plainAnalogy: {
          title: "周五的电影票，与当晚必吃的药",
          story: "周五晚上的电影票涨了价，你可以改到周二看，也可以干脆在家刷片。但医生开的药当晚就得吃，附近又没有替代品，就算贵了一点，你大概率还是会买。",
          bridgeToFormal: "放弃购买或寻找替代品的难易程度，决定了涨价后销量会掉多少。把购买量的变动百分比除以价格变动百分比，就得到了需求价格弹性。",
        },
        summaryLine: "替代品越多、购买越能往后拖，顾客通常对涨价越敏感。",
        paragraphs: [
          "想单独测出涨价本身有多大影响，前提是尽量让其他条件保持不变。好比某家影院独自提高票价，观众转头就有大把去处；但若是急用的必需品，买家短期内几乎只能照单全收。比较敏感程度时，通常看需求弹性的绝对值——超过 1 意味着销量的相对变动幅度比涨价幅度还大。",
          "可要是消费者突然听说下周要断货，大家在同样价格下也愿意多买，整条需求曲线就会向右移动。这时市场上就会出现价格和成交量齐涨的画面——单凭两天的成交记录，根本没法直接推算出涨价本身吓跑了多少人。",
        ],
        formulaBlock: {
          title: "需求的弧价格弹性（以两点的均值为基数）",
          formula: String.raw`\begin{aligned}
            \varepsilon_d &= \frac{\Delta Q_d/\overline{Q}_d}{\Delta P/\overline{P}} \\
            \overline{Q}_d &= \frac{Q_{d,1}+Q_{d,0}}{2}, \qquad
            \overline{P}=\frac{P_1+P_0}{2}
          \end{aligned}`,
          variableNotes: [
            { symbol: String.raw`\varepsilon_d`, meaning: "需求价格弹性。沿着向下倾斜的常见需求曲线计算时通常为负，比敏感度习惯看绝对值。" },
            { symbol: String.raw`\Delta Q_d,\ \overline{Q}_d`, meaning: "两点需求量之差与平均需求量。" },
            { symbol: String.raw`\Delta P,\ \overline{P}`, meaning: "两点价格之差与平均价格。" },
          ],
          boundaryNote: "沿着同一条需求曲线测算时，默认收入、偏好、替代品价格和未来价格预期等条件保持不变。",
        },
        workedExample: {
          title: "同样从 20 元涨到 22 元，销量反应天差地别",
          setup: "课堂假设：两种商品原先各卖 100 件，各自市场只调整该商品自身售价，两点价格均值为 21 元。",
          rows: [
            {
              scenario: "替代多的娱乐消费",
              inputs: "销量从 100 件降到 80 件",
              result: "（−20 ÷ 90）÷（2 ÷ 21）≈ −2.33",
              takeaway: "需求量的相对降幅远大于涨价幅度，顾客对价格很敏感。",
            },
            {
              scenario: "短期难以替代的必需品",
              inputs: "销量从 100 件降到 98 件",
              result: "（−2 ÷ 99）÷（2 ÷ 21）≈ −0.21",
              takeaway: "销量只小幅回落，顾客短期内很难减少购买。",
            },
          ],
          conclusion: "同样的涨价幅度，落在不同商品上会换来截然不同的销量反应；估算时一定要先看替代品和购买紧迫度。",
        },
        comparisonTable: {
          title: "涨价后少买，与涨价时仍在抢购的区别",
          columns: ["观察情景", "机制", "价格与数量"],
          rows: [
            ["商家单独提价，其他条件不变", "买家沿着原有需求曲线缩减购买量", "价格上升，需求量下降。"],
            ["断货预期促使买家提前囤货", "整条需求曲线右移，同价下愿买更多", "供给未同步跟上时价格走高；只要还能多供货，成交量也会一起增长。"],
          ],
        },
        keyTakeaway: "遇到“越涨越抢”别先质疑供需规律，先查断货预期、收入或偏好有没有推动需求整体上移，再去判断顾客对涨价本身有多敏感。",
      },
      {
        id: "m1-1-sec-supply-rigidity",
        numberLabel: "§2",
        title: "为什么今天加价也买不到，几个月后却能陆续补货？",
        plainAnalogy: {
          title: "晚高峰只剩一盘面包的面包店",
          story: "晚高峰柜台里只剩最后一盘面包，顾客再肯加价，老板当天也来不及现烤几盘。可要是连着几个月订单都这么旺，店里就能安排加班、添置新烤箱，甚至扩租店面。",
          bridgeToFormal: "同样一轮涨价，短期内先撞上当班产能上限，过一阵才会撬动真正扩产。留出的调整时间越长，供给量通常越有余地跟着价格往上走。",
        },
        summaryLine: "招人、添设备和走审批都需要时间；短期产能顶到天花板时，多出来的需求往往先砸在价格上。",
        paragraphs: [
          "供给价格弹性衡量的是：价格每涨一点，卖家能多供出多少货。放在今天，现有库存、机器数量和人手卡死了产出上限；可把时间拉长，企业就能扩建产线、改良工艺，高利润还会把新卖家吸引进场。",
          "如果眼前的短缺只是临时受阻，一旦补货顺畅，涨价压力就会慢慢退去。可要是缺土地、缺能源、审批周期漫长，或者连扩产用的原料设备本身也在涨价，供给就可能长期跟不上节奏。何况企业也得先相信高价能撑住一阵，才敢掏真金白银投产能。",
        ],
        formulaBlock: {
          title: "给定调整期限的供给弧价格弹性",
          formula: String.raw`\varepsilon_{s,h}=\frac{\Delta Q_{s,h}/\overline{Q}_{s,h}}{\Delta P/\overline{P}}`,
          variableNotes: [
            { symbol: String.raw`\varepsilon_{s,h}`, meaning: "给定调整时长 h 下的供给价格弹性。" },
            { symbol: String.raw`\Delta Q_{s,h},\ \overline{Q}_{s,h}`, meaning: "在该调整期限内，两个价格对应的供给量之差及其均值。" },
            { symbol: String.raw`\Delta P,\ \overline{P}`, meaning: "两点价格之差与平均价格。" },
          ],
          boundaryNote: "这里对比的是同一次涨价在两个不同调整期限里激发的产量反应，默认投入品价格等外部条件保持不变。",
        },
        workedExample: {
          title: "同一次涨价，一周后与一年后的产量对比",
          setup: "课堂假设：商品单价从 10 元涨到 11 元，原先每周供应 100 件，两点价格均值为 10.50 元。",
          rows: [
            {
              scenario: "调整一周",
              inputs: "只能加班，周供给增至 102 件",
              result: "（2 ÷ 101）÷（1 ÷ 10.50）≈ 0.21",
              takeaway: "既有设备本就满负荷，短期涨价只能挤出少量增产。",
            },
            {
              scenario: "调整一年",
              inputs: "添置设备后，周供给增至 120 件",
              result: "（20 ÷ 110）÷（1 ÷ 10.50）≈ 1.91",
              takeaway: "留出扩产时间后，同样的涨价能撬动明显更多的供给。",
            },
          ],
          conclusion: "看到商品短缺，别只盯着涨幅惊呼，紧接着去问：添设备、招熟手或恢复物流各自需要多长时间？",
        },
        comparisonTable: {
          title: "短期靠挖潜补货，长期靠扩建产能",
          columns: ["期限", "企业能做什么", "新闻中可观察的信号"],
          rows: [
            ["几天到几周", "动用库存、排加班、调整发货优先级", "库存天数、交付排队时长、缺货率。"],
            ["几个月到数年", "添置设备、培训人手、引入新供应商", "新产能投产进度、招工难易、关键原料与审批周期。"],
          ],
        },
        keyTakeaway: "供给补上的快慢，决定了一场短缺能撑多久；盯住投产时间表和补货进度，往往比只看眼前的涨价幅度更有用。",
      },
      {
        id: "m1-1-sec-pass-through",
        numberLabel: "§3",
        title: "成本涨了谁买单？从定价权看通胀粘性",
        plainAnalogy: {
          title: "同一张涨价的进货单，摆在两家饭馆面前",
          story: "一条巷子里挤着三家快餐店，谁敢先涨价，熟客扭头就进隔壁。可换成孤零零开在车站里的餐厅，周边没别的去处，进货贵了，老板就更有底气把一部分成本加进菜单里。",
          bridgeToFormal: "顾客越难找到替代选择，商家越有空间把成本抬到售价里还不丢销量。成本转嫁率衡量的，正是单位成本每涨 1 元，最终有多少元落到了售价上。",
        },
        summaryLine: "定价权决定成本能往顾客身上转嫁多少，而接连不断的成本压力与分批调价，决定了通胀会延续多久。",
        paragraphs: [
          "一家公司提价之后还能留住相当多的老客，说明它手里握着较强的定价权。面对上游涨价，企业也不见得立刻明码提价——有时会先自己扛掉一点利润、悄悄调整包装，或者等到合同续期、同行带头后再跟进。替代品多少、竞争多激烈、合同签多久，共同决定了成本转嫁的幅度和快慢。",
          "如果供给冲击只是一锤子买卖，个别品类跳涨后停在高位，接下来环比涨幅自然就会回落。可一旦供给持续受限、成本一轮接一轮往上顶，或者房租、人工这类费用按合同分批重定价，整体价格涨幅就会拖得更久。",
          "因此，判断总体通胀有没有粘性，既要看涨价有没有蔓延到更多品类，也要对照需求韧性、供给修复与合同重定价的时间表。单个商品需求弹性低，顶多说明它自己好涨价，单靠这一点推不出全社会物价会涨多久。",
        ],
        formulaBlock: {
          title: "单位成本转嫁率与环比通胀率",
          formula: String.raw`\rho=\frac{\Delta p}{\Delta c}, \qquad \pi_t=\frac{I_t}{I_{t-1}}-1`,
          variableNotes: [
            { symbol: String.raw`\rho`, meaning: "单位成本转嫁率，即单位成本每增加 1 元时，由此引发的单位售价涨幅。" },
            { symbol: String.raw`\Delta p,\ \Delta c`, meaning: "可归因于成本变动的单位售价变化，以及同一商品的单位成本变化。" },
            { symbol: String.raw`\pi_t,\ I_t`, meaning: "第 t 期环比通胀率及当期物价指数；分析单品时可用该商品价格作直观示例。" },
          ],
          boundaryNote: "观察到成本和售价齐涨时，仍要剥离同期需求变化、促销等因素的干扰；此外，转嫁率也会随观察期限拉长而改变。",
        },
        workedExample: {
          title: "成本上升 2 元，菜单最终涨了多少？",
          setup: "课堂假设：一份盒饭原价 20 元，单位成本从 12 元升至 14 元，其余条件不变。",
          rows: [
            {
              scenario: "第一月提价",
              inputs: "售价从 20 元涨到 21 元",
              result: "转嫁率 1 ÷ 2 = 50%，单品环比 +5%",
              takeaway: "顾客分摊了一半新增单位成本，另一半暂由商家用利润扛住。",
            },
            {
              scenario: "第二月维持售价",
              inputs: "售价维持在 21 元",
              result: "单品环比 0%",
              takeaway: "售价虽然停在高位，但当月已经没有继续涨价。",
            },
            {
              scenario: "第二月继续转嫁",
              inputs: "合同续期后再涨 1 元，售价到 22 元",
              result: "单品环比约 +4.76%，累计转嫁率为 100%",
              takeaway: "同一次成本冲击分两个月消化，月度涨幅也就拖得更久。",
            },
          ],
          conclusion: "观察物价要把“绝对价位”和“每期涨幅”拆成两本账，同时留心周边其他品类有没有同步涨价。",
        },
        comparisonTable: {
          title: "如何分辨短暂涨价与粘性通胀",
          columns: ["情景", "供需与成本", "接下来观察"],
          rows: [
            ["单次短缺，涨价集中在少数品类", "替代消费与补货陆续见效，上游成本止涨", "库存恢复后，月度环比涨幅是否迅速回落。"],
            ["成本接连走高或合同分批重定价", "供给持续偏紧、需求有韧性，多品类陆续提价", "涨价是否扩散，工资、租约和服务价格是否继续上调。"],
          ],
        },
        keyTakeaway: "判断通胀粘性，核心盯住三个问题：谁还在继续涨、凭什么能继续涨，以及供给还要多久才能补齐。",
      },
    ],
    transferQuestion: {
      id: "tq-m1-1-storm-food",
      contextLabel: "换素材迁移题 · 暴雨后的菜市场",
      scenario: "一场暴雨阻断运输两周，本地叶菜涨价 20%，成交量随之下降；高速抢通后，外地菜很快重新进城。与此同时，同城的家政服务依然人手紧缺，几家平台陆续调高了报价。",
      prompt: "两个品类里，哪一个的环比涨幅更有望率先回落？接下来还要观察哪些证据？",
      hint: "把两者的补货速度、替代选择和成本变化拆开对比。",
      referenceAnswer: "叶菜的环比涨幅更有望率先回落，因为运输一恢复，外地菜能迅速补上货源；可以核对到货量、库存和实际成交价。家政服务受限于招人与培训周期，加上工资和平台报价可能分批上调，涨价往往更持久；可以跟踪岗位空缺、工资水平以及服务价格的涨价范围。",
      keyPrinciple: "供给修复的快慢与调价节奏，决定单个品类的涨价会昙花一现还是久拖不散。",
    },
    delayedTransferQuestion: {
      id: "dtq-m1-1-airfare",
      contextLabel: "隔周换素材复答 · 节前机票",
      scenario: "假期前一周，机票均价和成交张数双双走高，不少旅客提前订票；假期过后客流回落，接下来两个月航空公司还将逐步加开航班。",
      prompt: "节前量价同涨，能说明机票越贵乘客越爱买吗？假期后的价格压力又可能怎么变化？",
      hint: "把旅客的出行需求变动，和航空公司能增加的座位供给拆开来看。",
      referenceAnswer: "不能。假期集中出行让更多旅客在同样票价下也愿意买票，是整条需求曲线向右移动；如果把需求固定下来单独提价，还是会有人取消出行或改乘高铁。假期后需求回落，叠加加开航班逐步增加供给，票价压力有望减轻；可以用同航线的座位数、客座率与均价来交叉核对。",
      keyPrinciple: "看到价格与销量同步上涨时，先找推动整条需求或供给曲线移动的外部事件。",
    },
    counterexample: {
      title: "涨价后销量跟着涨，能直接拿来算需求弹性吗？",
      commonClaim: "价格和销量同涨，说明商品越涨价，买家反而越愿意买。",
      whyItFails: "比如一场寒潮突然推高了取暖需求，市场价和成交量可能一块往上走；可只要把这场寒潮固定住，商家再额外提价，依然会让部分顾客放弃购买。",
      boundaryCondition: "要剥离出价格自身的独立影响，必须在收入、偏好、预期和供给条件尽量接近的情形下对比，或找到可识别的纯价格变动。",
    },
    historicalAnchor: {
      era: "2021–2023 年 · 美国二手车与住房服务价格",
      title: "二手车涨得快跌得也快，住房服务通胀却拖了很久",
      whatHappened: "疫情期间芯片短缺打乱了新车生产，大批买家改买二手车，把美国二手车价格一路顶高。后来新车供应改善，二手车涨幅迅速减弱，部分月份甚至转跌；但同期住房服务价格指标的调整却明显滞后。",
      mechanismLesson: "新车重新到店很快缓解了二手车市场的需求压力；而租约通常分批重签，市场上新签租金的变化传到整体住房服务指标需要时间。",
      modernTakeaway: "把不同品类的供给修复节奏与合同重定价时点标在同一张时间表上，才能看清哪些涨价会继续推高总体通胀。",
    },
    terms: [
      {
        id: "term-demand-price-elasticity",
        term: "需求价格弹性",
        englishTerm: "Price Elasticity of Demand",
        shortDefinition: "其他条件不变时，需求量变动百分比除以价格变动百分比，用来衡量买家对涨降价的敏感程度。",
        aliases: ["需求弹性"],
      },
      {
        id: "term-supply-price-elasticity",
        term: "供给价格弹性",
        englishTerm: "Price Elasticity of Supply",
        shortDefinition: "给定调整时间且其他条件不变时，供给量变动百分比除以价格变动百分比。",
        aliases: ["供给弹性"],
      },
      {
        id: "term-pricing-power",
        term: "定价权",
        englishTerm: "Pricing Power",
        shortDefinition: "企业提高售价后，依然能保住相当比例销量与利润的能力。",
      },
      {
        id: "term-cost-pass-through",
        term: "成本转嫁",
        englishTerm: "Cost Pass-Through",
        shortDefinition: "企业通过提高售价，把上游部分新增成本转移给下游顾客。",
      },
      {
        id: "term-sticky-inflation",
        term: "通胀粘性",
        englishTerm: "Inflation Persistence",
        shortDefinition: "物价涨幅在较长时间内居高不下，常源于持续的成本压力、稳健需求或各类价格分批重定价。",
      },
    ],
    attachedCases: [],
    source: "builtin",
    updatedAt: "2026-11-29T00:00:00.000Z",
  },
  {
    chapterKey: "inflation-slowdown-real-rates",
    moduleId: "mod-inflation-real-rates",
    orderInModule: 1,
    chapterNumber: "M2.1",
    title: "通胀同比放缓后，实际利率一定会下行吗？",
    subtitle:
      "拆解“CPI 同比回落等于实际利率下行”的直觉误区：从基数效应、费雪恒等式到央行反应函数",
    readingMinutes: 7,
    prerequisites: ["financial-basics-five-pillars", "supply-demand-elasticity-incentives"],
    status: "published",
    corePuzzle:
      "市场里流传着一句常见口诀：“美国 CPI 同比降下来了，通胀退烧，实际利率肯定要往下走，赶紧买长久期资产。”但翻看真实美债数据（FRED `DFII10`），反直觉的画面反复出现：CPI 同比明明较上月放缓，10 年期实际利率却纹丝不动，甚至反向走高。原因何在？",
    coreThesis:
      "实际利率等于名义利率减去预期通胀补偿。当通胀预期回落快于名义利率，或同比放缓主要源于去年高基数而非当月降温时，实际利率非但不会下行，反而可能被动抬升。",
    learningGoals: [
      "把 CPI 同比变化精确拆成“当月新环比动能”与“去年同月退出窗口的基数效应”两项",
      "用费雪恒等式看懂：为什么“通胀预期掉得比名义利率更快”反而会推高实际利率",
      "学会结合央行反应函数、国债供给与预期差判断 CPI 发布日 DFII10 的真实方向",
    ],
    prerequisiteBlocks: [
      {
        title: "同比和环比，比的对象不一样",
        plainExplanation: "环比是跟上个月比，同比是跟去年同月比。就算物价眼下还在涨，同比涨幅照样可能往下掉。",
        lifeExample: "今年 5 月鸡蛋卖 12 元，4 月是 11 元，去年 5 月是 10 元。同一个价格，算出来环比涨了约 9.1%，同比却涨了 20%。",
      },
      {
        title: "名义利率看账面，实际利率看购买力",
        plainExplanation: "名义利率只算账面金额，实际利率才算真实购买力。估算未来的实际利率时，必须扣除同一期间的预期通胀。",
        lifeExample: "一年期存款利率是 5%，如果大家预计明年物价涨 3%，这笔钱的事前实际利率大约只有 2%。",
      },
      {
        title: "市场预期是另一把隐藏标尺",
        plainExplanation: "数据正式公布前，市场价格往往已经提前消化了一轮猜测。公布后的涨跌，很多时候取决于实际数字比预期高了还是低了。",
        lifeExample: "你心里盘算打车大概要 40 元，打开软件看到 45 元就会嫌贵——哪怕它比昨天的 50 元便宜，还是超出了你今天的预期。",
      },
    ],
    sections: [
      {
        id: "m2-1-sec-base-effect",
        numberLabel: "§1",
        title: "先拆 CPI 同比：真降温，还是去年基数太高？",
        plainAnalogy: {
          title: "滚动记录十二个月的公交账",
          story: "你每个月都会加总最近十二个月的公交花销。这个月新记进来 110 元，刚好把去年那个花了 150 元的月份挤出账本，滚动总账自然就少了 40 元。",
          bridgeToFormal: "物价同比同样是每月一进一出的滚动窗口。虽然逐月涨幅要按月复合，但在环比不高时，直接用新进来的当月涨幅减去滚出去的去年同月涨幅，就能大致估出同比的升降。",
        },
        summaryLine:
          "同比（YoY）是过去 12 个月环比的累计结果，新进来的 1 个月和滚出去的 12 个月前同等重要。",
        paragraphs: [
          "我们在财经快讯里最常看到的是 CPI 同比增速（今年本月物价指数 ÷ 去年同月物价指数 − 1）。但同比像一台“12 个月滚动录像机”：每个月更新一次，画面里新增最新 1 个月的涨幅，同时删掉 12 个月前那一个月的涨幅。",
          "因此，同比放缓可能来自两种截然不同的现实：第一种是“真降温”——最新这个月的环比涨幅明显回落甚至转负；第二种则是“高基数幻觉”——最新这个月物价仍在温和上涨，只是去年同月碰巧暴涨了一大截，如今这个高基数滚出了 12 个月窗口，导致同比读数自动往下掉。",
          "专业交易员看 CPI 报告从不只盯同比，而会立刻把同比变化近似拆成：`当月环比 − 去年同月环比`。如果同比放缓全靠去年高基数贡献、而最新核心环比依然偏热，债市非但不会押注宽松，反而会警惕通胀粘性。",
        ],
        workedExample: {
          title: "课堂数值直觉：基数效应怎样制造“同比腰斩”",
          setup:
            "课堂假设（非真实数据）：某物价指数起始为 100.0。第 1 年涨至 104.0（同比 +4.0%），第 2 年温和上涨 2.0 点至 106.0：",
          rows: [
            {
              scenario: "第 1 年末（高基数形成）",
              inputs: "100.0 → 104.0",
              result: "同比 +4.00%",
              takeaway: "当期实际涨价 4.0 点，抬高了后续比较底座",
            },
            {
              scenario: "第 2 年末（绝对价格仍在涨）",
              inputs: "104.0 → 106.0（再涨 2.0 点）",
              result: "同比 +1.92%",
              takeaway: "虽然物价未跌反涨，但因基数变大，同比增速直接腰斩",
            },
          ],
          conclusion:
            "同比放缓绝不等于物价下跌，也未必代表当月通胀动能已经熄火；核验通胀拐点必须同时看核心环比与基数拆解。",
        },
        keyTakeaway:
          "同比放缓 ≈ 当月环比低于去年同月环比。先查基数效应，再谈趋势逆转。",
      },
      {
        id: "m2-1-sec-fisher",
        numberLabel: "§2",
        title: "费雪恒等式：通胀回落为什么反而可能推高实际利率？",
        plainAnalogy: {
          title: "谈好涨薪幅度前，先惦记房租涨多少",
          story: "你原本预计明年房租要涨 4%，公司答应给你加薪 6%。后来公司把加薪幅度微调到 5%，可房东也松口只涨 2% 的租金。虽然账面涨薪少了点，你的工资其实多出了买单的余地。",
          bridgeToFormal: "用名义增幅减去物价涨幅，就能近似看出购买力的变化；放到同期限国债市场上，实际收益率同样等于名义收益率减去盈亏平衡通胀。",
        },
        summaryLine:
          "实际利率取决于名义利率与通胀补偿的相对变动速度，而不是通胀单一方向。",
        paragraphs: [
          "费雪关系的核心，是用同期预期通胀来校准名义利率。在美债市场上，同期限名义国债与通胀保值债券（TIPS）的收益率之差，被称为盈亏平衡通胀——它既包含市场索要的通胀补偿，也会受风险溢价与流动性的影响。我们常盯的 10 年期 TIPS 实际收益率，序列代码就是 `DFII10`。",
          "假设今天公布的 CPI 让盈亏平衡通胀下降 10 个基点（0.10 个百分点），而名义利率因美联储维持高利率或发债压力只下行 4 个基点。两项变动相减，实际利率反而上升 6 个基点。",
          "这就是“通胀回落”与“实际利率下行”之间的关键阀门：**名义利率有没有跌得比通胀预期更快**。只有当市场确信央行会因此加快降息、把名义利率压低得更多，实际利率才会真正往下走。",
        ],
        formulaBlock: {
          title: "同期限国债收益率与盈亏平衡通胀",
          formula: String.raw`\underbrace{r_{\mathrm{real}}}_{\text{实际收益率}} = \underbrace{i_{\mathrm{nom}}}_{\text{名义收益率}} - \underbrace{\pi_{\mathrm{be}}}_{\text{盈亏平衡通胀}}`,
          variableNotes: [
            {
              symbol: String.raw`r_{\mathrm{real}}`,
              meaning: "同期限通胀保值国债的实际收益率，本节以美国 10 年期序列 DFII10 为例观察。",
            },
            {
              symbol: String.raw`i_{\mathrm{nom}}`,
              meaning: "同期限名义国债收益率，受短期利率路径预期和期限溢价等因素影响。",
            },
            {
              symbol: String.raw`\pi_{\mathrm{be}}`,
              meaning: "盈亏平衡通胀，定义为同期限名义国债与 TIPS 收益率之差。",
            },
          ],
          boundaryNote:
            "在市场上，这一等式由盈亏平衡通胀的定义直接成立；若用费雪关系估算事前实际借贷成本，则必须代入同期限的预期通胀。",
        },
        keyTakeaway:
          "通胀退烧时，如果名义利率跟跌慢于通胀预期（或政策保持按兵不动），实际利率会不降反升。",
      },
      {
        id: "m2-1-sec-reaction",
        numberLabel: "§3",
        title: "发布日实盘定价：三条决定 DFII10 方向的检查项",
        plainAnalogy: {
          title: "今天六度，比昨天冷却比预报暖",
          story: "今天气温六度，确实比昨天的八度冷；可天气预报原本说只有两度，店主早就按两度的严寒备好了围巾。新预报一来，他反而会下调今天的销量预估，至于要不要取消补货，还得看后面几天的天气和交货速度。",
          bridgeToFormal: "数据发布日也一样：先比实际读数和市场此前预期谁高谁低，再看核心环比指出的后续趋势，同时别漏掉就业数据和国债供给等同日变量。",
        },
        summaryLine:
          "把理论落到 FRED 实盘核验：区分“同比低于上月”和“低于市场发布前预期”。",
        paragraphs: [
          "把前两节合在一起，到了真实交易日，决定 `DFII10` 涨跌的核心有三件事。第一，实际公布值相对发布前一致预期有没有更低。若市场早已押注同比从 3.2% 降至 2.9%，实际却只降到 3.0%，虽然同比放缓，但相对预期依然偏热，实际利率反而跳涨。第二，核心服务通胀与环比动能是否同步降温。第三，同一窗口是否叠加了财政增发国债或强劲就业数据。",
          "在经纬日课的「回访」板块中，我们已将“美国 CPI 同比放缓后，10 年期实际利率 `DFII10` 是否必然下行？”做成一条直连 FRED 官方数据（`CPIAUCNS` 与 `DFII10`）的核验条目，你可以随时用最新数据亲手验证。",
        ],
        comparisonTable: {
          title: "CPI 同比放缓时的两种实际利率走向",
          columns: ["市场条件", "DFII10（10Y 实际利率）倾向", "对风险资产含义"],
          rows: [
            [
              "同比放缓 + 低于一致预期 + 核心环比降温",
              "下行（名义利率降幅大于通胀补偿降幅）",
              "贴现率松绑，若盈利预期稳健则利好久期资产",
            ],
            [
              "同比放缓全靠高基数 / 高于一致预期 / 财政发债承压",
              "走平或上行（被动紧缩或期限溢价抬升）",
              "“通胀放缓”消息落地反成利空，高估值板块承压",
            ],
          ],
        },
        keyTakeaway:
          "检验“通胀放缓 → 实际利率下行”必须同时核对：① 基数 vs 环比；② 实际 vs 预期；③ 政策与国债供给约束。",
      },
    ],
    transferQuestion: {
      id: "tq-m2-1-eurozone",
      contextLabel: "换素材迁移题 · 欧元区情景",
      scenario:
        "假设某年冬季欧洲天然气价格相对前一年极端高点回落，导致欧元区 1 月总体 CPI 同比从 3.4% 降至 2.6%。但同月剔除能源后的核心服务环比加速至 +0.4%，同时德国宣布扩大国防与基建发债规模。",
      prompt:
        "在这一组线索下，欧元区 10 年期实际利率更可能单边大幅下行，还是易上难下？请说明至少两条推导依据。",
      hint: "分别检查：① 总体 CPI 放缓来自基数还是核心动能；② 央行反应函数 + 财政发债供给对名义长端的拉扯。",
      referenceAnswer:
        "更可能易上难下（难以单边下行）。第一，总体 CPI 同比回落主要由能源高基数退出贡献，核心服务环比 +0.4% 说明内生通胀粘性仍在，欧央行难以迅速大幅降息，名义利率下降受限；第二，德国扩大发债增加了安全资产供给与期限溢价，直接顶住长端名义利率；当名义利率降幅小于能源带动的短期通胀预期回落时，实际利率反而倾向抬升。",
      keyPrinciple:
        "剥离能源/基数噪声看核心环比，再叠加财政供给与央行反应函数，才能判断实际利率真实方向。",
    },
    delayedTransferQuestion: {
      id: "dtq-m2-1-brazil-tightening",
      contextLabel: "隔周换素材复答 · 新兴市场高通胀初降情景",
      scenario:
        "假设某拉美经济体的 CPI 同比连续三个月放缓，市场对未来一年的通胀预期也从 6.8% 降到 5.2%。由于财政赤字偏高且核心服务通胀仍有粘性，央行维持政策利率不变，企业面对的一年期名义贷款利率也维持在 11.0%。",
      prompt:
        "在此期间，该国实体企业面对的“真实借贷利率”是变松了还是变紧了？为什么股票市场往往不会因为“CPI 同比连降三月”就立刻全面走牛？",
      hint: "用一年期名义贷款利率减去同期限预期通胀，近似估算事前实际借贷利率。",
      referenceAnswer:
        "事前实际借贷利率升高了。从 11.0% 分别减去 6.8% 和 5.2% 的预期通胀，近似结果从 4.2% 升至 5.8%。真实资金成本上升会抑制投资，也可能压低估值，因此 CPI 同比连降本身不足以推断股市会上涨。",
      keyPrinciple:
        "名义利率按兵不动叠加通胀回落 = 真实利率被动收紧（Passive Tightening）。",
    },
    counterexample: {
      title: "为什么“CPI 同比放缓 = 实际利率必降”经常错？",
      commonClaim: "只要通胀同比读数比上个月低，说明通胀压力缓解，10 年期实际利率就一定会跟着下行。",
      whyItFails:
        "它同时忽略了三股反向力量：① 高基数导致的“纸面放缓”但环比仍热；② 同比虽降但高于市场一致预期（预期差偏鹰）；③ 通胀预期下降快于名义利率时引发的“被动紧缩”（真实利率被动走高）。",
      boundaryCondition:
        "只有在“环比真降温 + 低于市场预期 + 央行愿意同步放松名义利率”三者共振时，实际利率下行才具备高胜率。",
    },
    historicalAnchor: {
      era: "1979–1982 · 美国滞胀与沃尔克紧缩",
      title: "通胀从高点回落，实际利率却飙升至百年高位",
      whatHappened:
        "1980 年美国 CPI 同比见顶于约 14% 后逐步回落，但美联储主席沃尔克为彻底锚定通胀预期，坚持将联邦基金名义利率长期维持在双位数高位。",
      mechanismLesson:
        "结果随着通胀同比快速下降而名义利率居高不下，1981–1982 年美国真实利率非但没有随通胀回落而下降，反而一路飙升至 7%–8% 以上，引发深度衰退。",
      modernTakeaway:
        "永远不要把“通胀见顶回落”直接画等号于“实际利率宽松”——决定真实资金松紧的是名义利率与通胀之间的剪刀差。",
    },
    terms: [
      {
        id: "term-base-effect",
        term: "基数效应",
        englishTerm: "Base Effect",
        aliases: ["高基数"],
        shortDefinition:
          "由于 12 个月前的对比基数异常偏高或偏低，导致当期同比增速在最新环比未明显变化时出现自动回落或跳升的统计现象。",
        intuitionNote: "看同比变化时，先问一句：去年同月是不是基数畸高/畸低？",
      },
      {
        id: "term-fisher-equation",
        term: "费雪恒等式",
        englishTerm: "Fisher Equation",
        aliases: ["费雪效应"],
        shortDefinition:
          "名义利率近似等于实际利率加上预期通胀率；移项后可知实际利率取决于名义利率与通胀预期的相对变化。",
        intuitionNote: "名义利率不变而通胀回落，等价于真实利率变紧（被动紧缩）。",
      },
      {
        id: "term-dfii10",
        term: "10Y 实际利率（DFII10）",
        englishTerm: "10-Year TIPS Constant Maturity Yield",
        aliases: ["DFII10"],
        shortDefinition:
          "美国财政部发布的 10 年期通胀保值债券（TIPS）固定期限收益率，是全球风险资产估值最重要的真实无风险利率锚。",
        intuitionNote: "由 FRED 免费日度更新，无须付费终端即可直接核验。",
      },
    ],
    attachedCases: [],
    relatedTrackRecordId: "tr:demo:us-cpi-dfii10",
    source: "builtin",
    updatedAt: "2026-11-28T09:00:00.000Z",
  },
  {
    chapterKey: "reserves-credit-creation",
    moduleId: "mod-central-bank-credit",
    orderInModule: 1,
    chapterNumber: "M3.1",
    title: "央行投放准备金，为何物价与实体有时纹丝不动？",
    subtitle:
      "分清央行基础货币与商业银行信用创造：为何银行间资金充裕，实体消费与投资依然偏冷",
    readingMinutes: 6,
    prerequisites: ["inflation-slowdown-real-rates"],
    status: "published",
    corePuzzle:
      "每逢央行宣布降准、加量续作 MLF 或启动量化宽松（QE），市场上总有人高呼“大放水来了，通胀与牛市稳了”。可现实却常走出另一副画面：银行间利率跌到低谷，实体物价与消费依旧偏冷。央行投出的钱究竟停在了哪里？",
    coreThesis:
      "央行能直接给银行体系补充准备金，但真正流入实体买商品、买资产的，是商业银行放贷创造出来的客户存款。如果私营部门一心忙着还债，哪怕利率极低、银行账上准备金充裕，信贷与支出仍可能起不来。",
    learningGoals: [
      "分清“准备金（基础货币）”与“企业和居民存款（广义货币）”两张不同资产负债表",
      "理解“贷款创造存款”机制，知道央行降准降息只是提供条件而非强制信用扩张",
      "掌握区分“金融空转”与“实体信用重启”的三项观测指标",
    ],
    prerequisiteBlocks: [
      {
        title: "准备金和存款，记在两本不同的账上",
        plainExplanation: "准备金是商业银行存在央行的结算余额，居民和企业的存款则记在各家商业银行的账上，两者并不是一回事。",
        lifeExample: "你跨行给房东转房租，你和房东的存款余额一减一增，背后两家银行也得在央行账上把这笔钱结清。",
      },
      {
        title: "放贷造出存款，还本收回存款",
        plainExplanation: "银行批出新贷款打进账户时，会同步创造出一笔存款；反过来，借款人用存款归还贷款本金时，贷款和存款也会同步减少。",
        lifeExample: "银行把 1,000 元贷款打进你的账户，立刻多出 1,000 元存款；等你从账户还掉 200 元本金，两项余额就同时少了 200 元。",
      },
      {
        title: "利息再便宜，本金也照样要还",
        plainExplanation: "资产负债表记录着手头有多少家当、欠着多少债。一旦收入预期转弱、抵押物缩水，许多借款人的第一反应不是借新债，而是抓紧还旧账。",
        lifeExample: "小店生意转淡，账上还背着设备贷款；就算银行把利率降下来，老板往往还是想先把旧债还清，把扩店计划往后搁。",
      },
    ],
    sections: [
      {
        id: "m3-1-sec-two-monies",
        numberLabel: "§1",
        title: "两层货币：准备金留在银行间，存款才进实体",
        plainAnalogy: {
          title: "两个校区的食堂，各有各的学生餐卡账",
          story: "学生刷的是各自餐卡里的余额。两个校区互通就餐后，两家食堂会通过校方清算账户把彼此垫付的餐费结清。校方往食堂清算账户里多拨一笔钱，并不会自动变成学生餐卡里的余额。",
          bridgeToFormal: "学生餐卡对应企业和居民手里的存款，食堂间的校方清算账对应银行存在央行的准备金。实体存款会不会多出来，要看银行放贷等具体交易有没有发生。",
        },
        summaryLine:
          "央行买债能直接增加银行的准备金，降准则释放原本冻结的准备金；但家庭和企业平时花钱靠的是现金和存款。",
        paragraphs: [
          "现代信用货币体系是双层结构：第一层是央行与商业银行之间的结算货币，叫“准备金”（Reserve）；第二层才是企业和居民手里真正用来消费、投资和买股票的银行存款（广义货币 M2 的核心主体）。",
          "央行从商业银行手里买国债时，银行只是把债券换成了准备金，客户存款可以丝毫不动；若央行经由银行向非银机构购债，卖方账户里才会同步增加存款。降准调低的，则是银行必须保留在央行的准备金比例。要想让实体手里的存款增加，商业银行放贷入账仍是绕不开的关键一环。",
        ],
        formulaBlock: {
          title: "广义货币与基础货币的事后比率",
          formula: String.raw`M_2=mB, \qquad B=C+R,\qquad m=\frac{M_2}{B}`,
          variableNotes: [
            {
              symbol: "M_2",
              meaning: "广义货币，主要包含公众持有的现金及多类银行存款。",
            },
            {
              symbol: "B, C, R",
              meaning: "基础货币、公众手持现金和银行准备金（此处准备金含银行库存现金与在央行的余额）。",
            },
            {
              symbol: "m",
              meaning: "事后观测到的广义货币与基础货币之比，会随现金偏好、银行放贷节奏及其他资产负债表变动而起伏。",
            },
          ],
          boundaryNote:
            "这是一条根据实际余额倒算出来的比例关系；想预判广义货币走势，还得回到贷款与存款的真实变化。",
        },
        keyTakeaway:
          "准备金充裕只能让银行在清算时更从容；实体信贷能不能扩起来，归根到底还得看银行敢不敢贷、借款人愿不愿借。",
      },
      {
        id: "m3-1-sec-balance-sheet",
        numberLabel: "§2",
        title: "当资产负债表受损：低利率为什么拉不动信贷？",
        plainAnalogy: {
          title: "二手车掉价了，旧车贷一分没少",
          story: "你原本指望车子还能卖 10 万元，如今市价跌到 6 万元，可车贷还剩 8 万元没还。就算银行把新车贷款利率降得很低，你眼下最想做的还是先把旧车贷还清。",
          bridgeToFormal: "当大批家庭和企业同时进入修复资产负债表的状态，新增借贷往往敌不过提前还债。低利率确实能省点利息，却未必能把信贷余额拉回增长。",
        },
        summaryLine:
          "如果企业相信未来收入会下降、资产价格还在缩水，哪怕利率接近零，最优选择仍是拿现金还债。",
        paragraphs: [
          "经济学里把这种困境称为“推绳子”：利率高时收紧货币像拉绳子，一拉就紧；但当房地产或股市泡沫破裂、企业和家庭的资产缩水而负债刚性不变时，整个社会的首要目标从“利润最大化”切换为“负债最小化”。",
          "在这种状态下，即使央行把政策利率降到接近 0%，企业赚到现金后第一件事仍是还清旧债，居民拿到工资后也倾向存定期或提前还房贷。于是你会看到一个典型组合：短端资金利率极低、超额准备金堆积、但社融与私人部门贷款增速低迷，物价迟迟起不来。",
        ],
        comparisonTable: {
          title: "“银行间松” vs “实体信用松”的辨别表",
          columns: ["观察维度", "仅银行间宽松（流动性淤积）", "真实信用扩张（传导打通）"],
          rows: [
            [
              "银行间资金利率",
              "处于低位，债市国债大涨（资产荒）",
              "温和低位，但国债收益率不再单边暴跌",
            ],
            [
              "企业中长期贷款 / 社融",
              "低迷或仅靠政府发债支撑，私人信贷偏弱",
              "企业中长期贷款与居民新增信贷持续回暖",
            ],
            [
              "高收益信用利差 & 股市结构",
              "利差偏宽，资金抱团国债与类债高股息防御",
              "信用利差收窄，顺周期与盈利弹性板块扩散",
            ],
          ],
        },
        keyTakeaway:
          "只看央行有没有“降准降息”远远不够，必须紧盯私人部门信贷增量与高收益信用利差有没有跟上。",
      },
    ],
    transferQuestion: {
      id: "tq-m3-1-deleverage",
      contextLabel: "换素材迁移题 · 去杠杆环境下的资产定价",
      scenario:
        "某大型经济体在一年内连续降准两次、下调政策利率 40 bp，但统计数据显示居民持续提前偿还房贷、民营企业中长期贷款净增额同比下滑，同时核心 CPI 徘徊在 0.3% 附近。",
      prompt:
        "在这种“货币宽、信用紧”的组合下，长期国债、高股息公用事业股、以及高杠杆顺周期地产建材股，哪类资产最可能占优，哪类最容易踩“放水牛市”陷阱？",
      hint: "问自己：银行账上多出来的低成本资金，在实体借贷需求不足时会流向哪里？",
      referenceAnswer:
        "长期国债与现金流稳定的高股息防御资产最可能占优；高杠杆顺周期板块最容易踩坑。因为准备金充裕但实体有效融资需求不足时，商业银行与机构面对“资产荒”，会把低成本流动性优先配置到无违约风险的长期国债与类债高股息资产上；而在私人信贷与名义物价回暖前，顺周期盈利难以兑现，纯博弈降息消息的反弹持续性较弱。",
      keyPrinciple:
        "宽货币未转化为宽信用之前，资金首先定价的是“无风险利率下行（资产荒）”，而非“名义增长与通胀回归”。",
    },
    delayedTransferQuestion: {
      id: "dtq-m3-1-qe-vs-fiscal-checks",
      contextLabel: "隔周换素材复答 · 2009–2013 QE vs 2020–2021 财政直达对比",
      scenario:
        "对比美国两段央行大幅扩表时期：2009–2013 年美联储实施三轮 QE、基础货币扩张逾三倍，但美国 CPI 长期温和（多在 1%–2%）；而 2020–2021 年美联储再度扩表，随后却在 2021–2022 年爆发四十年罕见高通胀。",
      prompt:
        "用本章“两层货币（准备金 vs 实体存款）”的框架解释：为什么同样是美联储大幅印钱扩表，两次的通胀后果天差地别？",
      hint: "检查新创造的资金是停留在商业银行的央行准备金账户里，还是通过财政支票直接进入了居民活期存款与消费支出。",
      referenceAnswer:
        "关键差别在于基础货币是否转化为实体部门的广义活期存款与真实支出。2009–2013 年次贷危机后，银行与美国家庭忙于修补资产负债表、谨慎放贷，QE 买债创造的巨额准备金大多淤积在银行体系内，超额准备金飙升而货币乘数塌陷。到了 2020–2021 年，财政部直接向居民发放现金支票与企业补贴，美联储同步购债融资；资金绕过银行惜贷环节直接变成居民存款，再叠加供应链受限，迅速引爆广义物价上涨。",
      keyPrinciple:
        "纯货币扩表只改变银行准备金库存；“财政直达实体 + 货币配合”才会迅速推升广义存款与商品通胀。",
    },
    counterexample: {
      title: "为什么“央行扩表 = 必然恶性通胀”不是定律？",
      commonClaim: "只要央行印钱扩表、资产负债表膨胀，过不了几个月商品物价和股市就必然全面暴涨。",
      whyItFails:
        "如果扩表释放的准备金停留在金融体系内用来修补资产负债表、偿还旧债或抢购国债，而不进入消费和实业投资循环，实体商品通胀就不会自动发生。",
      boundaryCondition:
        "央行扩表引发广泛通胀通常需要叠加“财政直接向居民/企业发钱（财政货币化）”或“供给端严重受限”。",
    },
    historicalAnchor: {
      era: "1990s–2010s · 日本资产负债表衰退与 QE",
      title: "二十年零利率与量化宽松，为何迟迟唤不回通胀？",
      whatHappened:
        "1990 年代日本股市与楼市泡沫破裂后，日本央行率先实施零利率与多轮量化宽松（QE），基础货币成倍扩张。",
      mechanismLesson:
        "然而日本企业部门在长达十余年里持续用经营现金流偿还债务（从净借入转为净储蓄），导致货币乘数大幅塌陷，广义信用扩张迟缓，通胀长期停留在 0% 附近。",
      modernTakeaway:
        "判断政策底是否转化为经济底，不能只数央行发了多少次宽松公告，要看私人部门资产负债表修复进度与财政是否主动接棒加杠杆。",
    },
    terms: [
      {
        id: "term-monetary-base-vs-m2",
        term: "基础货币与广义货币",
        englishTerm: "Monetary Base vs. M2",
        aliases: ["准备金", "货币乘数"],
        shortDefinition:
          "基础货币是央行直接负债（现金 + 银行准备金），广义货币（M2）是实体部门持有的流通货币与存款；前者需通过信用创造才能转化为后者。",
        intuitionNote: "央行管水库（准备金），但庄稼能不能喝到水要看水渠（银行放贷与借贷意愿）。",
      },
      {
        id: "term-balance-sheet-recession",
        term: "资产负债表衰退",
        englishTerm: "Balance Sheet Recession",
        aliases: ["资产负债表修复"],
        shortDefinition:
          "当资产价格暴跌使私营部门资不抵债或净值骤缩时，企业和家庭即使在极低利率下也拒绝借贷、优先还债的宏观状态。",
        intuitionNote: "在资产负债表衰退期，单纯货币政策容易失效，财政支出扮演更关键角色。",
      },
    ],
    attachedCases: [],
    relatedTrackRecordId: "tr:demo:cn-cpi-m1-m2",
    source: "builtin",
    updatedAt: "2026-11-28T09:00:00.000Z",
  },
  {
    chapterKey: "fiscal-deficits-term-premium",
    moduleId: "mod-fiscal-bond-pricing",
    orderInModule: 1,
    chapterNumber: "M4.1",
    title: "财政发债扩张，为何有时推高利率、有时却托底股市？",
    subtitle:
      "从国债久期供给到卡莱茨基利润恒等式，看清财政赤字在期限溢价与企业盈利之间的双向拉扯",
    readingMinutes: 7,
    prerequisites: ["reserves-credit-creation"],
    status: "published",
    corePuzzle:
      "每当大国政府扩大财政赤字、增发巨额国债，市场立刻分裂为两派。债市空头警告，天量发债将推高长端利率、压制估值；股市多头却认为，财政支出最终会流向企业营收与利润。同一份财政预算，为何有时压垮股债，有时又强力托底股市？",
    coreThesis:
      "财政赤字同时作用在资产定价的两端：它通过增加国债净供给推升分母端的期限溢价，也通过宏观资金恒等式托高分子端的私人部门净盈余。最终哪股力量占上风，取决于经济是否存在闲置产能，以及央行是否在配合吸收国债供给。",
    learningGoals: [
      "拆解长端国债收益率中的“预期政策利率路径”与“期限溢价（Term Premium）”，看懂发债久期结构如何冲击债市",
      "掌握卡莱茨基宏观利润恒等式与三部门资金配平，理解“政府赤字如何流进企业与居民盈余”",
      "分清财政扩张触发“名义增长托底”还是“利率挤出杀估值”的两类宏观体制",
    ],
    prerequisiteBlocks: [
      {
        title: "借期越长，越躲不开利率变数",
        plainExplanation: "还款期限拉得越长，固定现金流对利率起伏就越敏感。因此长期利率里，除了市场预期的未来短期利率，往往还藏着一块期限溢价。",
        lifeExample: "明年兑付 100 元的券，你愿意出 95 元买；可要是同样的 100 元得等十年，你通常会要求更多折扣来对冲漫长的不确定性。",
      },
      {
        title: "有人多借钱，账上就必有人净盈余",
        plainExplanation: "一个部门的净借出，等于它的储蓄减去投资。把国内私人部门、政府和国外部门合在一本总账里，净借出与净借入必然严丝合缝地配平。",
        lifeExample: "你家借了 1,000 元装修，在小区借贷总账上，你家记一笔 1,000 元净借入，出借人账上就对应多出 1,000 元净借出。",
      },
      {
        title: "新订单变产量还是变涨价，要看产能空不空",
        plainExplanation: "当人手和机器还闲着时，新订单进来优先带动开工增产；可要是大家早已忙得连轴转，再塞进来的订单多半只会推高工价和售价。",
        lifeExample: "工作日闲置的印刷机，接一笔学校订单马上就能印；等到开学前机器排得满满当当，临时加急单就只能加价排队。",
      },
    ],
    sections: [
      {
        id: "m4-1-sec-term-premium",
        numberLabel: "§1",
        title: "分母端：国债净供给与期限溢价怎样顶高长端利率",
        plainAnalogy: {
          title: "签十年固定价前，先算以后每年的替代选择",
          story: "朋友想找你把钱一借就是十年。你会先盘算：如果按年把钱存银行，未来十年大概能拿到多少利息？要是今后利率走势难测，同时来找你借长期款的人又特别多，你往往会额外多要一点回报补偿。",
          bridgeToFormal: "逐年存款的预期利息对应“预期短端利率路径”，长债价格中额外索要的回报则对应“期限溢价”。市场需要承接的长债越多，这块补偿往往越高。",
        },
        summaryLine:
          "长端国债利率不只反映市场对未来降息/加息的猜测，还包含买家承担长期利率波动与供需失衡所索要的额外补偿。",
        paragraphs: [
          "许多初学者以为 10 年期国债收益率只是“未来 10 年央行政策利率的平均值”。实际上，持有 10 年期长债要承担未来十年通胀失控、赤字失控与债券价格剧烈波动的风险，因此投资者在“预期短期利率均值”之上，还会额外索要一块风险补偿——这就是期限溢价（Term Premium）。",
          "当财政赤字扩大，且财政部选择大量增发 10 年、30 年期长债而非短期国库券时，市场必须消化海量的久期供给。若此时央行不但不购债，反而在缩表（QT）把国债退回市场，基金、保险与海外机构等私人买家就会要求更高的期限溢价才肯接盘。结果长端名义利率与实际利率同步跳升，从分母端直接压缩股债估值。",
        ],
        formulaBlock: {
          title: "10 年期零息国债收益率的近似分解",
          formula: String.raw`y_t^{(10)} \approx \underbrace{\frac{1}{10}\sum_{j=0}^{9}\mathbb{E}_t[r_{t+j}^{(1)}]}_{\text{预期短端利率均值}} + \underbrace{\mathrm{TP}_t^{(10)}}_{\text{期限溢价}}`,
          variableNotes: [
            {
              symbol: "y_t^{(10)}",
              meaning: "时点 t 的 10 年期零息国债名义收益率。",
            },
            {
              symbol: String.raw`\mathbb{E}_t[r_{t+j}^{(1)}]`,
              meaning: "市场在时点 t 对 j 年后一年期短端利率的预期。",
            },
            {
              symbol: String.raw`\mathrm{TP}_t^{(10)}`,
              meaning: "10 年期期限溢价，通常由模型估计，受长期利率风险、长债净供给及投资者需求影响。",
            },
          ],
          boundaryNote:
            "即使央行宣布“不再加息”，只要财政长债供给超预期攀升，期限溢价跳升照样可以把 10Y 收益率顶上新高。",
        },
        keyTakeaway:
          "发债规模与久期结构决定私人部门需要吸收多少利率风险——期限溢价就是长债供过于求时的价格开关。",
      },
      {
        id: "m4-1-sec-kalecki",
        numberLabel: "§2",
        title: "分子端：部门净借贷与卡莱茨基利润分解",
        plainAnalogy: {
          title: "学校借钱翻修，订单顺着链条流进商户口袋",
          story: "学校为翻修多借了 10 万元，把工程款付给本地施工队。施工队拿一部分发工资、一部分买材料，工人把部分工资存进银行，剩下的拿去消费，街边店铺和供应商便陆续收到后续订单。",
          bridgeToFormal: "宏观账本上，一方的赤字支出往往对应另一方的收入进账。财政赤字能托住其他部门的净收入，但企业利润最终多出多少，还要看投资、居民储蓄及进口等项目如何拉扯。",
        },
        summaryLine:
          "财政收支、经常账户与国内私人部门净借贷在宏观总账上严格配平；企业利润还取决于投资、居民储蓄和分红。",
        paragraphs: [
          "既然发债可能推高利率，为什么 2020–2021 年和 2023 年美国财政赤字居高不下，美股企业盈利却异常坚挺？答案藏在宏观经济学最硬核的会计恒等式——三部门资金平衡与卡莱茨基利润公式里。",
          "在国民经济总账上，政府、国内私人部门和国外部门的净借贷加在一起恒等于零。略去跨境资本转移与统计差异，私人净借出（私人净储蓄减私人净投资）恰好等于财政赤字加上经常账户余额（逆差记为负）。",
          "再把私人净储蓄拆成居民净储蓄和企业留存利润，就能得到简化版的卡莱茨基利润分解：企业税后利润等于私人净投资、财政赤字、经常账户余额及企业分红之和，再减去居民净储蓄。当需求不足时，财政发力能直接带来订单与居民收入；至于盈利最终能多出多少，还要看进口、储蓄等环节的连带反应。",
        ],
        workedExample: {
          title: "课堂数值配平：三部门资金流量恒等式（占 GDP 比重）",
          setup:
            "课堂假设：财政赤字占 GDP 的 6.0%，经常账户逆差占 2.0%，即政府净借贷为 -6.0%，国外部门对该国净借出为 +2.0%。",
          rows: [
            {
              scenario: "政府部门净平衡",
              inputs: "财政支出 > 税收",
              result: "-6.0% GDP",
              takeaway: "政府部门本期净借入相当于 GDP 的 6.0%。",
            },
            {
              scenario: "国外部门净平衡（对本国）",
              inputs: "本国经常账户逆差 2.0%",
              result: "+2.0% GDP",
              takeaway: "国外部门对该国净借出相当于 GDP 的 2.0%。",
            },
            {
              scenario: "国内私人部门净盈余（配平项）",
              inputs: "0 − (-6.0%) − (+2.0%)",
              result: "+4.0% GDP",
              takeaway: "居民与企业合计净借出相当于 GDP 的 4.0%。",
            },
          ],
          conclusion:
            "会计恒等式严格配平（-6.0 + 2.0 + 4.0 = 0）：在需求不足时，财政赤字直接转化为私人部门的净现金流底座；但若经济已满负荷运转，多出的名义需求则会优先推高通胀与利率。",
        },
        keyTakeaway:
          "财政赤字不是单向毒药：它既是债市供给压力（分母），也是企业与居民名义现金流来源（分子）。",
      },
      {
        id: "m4-1-sec-crowding-out",
        numberLabel: "§3",
        title: "挤出效应 vs 增长托底：看清触发条件的对照表",
        plainAnalogy: {
          title: "餐馆接团餐大单，得先看后厨空不空",
          story: "午后厨房正空着，单位突然订 30 份团餐，店家正好顺手多做 30 份。可换成午高峰全员忙得连轴转，同样塞进来 30 份团餐，要么散客排更久的队，要么店家干脆把加急费抬高。",
          bridgeToFormal: "经济还有闲置产能时，财政支出更容易转化为增产；产能吃紧时，新需求就会更多体现在涨价上。至于融资成本会不会跟着蹿高，还得同时查央行和债券买家的反应。",
        },
        summaryLine:
          "决定财政扩张利好还是利空股市的核心，是“产出缺口（闲置产能）”与“央行是否配合”。",
        paragraphs: [
          "把前两节合成一张实战判断表：当经济处于衰退或需求不足阶段，劳动力与产能大量闲置、通胀低迷，且央行配合维持低利率或购债时，财政扩张几乎不会推高利率。此时分子端的盈利修复全面压倒分母端压力，股市与顺周期资产显著受益。",
          "相反，当经济接近充分就业、通胀仍在目标上方，政府却继续顺周期大举增发长债，且央行坚持紧缩或缩表时，私人部门为了承接巨量国债会要求更高的期限溢价与实际利率。高利率反过来压抑私人投资与高估值成长股，这便是经典的“挤出效应”（Crowding Out）。",
        ],
        comparisonTable: {
          title: "同样扩大财政赤字，两种宏观体制下的股债映射",
          columns: ["宏观体制条件", "长端利率与期限溢价", "股市与风格映射"],
          rows: [
            [
              "经济低迷/有闲置产能 + 通胀低 + 央行配合低利率/QE",
              "利率维持低位，期限溢价受控（无明显挤出）",
              "分子端盈利托底占优，股市风险偏好与顺周期强劲修复",
            ],
            [
              "充分就业/高通胀粘性 + 央行高利率/QT + 大规模增发长债",
              "期限溢价与实际利率跳升（债市承压、触发挤出）",
              "分母端杀估值压力大，高久期成长股波动加剧，现金流短久期占优",
            ],
          ],
        },
        keyTakeaway:
          "评估财政刺激方案，永远同步追问三件事：发短债还是长债？经济有没有闲置产能？央行在买债还是在缩表？",
      },
    ],
    transferQuestion: {
      id: "tq-m4-1-recession-vs-boom",
      contextLabel: "换素材迁移题 · 顺周期发债 vs 逆周期发债",
      scenario:
        "假设 A 国失业率高达 8.5%、CPI 仅 0.4%、央行正在降息；B 国失业率仅 3.7%、核心 CPI 3.6%、央行维持高利率并缩表。两国同月宣布新增占 GDP 3% 的长期国债用于财政支出。",
      prompt:
        "哪一国的 10 年期国债更可能出现“期限溢价飙升并砸伤科技成长股”？哪一国的财政扩张更可能直接改善企业盈利预期而不引发债灾？",
      hint: "分别对照 §3 对照表中的产能缺口与央行配合度。",
      referenceAnswer:
        "B 国更可能出现期限溢价飙升并冲击高估值成长股，因为 B 国已近充分就业且通胀粘性高，顺周期发长债叠加央行缩表会迫使私人买家要求更高实际利率与期限溢价（挤出效应）；而 A 国存在显著闲置产能且通胀低迷、央行配合宽松，财政支出直接补足私人部门总需求缺口，更容易在低利率环境下转化为企业营收与盈利修复。",
      keyPrinciple:
        "同样 3% GDP 的财政赤字，在通缩缺口里是“雪中送炭（分子托底）”，在过热缩表期则是“火上浇油（分母挤出）”。",
    },
    delayedTransferQuestion: {
      id: "dtq-m4-1-uk-minibudget",
      contextLabel: "隔周换素材复答 · 2022 秋季英国“迷你预算案”风波",
      scenario:
        "2022 年 9 月，英国通胀已逼近双位数、英格兰银行正持续加息并准备出售国债（QT），时任政府突然宣布缺乏资金来源的大规模无融资减税与能源补贴方案。",
      prompt:
        "为什么这份“大幅减税利好企业和居民”的方案公布后，英国国债收益率短短数日飙升逾百个基点、英镑暴跌，甚至触发养老金 LDI 流动性危机，股市非但没涨反而承压？",
      hint: "结合“高通胀 + 央行紧缩/QT + 无资金来源长债供给冲击 + 外部经常账户逆差”分析期限溢价与货币信任。",
      referenceAnswer:
        "在双位数高通胀与央行紧缩背景下，大幅无融资减税等于向过热物价火上浇油，同时预示长期国债净供给骤增。债市立刻重估英国财政纪律与期限溢价，长端英债收益率暴涨并击穿高杠杆养老金 LDI 的保证金线，引发抛售潮；财政刺激的“分母端期限溢价与汇率信任危机”彻底压倒了减税的分子端利好。",
      keyPrinciple:
        "高通胀且高度依赖外资融通赤字的国家，在央行紧缩期强推无融资财政扩张，极易触发期限溢价失控与汇率双杀。",
    },
    counterexample: {
      title: "为什么“政府赤字高/债务率高 = 必然引发高利率崩盘”经常失效？",
      commonClaim: "只要一国政府债务占 GDP 超过 150%–200% 且连年财政赤字，长端国债收益率就一定会飙升并引发债务危机。",
      whyItFails:
        "日本政府债务率长期超过 200% GDP，但 10 年期日债收益率在长达二十余年里贴近 0%。原因在于日本国内私人部门（居民+企业）储蓄极高、本币计价且经常账户长期顺差，叠加日本央行通过 QE 与 YCC 吸收了海量国债供给，国内储蓄与央行资产负债表消化了久期风险。",
      boundaryCondition:
        "高赤字是否推高利率，取决于本币主权信用、国内私人部门净储蓄能否覆盖发债规模，以及通胀是否迫使央行停止吸收国债。",
    },
    historicalAnchor: {
      era: "2020 财政货币协同 vs 2023 秋季美债期限溢价飙升",
      title: "同一把财政武器，三年间截然相反的市场定价",
      whatHappened:
        "2020 年春季，美国推出数万亿美元财政救助，但经济处于封锁低谷、美联储同步无限量购债，10 年期美债收益率被压在 1% 以下，美股迅速创出新高。到了 2023 年 8–10 月，财政部意外扩大长债季度发债规模，叠加充分就业与美联储缩表，10 年期美债收益率短线飙升至近 5%，美股科技与长债同步剧烈回调。",
      mechanismLesson:
        "决定市场反应的不是“赤字绝对数字”本身，而是发债久期结构、经济闲置产能与央行扩表/缩表方向的组合。",
      modernTakeaway:
        "跟踪财政政策时，紧盯财政部季度发债公告（QRA）里的长债占比与美联储 QT 节奏，远比空喊“债务崩盘”更有实战价值。",
    },
    terms: [
      {
        id: "term-term-premium",
        term: "期限溢价",
        englishTerm: "Term Premium",
        aliases: ["长债供给溢价"],
        shortDefinition:
          "投资者持有长期国债相对连续滚动持有短期国债所要求的额外收益率补偿，集中反映长债供需失衡与通胀/财政不确定性。",
        intuitionNote: "政策利率预期不变时，10Y 收益率却猛涨，背后往往是期限溢价在作祟。",
      },
      {
        id: "term-kalecki-profit",
        term: "卡莱茨基利润恒等式",
        englishTerm: "Kalecki Profit Equation",
        aliases: ["宏观利润分解"],
        shortDefinition:
          "将企业税后利润拆解为私人净投资、财政赤字、经常账户余额与企业分红之和，再扣除居民净储蓄的宏观会计恒等式。",
        intuitionNote: "比较不同宏观情景时，不能只盯财政赤字，还要同步观察投资、进口与居民储蓄如何联动。",
      },
      {
        id: "term-crowding-out",
        term: "挤出效应",
        englishTerm: "Crowding Out Effect",
        aliases: ["财政挤出"],
        shortDefinition:
          "经济接近充分就业时，政府大规模发债扩张推高市场真实利率，从而抑制对利率敏感的私人企业投资与居民借贷消费的现象。",
        intuitionNote: "挤出效应强弱取决于产出缺口大小与央行是否容忍利率抬升。",
      },
    ],
    attachedCases: [],
    source: "builtin",
    updatedAt: "2026-11-28T14:00:00.000Z",
  },
  {
    chapterKey: "bop-fx-carry-transmission",
    moduleId: "mod-fx-balance-of-payments",
    orderInModule: 1,
    chapterNumber: "M5.1",
    title: "贸易顺差创纪录，本币汇率为何反而承压？",
    subtitle:
      "读懂国际收支恒等式、出口商“只收汇不结汇”的利差算术，以及跨境套息平仓的跨市场外溢",
    readingMinutes: 7,
    prerequisites: ["fiscal-deficits-term-premium"],
    status: "published",
    corePuzzle:
      "财经新闻里常出现令人费解的一幕：某出口大国贸易顺差创下历史新高，按直觉全世界都在买它的商品、换它的货币，本币理应一路走强；可外汇市场上，本币汇率却持续偏弱。巨额顺差赚回来的外汇，为何没能把本币顶上去？",
    coreThesis:
      "汇率由经常账户与资本金融账户共同出清。当本外币利差倒挂引发资本外流，或出口商选择“只收汇、不结汇”将美元留在海外吃息时，即便贸易顺差创下纪录，外汇现货市场上的本币仍可能供大于求。",
    learningGoals: [
      "背下并活用国际收支双账户恒等式，彻底告别只看贸易顺差猜汇率的单眼视角",
      "用 1 年期存款利差公式亲手算清出口商“留美元吃息”还是“结汇换本币”的盈亏平衡点",
      "看懂跨境套息交易平仓如何在利差收窄与波动率飙升时联动冲击全球股债汇",
    ],
    prerequisiteBlocks: [
      {
        title: "看汇率涨跌，先认清谁做标价单位",
        plainExplanation: "汇率是用一种货币给另一种货币标价。把两种货币的位置一互换，同一轮行情就会呈现出完全相反的数字涨跌。",
        lifeExample: "一美元原本换 7.20 元，后来只换 7.00 元——数字变小，代表美元相对人民币变便宜了，也就是人民币对美元升值了。",
      },
      {
        title: "收到外币，不等于立刻换成本币",
        plainExplanation: "收汇只是外币货款进了账，结汇才是把外币卖给银行换成本币；这两步完全不必在同一天发生。",
        lifeExample: "你收到客户打来的 1,000 美元，可以先留在美元账户里，等到需要用人民币交房租时再结汇。",
      },
      {
        title: "借了哪种币，到期就得按哪种币还",
        plainExplanation: "借一种货币去买另一种货币的资产，算总账时必须折回同一种货币。一旦借来的货币升值，还债成本就会水涨船高。",
        lifeExample: "你借了 100 美元换出 700 元来花；哪怕不用付利息，到期时只要涨到每美元 7.50 元，你就得掏出 750 元才还得上本金。",
      },
    ],
    sections: [
      {
        id: "m5-1-sec-bop-identity",
        numberLabel: "§1",
        title: "国际收支双账户恒等式：贸易顺差只是半张账单",
        plainAnalogy: {
          title: "网店赚了外汇货款，转头去买海外债券",
          story: "一家网店靠海外客户赚了 1 万美元，转身拿出 6,000 美元买了外国公司债，剩下的直接留在海外账户。光看它的出口销售额，根本猜不出它会换进多少本币。",
          bridgeToFormal: "卖货收入记在经常账户，买海外债券和留存境外存款记入金融账户。国际收支用复式记账把两边同时入账，但真实换汇盘有多大，还得单独看现货成交。",
        },
        summaryLine:
          "外汇市场的真实买卖力量来自“贸易项”和“金融资本项”的加总，而不是海关月度顺差一个数字。",
        paragraphs: [
          "国际收支表记录一国居民与非居民之间的全部经济往来。经常账户涵盖货物、服务、初次收入与二次收入；资本账户主要记录资本转移等项目；金融账户则囊括直接投资、证券投资、贷款存款等其他投资，以及官方储备资产交易。",
          "本章约定将非储备金融净流入记为正，把官方储备资产交易的净增加记作扣减项，于是经常账户、资本账户、非储备金融净流入、储备资产交易扣减项与净误差遗漏五项之和恒为零。当外资减持或出口企业留汇不结时，现货市场上的本币需求就会变薄，这正是顺差创新高而本币照样承压的常见原因。",
        ],
        formulaBlock: {
          title: "国际收支平衡恒等式（非储备金融净流入记正）",
          formula: String.raw`\mathrm{CA}+\mathrm{KA}+\mathrm{FI}_{\mathrm{nr}}-\Delta R_{\mathrm{txn}}+\mathrm{EO}=0`,
          variableNotes: [
            {
              symbol: String.raw`\mathrm{CA}`,
              meaning: "货物与服务贸易余额、初次收入余额和二次收入余额之和。",
            },
            {
              symbol: String.raw`\mathrm{KA}`,
              meaning: "资本账户余额，主要包括资本转移与非生产非金融资产交易。",
            },
            {
              symbol: String.raw`\mathrm{FI}_{\mathrm{nr}}`,
              meaning: "非储备金融负债净增加减去非储备金融资产净增加。",
            },
            {
              symbol: String.raw`\Delta R_{\mathrm{txn}}`,
              meaning: "由交易产生的储备资产净增加；期末储备余额还会受汇率和资产价格重估影响。",
            },
            {
              symbol: String.raw`\mathrm{EO}`,
              meaning: "净误差与遗漏，用于配平不同统计来源带来的账面差异。",
            },
          ],
          boundaryNote:
            "恒等式用来核对跨境资金的账面配平；要判断汇率接下来怎么走，还需观察投资者预期、结售汇节奏、市场流动性和汇率政策。",
        },
        keyTakeaway:
          "贸易顺差是汇率的安全垫，但只要资本与金融账户的流出速度盖过顺差流入，本币短期照样可以走弱。",
      },
      {
        id: "m5-1-sec-settlement",
        numberLabel: "§2",
        title: "利差算术与“只收汇不结汇”：出口商的理性账本",
        plainAnalogy: {
          title: "一笔美元稿费，今天换还是明年换？",
          story: "你刚收到一笔美元稿费，既可以今天换成人民币存起来，也可以先留在美元账户吃利息。留美元看着利息更高，可要是明年人民币升了值，到期换回来反而可能不如今天早换合算。",
          bridgeToFormal: "把两种方案统一折算成一年后到手的本币金额，就能算出留汇最多能扛住多少外币贬值。结汇时点不同，外汇现货市场的买卖力量也会随之改变。",
        },
        summaryLine:
          "出口商赚到美元后并非必须立刻换成人民币；只要美元利息远高于本币利息，留存美元吃息就是极理性的财务选择。",
        paragraphs: [
          "理解中国或东亚顺差国汇率的关键细节，是区分“海关贸易顺差”和“银行代客结汇”。出口企业把货卖给欧美客户、收到 100 万美元货款后，面临一个非常现实的财务选择题：是今天就去银行结汇换成人民币存起来，还是把这 100 万美元先留在美元存款账户里吃高息？",
          "当美元无风险利率大幅高于本币利率时，只要出口商判断未来一年本币升幅跑不赢这笔利差，就会倾向于“只收汇、不结汇”。在海关统计里这是实打实的贸易顺差，但在境内银行间外汇市场上，它并未转化为买入本币的真实成交。一旦美元降息预期升温、本币开始走强并击穿盈亏平衡线，前期囤积的未结汇美元集中涌入结汇，又会迅速放大本币的双向弹性。",
        ],
        workedExample: {
          title: "课堂数值直觉：出口商“留美元吃息 vs 立即结汇”的盈亏平衡点",
          setup:
            "课堂假设（非实时银行挂牌价）：某出口商收到 100 万美元货款，假设 1 年期美元存款利率为 4.80%，本币 1 年期存款利率为 1.50%（名义利差 3.30%）：",
          rows: [
            {
              scenario: "方案 A：立即结汇存本币",
              inputs: "100 万美元按即期汇价换本币 × 1.015",
              result: "本币收益系数 1.0150",
              takeaway: "锁定汇率波动，但放弃了较高的美元利息",
            },
            {
              scenario: "方案 B：留存美元吃高息",
              inputs: "100 万美元 × 1.048（1 年后换回本币）",
              result: "美元本息系数 1.0480",
              takeaway: "相对方案 A 拥有 1.0480 ÷ 1.0150 − 1 = +3.25% 利息缓冲垫",
            },
            {
              scenario: "盈亏平衡临界线",
              inputs: "以每单位本币可兑换的美元金额衡量升值幅度",
              result: "临界升幅 3.25%",
              takeaway: "在忽略费用与风险的简化算例里，只要本币升值低于 3.25%，留汇吃息就更划算；换算成每美元的本币报价，临界跌幅约为 3.15%。",
            },
          ],
          conclusion:
            "未结汇外汇是一座“蓄水池”：利差倒挂期蓄水令顺差无法立刻推升汇率，利差收窄叠加升值预期时开闸放水则容易引发急升。",
        },
        keyTakeaway:
          "看顺差国汇率，不能只盯海关顺差，还要盯本外币利差与银行代客结售汇顺差（结汇率）。",
      },
      {
        id: "m5-1-sec-carry-unwind",
        numberLabel: "§3",
        title: "跨境套息交易平仓：外汇怎样反过来震荡全球股市",
        plainAnalogy: {
          title: "借日元买美元资产，日元突然变贵了",
          story: "你借日元换成美元去投资，突然收到通知要求尽快补钱。偏偏此时美元资产在跌，手里的美元能换回的日元又变少了，你只好卖出更多资产才还得起日元债。",
          bridgeToFormal: "融资货币升值会直接抬高还债成本。当大批借款人同时抛售所持资产、买回融资货币还款时，震荡便会从汇市外溢到全球股市和债市。",
        },
        summaryLine:
          "套息交易赚的是稳定利差，怕的是“利差收窄 + 汇率波动率飙升”双重夹击触发的强制去杠杆。",
        paragraphs: [
          "除了贸易商，外汇市场另一股庞大力量是跨境套息交易（Carry Trade）：全球机构借入低息融资货币（过去几十年最典型的是日元，近年也涉及低息瑞郎或部分离岸融资），兑换成高息美元去买美债或高回报美股科技股。注意，这绝不是“稳赚利差”——它的盈利前提是汇率波动足够小、低息融资货币不突然暴涨。",
          "一旦两个条件同时触发——低息货币央行意外转向鹰派加息，且高息货币国经济数据转弱引发降息预期——同期限利差骤然收窄，融资货币汇率急升。杠杆资金面临“借款利率抬升 + 汇兑亏损 + 抵押资产下跌”三重挤压，被迫在全球抛售流动性最好的科技股、港股或高贝塔资产换回融资货币还债，形成跨市场连锁去杠杆。",
        ],
        comparisonTable: {
          title: "跨境套息“顺风建仓” vs “逆风平仓”的跨市场信号",
          columns: ["观察维度", "套息顺风期（Risk-On）", "套息平仓冲击期（Risk-Off）"],
          rows: [
            [
              "美日短端利差与外汇波动率",
              "利差维持高位、汇率隐含波动率低迷",
              "利差快速收窄、日元隐含波动率骤升",
            ],
            [
              "汇率联动表现",
              "日元缓慢贬值，新兴高息货币稳健",
              "日元急升，同时美元可能对部分新兴货币走强（避险剪刀差）",
            ],
            [
              "全球风险资产",
              "美股高弹性科技股与全球风险资产享廉价流动性顺风",
              "前期拥挤的科技/高贝塔资产无差别遭减仓，需核对持仓佐证",
            ],
          ],
        },
        keyTakeaway:
          "汇率不是孤立的市场：低息融资货币急升叠加利差骤缩时，要第一时间防备全球杠杆资金的跨资产去杠杆外溢。",
      },
    ],
    transferQuestion: {
      id: "tq-m5-1-export-settlement",
      contextLabel: "换素材迁移题 · 顺差国降息与结汇行为",
      scenario:
        "某制造业顺差大国 1–10 月累计贸易顺差同比大增 15%，但同期美联储维持高利率、该国为稳内需连续下调国内利率，导致两国 2 年期国债利差扩大至 320 bp。市场发现银行代客结汇率跌至五年低位。",
      prompt:
        "此时仅凭“贸易顺差创新高”重仓押注该国汇率短期单边暴升，踩了哪两个逻辑坑？什么信号出现才说明“未结汇蓄水池”开始转向推动本币走强？",
      hint: "结合国际收支双账户恒等式（CA vs FA）与出口商结汇盈亏平衡点回答。",
      referenceAnswer:
        "踩了两个坑：第一，只看经常账户顺差，忽略了 320 bp 利差倒挂驱动的资本与金融账户净流出；第二，忽略了出口商在 3.2% 高利差下的理性“只收汇不结汇”行为，顺差并未转化为现货市场对本币的真实买盘。只有当外部央行开启降息周期使利差实质性收窄、且本币出现趋势性走强信号带动银行代客结汇率与远期结汇签约显著回升时，“未结汇蓄水池”才会真正释放为升值动力。",
      keyPrinciple:
        "贸易顺差决定汇率长期底盘，但利差与结汇意愿决定了顺差何时兑现为现货买盘。",
    },
    delayedTransferQuestion: {
      id: "dtq-m5-1-chf-safe-haven",
      contextLabel: "隔周换素材复答 · 瑞士法郎低利率升值悖论",
      scenario:
        "瑞士央行政策利率长期明显低于美联储和欧央行，但每逢全球爆发金融动荡或地缘风险（Risk-Off）时，瑞郎（CHF）往往对美元和欧元大幅升值，甚至迫使瑞士央行出手干预汇市。",
      prompt:
        "用本章“国际收支双账户 + 套息融资回流”框架解释：为什么利率更低的瑞郎，在危机时刻不仅不贬值，反而会急剧升值？",
      hint: "同时考察瑞士的经常账户结构、全球海外资产回流（资本账户逆转）以及低息瑞郎套息盘平仓。",
      referenceAnswer:
        "两股力量在危机时同时把资金推回瑞郎：第一，瑞士常年拥有巨额经常账户顺差与庞大海外净资产（NIIP），平时靠资本账户对外投资保持平衡；危机爆发时瑞士机构抛售海外风险资产将资金撤回本土，导致经常顺差与资本回流同向叠加；第二，平时借入低息瑞郎做套息的杠杆资金在波动率飙升时被迫平仓买回瑞郎还债。两者共振，使低利率的瑞郎在避险期大幅急升。",
      keyPrinciple:
        "在危机避险阶段，低息融资货币的海外资产回流与套息平仓，会迅速压倒静态利差劣势。",
    },
    counterexample: {
      title: "为什么“顺差必升值”或“利差决定一切”单独拿出来都会错？",
      commonClaim: "有人坚信“贸易顺差大本币就一定会升值”，另一派则坚信“谁利息高谁的汇率就一定涨”。",
      whyItFails:
        "顺差派忽略了资本账户外流与企业留汇不结的短期主导力；纯利差派则忽略了高息若源于恶性通胀或财政信用危机（如部分高通胀新兴市场），实际回报与本金信任坍塌照样会令高息货币暴跌，且低息顺差国在避险平仓期会反向急升。",
      boundaryCondition:
        "汇率是“经常账户安全垫 + 真实利差 + 风险偏好/套息波动率”三力合奏的结果，需分清常态套息期与危机避险期。",
    },
    historicalAnchor: {
      era: "1997 亚洲金融危机 & 2024.08 日元套息平仓",
      title: "资本账户逆转与套息去杠杆的两次经典压力测试",
      whatHappened:
        "1997 年东南亚多国在固定汇率下积累了巨额短期外币外债与经常账户逆差，资本突然撤离引发外储耗尽与汇率崩盘；而 2024 年 8 月初，日本央行加息叠加美国就业转弱触发美日利差骤缩，日元短短数周急升逾 10%，引发日经单日暴跌与全球科技股同步剧烈去杠杆。",
      mechanismLesson:
        "前者揭示了“无经常顺差兜底 + 外币短债错配”的资本骤停风险；后者揭示了即便是发达市场低息货币，套息头寸过度拥挤叠加波动率飙升同样会引发跨市场非线性抛压。",
      modernTakeaway:
        "盯住国际收支双账户结构、企业结汇率与美日利差/汇率波动率，才能提前识别汇率端向股市传导的流动性暗流。",
    },
    terms: [
      {
        id: "term-bop-identity",
        term: "国际收支恒等式",
        englishTerm: "Balance of Payments Identity",
        aliases: ["经常账户", "资本与金融账户"],
        shortDefinition:
          "按本章的记号，经常账户、资本账户、非储备金融净流入和净误差与遗漏之和等于官方储备资产交易净增加。",
        intuitionNote: "贸易顺差只是账本左半边，资本项外流过大时本币照样承压。",
      },
      {
        id: "term-fx-settlement",
        term: "结汇意愿与利差锚",
        englishTerm: "FX Settlement Ratio & Rate Differential",
        aliases: ["只收汇不结汇", "结汇率"],
        shortDefinition:
          "出口企业将收到的外汇货款兑换为本币的比例，高度受本外币无风险利差与预期汇率升贬值幅度的盈亏平衡比较影响。",
        intuitionNote: "利差倒挂时未结汇外汇像蓄水池，一旦利差收窄叠加升值预期会集中释放。",
      },
      {
        id: "term-carry-unwind",
        term: "套息交易平仓",
        englishTerm: "Carry Trade Unwind",
        aliases: ["日元套息平仓"],
        shortDefinition:
          "当低息融资货币突然加息或全球避险飙升导致利差收窄与汇价剧震时，杠杆资金被迫卖出高息/风险资产买回低息货币还债的连锁去杠杆过程。",
        intuitionNote: "归因套息平仓需同时验证利差收敛、波动率跳升与持仓佐证，而非只看单日汇率涨跌。",
      },
    ],
    attachedCases: [],
    source: "builtin",
    updatedAt: "2026-11-28T14:00:00.000Z",
  },
  {
    chapterKey: "valuation-discount-vs-cashflow",
    moduleId: "mod-valuation-cycle-mismatch",
    orderInModule: 1,
    chapterNumber: "M6.1",
    title: "贴现率与现金流的拔河：股债为何有时同涨同跌？",
    subtitle:
      "从久期算例到 2022 年股债双杀，分清债券何时能保护股票、何时一起承压",
    readingMinutes: 6,
    prerequisites: ["inflation-slowdown-real-rates"],
    status: "published",
    corePuzzle:
      "过去二十年，不少教材把“股债跷跷板”奉为铁律——股市下跌时，买国债就能对冲风险。可 2022 年纳斯达克指数大跌逾三成，长期美债却同步暴跌，让大量 60/40 组合投资者措手不及。负相关为何突然失效？",
    coreThesis:
      "股债相关性并非永恒常数，而取决于主导市场的宏观冲击类型。增长放缓占主导时，股债往往负相关；通胀与贴现率冲击占主导时，股票与债券共用同一个折现率分母，因而容易同涨同跌。",
    learningGoals: [
      "亲手算清“1 年现金流 vs 10 年远期现金流”对贴现率上行的敏感度差距（久期效应）",
      "用“增长冲击 vs 通胀冲击”两分法解释股债负相关与正相关的切换条件",
      "在日常读研报时能迅速区分：今天的利率变动是分母冲击，还是分子预警",
    ],
    prerequisiteBlocks: [
      {
        title: "未来的钱，必须折算回今天再比价",
        plainExplanation: "把未来到账的钱除以资金增长倍数，就得到它在今天的价值。投资者要求的回报门槛越高，同一笔固定付款在今天就越不值钱。",
        lifeExample: "如果你要求一年有 5% 的回报，明年到手的 105 元，放在今天就正好值 100 元。",
      },
      {
        title: "收钱越晚，现值越经不起利率折腾",
        plainExplanation: "利率一变，每多等一年就得多按新利率折算一轮。收款日期排得越远，固定付款对利率变动的反应通常越剧烈。",
        lifeExample: "利率从 4% 升到 6% 时，一年后收的 100 元现值只少约 2 元，可十年后收的 100 元现值却一下少约 12 元。",
      },
      {
        title: "分散配置管不管用，要看有没有共同天敌",
        plainExplanation: "两类资产的价格有时一涨一跌、互相兜底，有时却会同向波动。一旦冒出同时打击两者的共同因素，分散效果就会大打折扣。",
        lifeExample: "下雨天雨伞卖得好、冷饮卖得少，两家正好互补；可要是整条街整修封路、顾客都进不来，两家摊位就可能一块冷清。",
      },
    ],
    sections: [
      {
        id: "m6-1-sec-duration",
        numberLabel: "§1",
        title: "久期的本质：现金流越靠后，对贴现率越敏感",
        plainAnalogy: {
          title: "同样兑 100 元，一年期与十年期兑换券",
          story: "两张券到期都能兑 100 元，一张明年到期，一张得等十年。银行一提高存款利率，你现在只需存更少的本金，十年后也能滚出 100 元——因此你对十年期券的砍价幅度会比一年期大得多。",
          bridgeToFormal: "往今天折现时，贴现因子要按等待年数连乘很多次。现金流落袋越晚，贴现率上调对现值的比例冲击通常越大。",
        },
        summaryLine:
          "高估值成长股和长期国债表面上风马牛不相及，在定价公式里却共享“长久期”基因。",
        paragraphs: [
          "无论是债券还是股票，内在价值都可以写成未来各期现金流按贴现率折算回今天的加总。区别只在于现金流什么时候落袋：传统高股息成熟公司像短久期债券，大部分现金流在未来几年就能收到；而尚未大规模兑现利润的高成长科技股，像 10 年甚至 30 年期的零息长债，大头现金流都在遥远的未来。",
          "复利的力量让分母的变化被时间成倍放大。下面这组纯算术对照最能建立直觉：同样是未来收到 100 元、同样遭遇贴现率从 4% 抬升到 6%（+200 bp），1 年后到账的钱几乎没怎么缩水，而 10 年后才到账的钱直接蒸发了超过 17%。",
        ],
        formulaBlock: {
          title: "单笔现金流的现值与贴现率敏感度",
          formula: String.raw`V_0=\frac{\mathrm{CF}_T}{(1+k)^T}, \qquad -\frac{1}{V_0}\frac{\partial V_0}{\partial k}=\frac{T}{1+k}`,
          variableNotes: [
            { symbol: "V_0", meaning: "这笔未来付款折算到今天的价值。" },
            { symbol: String.raw`\mathrm{CF}_T`, meaning: "第 T 年到账的固定现金流。" },
            { symbol: "k, T", meaning: "按年计的贴现率与距离收款的年数；右式越大，贴现率小幅上升时现值跌得越狠。" },
          ],
          boundaryNote: "右侧敏感度以现金流固定不变为前提；若利率变动幅度较大，直接用变动前后的贴现率分别重算现值更准确。",
        },
        workedExample: {
          title: "课堂数值直觉：贴现率从 4% 升至 6%，短久期 vs 长久期",
          setup:
            "课堂假设（非真实行情）：比较两项都在到期时一次性支付 100 元现金流的资产，观察贴现率由 4% 上行至 6% 时的现值变化：",
          rows: [
            {
              scenario: "1 年期现金流（短久期）",
              inputs: "100 ÷ 1.04 → 100 ÷ 1.06",
              result: "96.15 → 94.34 元 (-1.9%)",
              takeaway: "资金很快落袋，贴现率上行伤害很小",
            },
            {
              scenario: "10 年期现金流（长久期）",
              inputs: "100 ÷ 1.04¹⁰ → 100 ÷ 1.06¹⁰",
              result: "67.56 → 55.84 元 (-17.3%)",
              takeaway: "现金流越靠后，贴现率抬升造成的杀估值越剧烈",
            },
          ],
          conclusion:
            "当通胀迫使无风险实际利率快速上移时，长期国债与高估值远期成长股同时承受剧烈的分母压缩，天然呈现“同跌”。",
        },
        keyTakeaway:
          "久期越长，贴现率分母变化对价格的杠杆放大效应越强。",
      },
      {
        id: "m6-1-sec-regime",
        numberLabel: "§2",
        title: "增长冲击 vs 通胀冲击：股债跷跷板的开关",
        plainAnalogy: {
          title: "入股一家旺铺，与买一张固定借条",
          story: "商圈客流下滑时，店铺未来盈利看淡，股权自然不好卖；但如果大家同时愿意接受更低的利息，一张固定还款的借条反而更值钱。可换作物价一路上涨，投资者把两边的回报门槛一起抬高，铺子股份和借条的出价就可能双双下跌。",
          bridgeToFormal: "增长走弱首先打击股票的预期现金流，利率路径则牵动国债价格；而通胀推动贴现率上行时，股债共用同一个分母，估值很容易一起承压。",
        },
        summaryLine:
          "只有当低通胀允许央行在经济转弱时降息救市，国债才是股票的可靠安全垫。",
        paragraphs: [
          "为什么 2000–2020 年代多数时候“股跌债涨”？因为那二十年全球处于低通胀环境，市场主要担心的是增长放缓或衰退（分子冲击）。一旦增长转弱，企业盈利预期下调导致股市下跌，同时央行迅速降息压低利率，国债价格大涨，完美对冲了股市回撤。",
          "但一旦宏观环境切回“高通胀 + 央行被迫紧缩”，主导变量从分子变成了分母（贴现率冲击）：通胀越高，利率被迫抬得越高，国债下跌；与此同时高利率既压缩股票估值分母又威胁后续盈利，股市同步下跌——股债跷跷板立刻反转为“股债双杀”。",
        ],
        comparisonTable: {
          title: "两种宏观机制下的股债相关性",
          columns: ["主导宏观冲击", "股票与长期国债走势", "组合对冲策略要点"],
          rows: [
            [
              "低通胀下的增长放缓（分子主导）",
              "股跌债涨（负相关，跷跷板成立）",
              "长久期国债提供有效避险缓冲",
            ],
            [
              "高通胀下的利率紧缩（分母主导）",
              "股债同跌（正相关，久期双杀）",
              "缩短债券久期、增加现金/短债、转向短久期现金流资产",
            ],
          ],
        },
        keyTakeaway:
          "买国债对冲股票前，先确认当前宏观主矛盾是“怕衰退”还是“怕通胀”。",
      },
    ],
    transferQuestion: {
      id: "tq-m6-1-style-rotation",
      contextLabel: "换素材迁移题 · 行业风格分化",
      scenario:
        "假设某季度因关税与供应链扰动导致通胀预期抬头，10 年期实际利率在两周内急升 45 bp，但短期经济需求尚未明显失速。",
      prompt:
        "对比 A 公司（高股息能源/电信巨头，当期自由现金流充沛）与 B 公司（高成长 AI 软件商，80% 估值来自 5 年后的远期盈利预测），哪家更易承受估值回撤？为什么？",
      hint: "把两家公司分别映射到 §1 算例里的“短久期现金流”与“长久期现金流”。",
      referenceAnswer:
        "B 公司（远期盈利占比高的 AI 软件商）更易承受剧烈估值回撤。因为实际利率急升 45 bp 属于典型的分母（贴现率）冲击，现金流越集中在多年以后，复利折现放大效应越剧烈；而 A 公司大部分现金流在近几年通过分红和回购兑现，久期短得多，同时若通胀伴随名义收入抬升，其分子端还有一定抗通胀缓冲。",
      keyPrinciple:
        "股票也有“隐含久期”：近端现金流占比越高，抗贴现率冲击能力越强。",
    },
    delayedTransferQuestion: {
      id: "dtq-m6-1-treasury-vs-hy-recession",
      contextLabel: "隔周换素材复答 · 衰退冲击下的国债 vs 高收益信用债",
      scenario:
        "换到典型通缩衰退冲击（如 2008 年全球金融危机或 2020 年 3 月初流动性冻结后的政策救市窗口）：企业盈利预期大幅下修、股市重挫，央行紧急大幅降息，无风险 10 年期国债大涨，但高收益企业债（垃圾债）却与股票一起大跌。",
      prompt:
        "同样是固定收益债券，为什么在增长衰退冲击下，长久期国债发挥了“跷跷板保护垫”作用，而高收益信用债却失去了保护功能？",
      hint: "把企业债的贴现率拆成“无风险国债利率 + 信用利差（违约风险溢价）”。",
      referenceAnswer:
        "因为企业债的折现率等于“无风险利率 + 信用利差”。在通缩衰退冲击下，虽然央行降息压低了无风险国债利率（利好无违约风险的国债大涨），但企业违约担忧导致高收益信用利差急剧走阔，其抬升幅度往往盖过无风险利率的降幅，因此垃圾债与股票在分子端（盈利/偿债能力恶化）同源受创、同步下跌。",
      keyPrinciple:
        "真正能在衰退期对冲股市的“债”是高信用等级无风险国债，而不是隐含高股票贝塔的信用垃圾债。",
    },
    counterexample: {
      title: "为什么“股债 60/40 永远天然对冲”会失效？",
      commonClaim: "只要把资产按 60% 股票、40% 长期国债配置，股市下跌时国债就一定会上涨来保护组合。",
      whyItFails:
        "股债负相关依赖“通胀温和可控”这一隐含前提。在高通胀迫使央行激进加息的环境下，股票和长债面对的是同一个敌人（贴现率飙升），相关性便会由负转正。",
      boundaryCondition:
        "通胀中枢高于央行目标且通胀波动率高企时，长久期国债的股市对冲属性会显著衰减。",
    },
    historicalAnchor: {
      era: "2022 · 全球通胀再燃与股债双杀",
      title: "美股与美债罕见同步大跌的历史一课",
      whatHappened:
        "2022 年美国通胀攀升至 40 年高位，美联储在一年内将政策利率从接近 0% 急加至 4% 以上。全年标普 500 指数下跌约 19%，美国长期国债价格同步重挫逾 25%。",
      mechanismLesson:
        "这并非市场失灵，而是贴现率冲击同时压缩了债券票息现值与高估值股票的远期盈利倍数，令传统长久期股债组合遭遇罕见双边回撤。",
      modernTakeaway:
        "配置资产前必须先判断宏观体制（通胀体制 vs 通缩/增长体制），而非把过去二十年的经验相关性当成永恒定律。",
    },
    terms: [
      {
        id: "term-equity-duration",
        term: "权益久期",
        englishTerm: "Equity Duration",
        aliases: ["长久期成长股", "久期"],
        shortDefinition:
          "衡量股票价格对贴现率（利率）变动敏感度的直觉标尺：现金流兑现越靠后的成长股，久期越长、对利率越敏感。",
        intuitionNote: "高估值科技股在利率急升期往往表现得像一根高波动的超长期债券。",
      },
      {
        id: "term-stock-bond-correlation",
        term: "股债相关性体制",
        englishTerm: "Stock-Bond Correlation Regime",
        aliases: ["股债跷跷板"],
        shortDefinition:
          "股票与国债价格同向还是反向波动的统计关系，核心取决于增长冲击（负相关）还是通胀/贴现率冲击（正相关）占主导。",
        intuitionNote: "相关性会随通胀中枢切换，切忌拿低通胀时期的经验硬套高通胀周期。",
      },
    ],
    attachedCases: [],
    source: "builtin",
    updatedAt: "2026-11-28T09:00:00.000Z",
  },
];

const REDIS_KEY = "dailydesk:curriculum:v1";
const LOCAL_FILE_PATH = path.join(
  process.cwd(),
  ".data",
  "curriculum-chapters.json"
);

const globalCurriculum = globalThis as unknown as {
  __dailyDeskCurriculum?: StandingCurriculumChapter[];
  __dailyDeskCurriculumWriteChain?: Promise<void>;
};

function enqueueCurriculumWrite<T>(task: () => Promise<T>): Promise<T> {
  const base =
    globalCurriculum.__dailyDeskCurriculumWriteChain ?? Promise.resolve();
  const next = base.then(task, task);
  globalCurriculum.__dailyDeskCurriculumWriteChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function redisRequest(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result: unknown };
  return data.result;
}

async function atomicWriteJson(filePath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tmpPath, filePath);
}

async function readStoredChapters(): Promise<StandingCurriculumChapter[]> {
  const mode: StorageMode = getStorageMode();

  if (mode === "upstash-redis") {
    try {
      const raw = await redisRequest(["GET", REDIS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return JSON.parse(raw) as StandingCurriculumChapter[];
      }
      return [];
    } catch {
      return globalCurriculum.__dailyDeskCurriculum ?? [];
    }
  }

  if (mode === "local-file") {
    try {
      const raw = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as StandingCurriculumChapter[])
        : [];
    } catch {
      return [];
    }
  }

  return globalCurriculum.__dailyDeskCurriculum ?? [];
}

async function writeStoredChapters(
  chapters: StandingCurriculumChapter[]
): Promise<void> {
  const mode: StorageMode = getStorageMode();
  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(chapters)]);
    return;
  }
  if (mode === "local-file") {
    await atomicWriteJson(LOCAL_FILE_PATH, chapters);
    return;
  }
  globalCurriculum.__dailyDeskCurriculum = chapters;
}

function mapTopicToModule(
  topicId: PrimerTopicId,
  briefing?: DailyBriefing
): CurriculumModuleId {
  const hintText = `${briefing?.primerChapter?.chapterKey ?? ""} ${briefing?.primerChapter?.title ?? ""} ${briefing?.topic ?? ""} ${briefing?.headline ?? ""}`;

  // Dedicated M4 mapping for fiscal deficit / treasury supply / term premium topics
  if (
    /fiscal|deficit|term-premium|财政|赤字|国债供给|发债|期限溢价|挤出/i.test(
      hintText
    )
  ) {
    return "mod-fiscal-bond-pricing";
  }

  // Dedicated M5 mapping for trade balance / FX / tariff / carry trade topics
  if (
    topicId === "fx-crossborder" ||
    /bop|carry|汇率|顺差|结汇|国际收支|套息/i.test(hintText)
  ) {
    return "mod-fx-balance-of-payments";
  }

  switch (topicId) {
    case "inflation-policy":
      return "mod-inflation-real-rates";
    case "growth-credit":
      return "mod-central-bank-credit";
    case "industry-earnings":
      return "mod-micro-incentives";
    case "rates-valuation":
    case "market-microstructure":
    default:
      return "mod-valuation-cycle-mismatch";
  }
}

function buildEvidenceSnapshot(b: DailyBriefing): FrozenEvidenceItem[] {
  const evMap = new Map(
    (b.evidence ?? []).map((ev) => [ev.id, ev] as const)
  );
  return (b.verifiedFacts ?? []).slice(0, 4).map((fact) => {
    const firstEv = fact.evidenceIds
      .map((eid) => evMap.get(eid))
      .find(Boolean);
    return {
      id: fact.id,
      text: fact.text,
      metric: fact.metric || fact.metricSpec?.value,
      source: firstEv?.source,
      url: firstEv?.url,
      period: firstEv?.period || fact.metricSpec?.period,
    };
  });
}

function briefingChapterToStanding(
  b: DailyBriefing
): StandingCurriculumChapter | null {
  const ch = b.primerChapter;
  if (!ch) return null;

  const moduleId = mapTopicToModule(ch.topicId, b);
  const firstQuestion = ch.readingQuestions[0];

  return {
    chapterKey: ch.chapterKey,
    moduleId,
    orderInModule: 2,
    chapterNumber: ch.chapterNumber || "Case",
    title: ch.title,
    subtitle: ch.subtitle || `由 ${b.editionDate} 期研报沉淀的常设理论章`,
    readingMinutes: ch.readingMinutes || 6,
    prerequisites: ch.prerequisiteChapterKeys ?? [],
    status: "published",
    corePuzzle: ch.puzzleLead,
    coreThesis:
      ch.sections[0]?.keyTakeaway ||
      ch.sections[0]?.summaryLine ||
      ch.subtitle ||
      ch.title,
    learningGoals: ch.learningGoals ?? [],
    prerequisiteBlocks: ch.prerequisiteBlocks,
    sections: ch.sections ?? [],
    transferQuestion: {
      id: `tq-${ch.chapterKey}`,
      contextLabel: "换素材迁移思考 · 结合同期研报",
      scenario: `结合《${b.editionDate}》真实新闻线索：${b.headline}`,
      prompt:
        firstQuestion?.question ||
        "若换到另一个主要经济体或不同通胀阶段，本章核心推导需要修正哪条前提？",
      hint:
        firstQuestion?.whyItMatters ||
        "先检查驱动变量是利率分母还是盈利分子，再检查跨市场信用与广度信号。",
      referenceAnswer:
        b.drill?.referenceAnswer ||
        "必须同步对照实际收益率、信用利差、上涨广度与盈利一致预期修正，避免凭单一资产单日波动倒推宏观机制。",
      keyPrinciple:
        b.drill?.keyTakeaway ||
        "所有宏观传导链都有明确前提条件，迁移到新案例时必须先校验前提是否成立。",
    },
    counterexample: {
      title: "本章推导的边界与反例",
      commonClaim: `仅凭单一指标或单日反弹就断言「${ch.title}」的结论无条件成立。`,
      whyItFails:
        ch.caseStudy?.missingEvidenceNote ||
        ch.advancedBox?.pitfallWarning ||
        "忽略同时间窗口的信用利差、盈利预期修正与跨市场流动性约束，极易把短期仓位回补误判为趋势反转。",
      boundaryCondition:
        "任何理论章机制都需要同窗价格与基本面交叉确认，证据缺失时应标明待核验而非强行下结论。",
    },
    historicalAnchor: {
      era: "历史机制对照",
      title: "2022–2024 高波动利率重估周期",
      whatHappened:
        "在通胀黏性与利率路径反复重估阶段，美股科技与跨市场成长资产多次出现单日剧烈反弹与二次回踩。",
      mechanismLesson:
        "能否从短线空头回补过渡到趋势修复，最终取决于实际收益率企稳后是否出现盈利预期上修与板块广度扩散。",
      modernTakeaway:
        "用本章情景对照表跟踪后续 2–3 个交易日与月度数据窗口，是过滤高波噪声最可靠的方法。",
    },
    terms: ch.terms ?? [],
    attachedCases: [
      {
        briefingId: b.id,
        editionDate: b.editionDate,
        headline: b.headline,
        caseNote: ch.caseStudy?.title,
        evidenceSnapshot: buildEvidenceSnapshot(b),
      },
    ],
    source: "briefing_sync",
    updatedAt: b.publishedAt || new Date().toISOString(),
  };
}

function mergeChapterLists(
  stored: StandingCurriculumChapter[],
  briefings: DailyBriefing[]
): { merged: StandingCurriculumChapter[]; changed: boolean } {
  const byKey = new Map<string, StandingCurriculumChapter>();

  // 1. Seed built-in flagship standing chapters first
  for (const ch of BUILTIN_CHAPTERS) {
    byKey.set(ch.chapterKey, {
      ...ch,
      attachedCases: [...ch.attachedCases],
    });
  }

  // 2. Overlay persisted chapters from .data/curriculum-chapters.json (preserves history beyond 120 briefings)
  for (const ch of stored) {
    const existing = byKey.get(ch.chapterKey);
    if (!existing) {
      byKey.set(ch.chapterKey, {
        ...ch,
        attachedCases: [...(ch.attachedCases ?? [])],
      });
    } else if (ch.source === "manual") {
      byKey.set(ch.chapterKey, ch);
    } else {
      // Preserve attached cases & merged extra terms from disk while keeping latest builtin prose upgrades
      const caseMap = new Map<string, AttachedBriefingCase>();
      for (const c of [...existing.attachedCases, ...(ch.attachedCases ?? [])]) {
        caseMap.set(c.briefingId, c);
      }
      const termMap = new Map<string, PrimerInlineTerm>();
      for (const t of [...existing.terms, ...(ch.terms ?? [])]) {
        if (t.id && !termMap.has(t.id)) {
          termMap.set(t.id, t);
        }
      }
      byKey.set(ch.chapterKey, {
        ...existing,
        terms: Array.from(termMap.values()),
        attachedCases: Array.from(caseMap.values()).sort((a, b) =>
          b.editionDate.localeCompare(a.editionDate)
        ),
      });
    }
  }

  // 3. Merge chapters & attached cases from current briefings
  for (const b of briefings) {
    if (!b.primerChapter) continue;
    const key = b.primerChapter.chapterKey;
    const existing = byKey.get(key);
    const caseRef: AttachedBriefingCase = {
      briefingId: b.id,
      editionDate: b.editionDate,
      headline: b.headline,
      caseNote: b.primerChapter.caseStudy?.title,
      evidenceSnapshot: buildEvidenceSnapshot(b),
    };

    if (existing) {
      const existingCaseIdx = existing.attachedCases.findIndex(
        (c) => c.briefingId === b.id
      );
      if (existingCaseIdx === -1) {
        existing.attachedCases = [caseRef, ...existing.attachedCases].sort(
          (a, c) => c.editionDate.localeCompare(a.editionDate)
        );
      } else {
        const nextCases = [...existing.attachedCases];
        nextCases[existingCaseIdx] = caseRef;
        existing.attachedCases = nextCases.sort((a, c) =>
          c.editionDate.localeCompare(a.editionDate)
        );
      }

      // Append any newly introduced terms without overwriting curated builtin prose/transfer/counterexample/history
      if (b.primerChapter.terms && b.primerChapter.terms.length > 0) {
        const seenTermIds = new Set(existing.terms.map((t) => t.id));
        const extraTerms = b.primerChapter.terms.filter(
          (t) => t.id && !seenTermIds.has(t.id)
        );
        if (extraTerms.length > 0) {
          existing.terms = [...existing.terms, ...extraTerms];
        }
      }
    } else {
      const converted = briefingChapterToStanding(b);
      if (converted) {
        byKey.set(key, converted);
      }
    }
  }

  const moduleOrder = new Map(CURRICULUM_MODULES.map((m) => [m.id, m.order]));
  const merged = Array.from(byKey.values()).sort((a, b) => {
    const moDiff =
      (moduleOrder.get(a.moduleId) ?? 99) - (moduleOrder.get(b.moduleId) ?? 99);
    if (moDiff !== 0) return moDiff;
    return a.orderInModule - b.orderInModule;
  });

  const changed = JSON.stringify(stored) !== JSON.stringify(merged);
  return { merged, changed };
}

export async function listCurriculumData(): Promise<CurriculumDataset> {
  return enqueueCurriculumWrite(async () => {
    const [stored, briefings] = await Promise.all([
      readStoredChapters(),
      listBriefings(),
    ]);

    const { merged, changed } = mergeChapterLists(stored, briefings);
    if (changed) {
      await writeStoredChapters(merged).catch(() => {});
    }

    const termIds = new Set<string>();
    let syncedCases = 0;
    for (const ch of merged) {
      syncedCases += ch.attachedCases.length;
      for (const t of ch.terms) termIds.add(t.id);
    }

    return {
      modules: CURRICULUM_MODULES,
      chapters: merged,
      stats: {
        totalModules: CURRICULUM_MODULES.length,
        publishedChapters: merged.filter((c) => c.status === "published").length,
        syncedBriefingCases: syncedCases,
        totalTerms: termIds.size,
      },
      storageMode: getStorageMode(),
    };
  });
}

export async function syncBriefingChapterToCurriculum(
  briefing: DailyBriefing
): Promise<void> {
  if (!briefing.primerChapter) return;
  await enqueueCurriculumWrite(async () => {
    const stored = await readStoredChapters();
    const { merged, changed } = mergeChapterLists(stored, [briefing]);
    if (changed) {
      await writeStoredChapters(merged);
    }
  });
}

export async function upsertStandingChapter(
  incoming: StandingCurriculumChapter
): Promise<StandingCurriculumChapter> {
  return enqueueCurriculumWrite(async () => {
    const stored = await readStoredChapters();
    const idx = stored.findIndex((c) => c.chapterKey === incoming.chapterKey);
    const normalized: StandingCurriculumChapter = {
      ...incoming,
      source: incoming.source || "manual",
      updatedAt: new Date().toISOString(),
    };

    if (idx === -1) {
      await writeStoredChapters([...stored, normalized]);
    } else {
      const next = [...stored];
      next[idx] = normalized;
      await writeStoredChapters(next);
    }
    return normalized;
  });
}
