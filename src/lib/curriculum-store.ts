import fs from "fs/promises";
import path from "path";
import type {
  DailyBriefing,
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
    chapterKey: "inflation-slowdown-real-rates",
    moduleId: "mod-inflation-real-rates",
    orderInModule: 1,
    chapterNumber: "M2.1",
    title: "通胀同比放缓后，实际利率一定会下行吗？",
    subtitle:
      "拆穿“CPI 同比回落 → 实际利率必降 → 利好成长股”的直觉陷阱：基数效应、费雪恒等式与央行滞后反应",
    readingMinutes: 7,
    prerequisites: ["mod-micro-incentives"],
    status: "published",
    corePuzzle:
      "市场里最常见的一句口头禅是：“美国 CPI 同比降下来了，通胀退烧，实际利率肯定要往下走，赶紧买长久期资产。”但翻看真实美债数据（FRED `DFII10`），你会反复看到反直觉的画面：CPI 同比确实比上月放缓了，10 年期实际利率却纹丝不动，甚至反向走高。为什么？",
    coreThesis:
      "实际利率 = 名义利率 − 预期通胀补偿；当通胀回落快于名义利率、或回落主要来自去年高基数而非当月环比降温时，实际利率不仅不会下降，反而可能被动抬升。",
    learningGoals: [
      "把 CPI 同比变化精确拆成“当月新环比动能”与“去年同月退出窗口的基数效应”两项",
      "用费雪恒等式看懂：为什么“通胀预期掉得比名义利率更快”反而会推高实际利率",
      "学会结合央行反应函数、国债供给与预期差判断 CPI 发布日 DFII10 的真实方向",
    ],
    sections: [
      {
        id: "m2-1-sec-base-effect",
        numberLabel: "§1",
        title: "先拆 CPI 同比：真降温，还是去年基数太高？",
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
        summaryLine:
          "实际利率取决于名义利率与通胀补偿的相对变动速度，而不是通胀单一方向。",
        paragraphs: [
          "根据宏观金融学最基础的费雪恒等式，我们在行情软件看到的 10 年期名义美债收益率，可以近似拆成两半：剔除通胀后的真实无风险回报（即 TIPS 对应的 10 年期实际利率 `DFII10`），加上市场对未来通胀的补偿（盈亏平衡通胀 Breakeven）。",
          "把公式移项就一目了然：`实际利率 ≈ 名义利率 − 通胀补偿`。假设今天公布的 CPI 让市场下调了未来通胀预期，通胀补偿下降了 10 个基点（-10 bp）；但如果美联储表态依然偏鹰、或财政发债压力把名义利率只拉低了 4 个基点（-4 bp），那么相减的结果反而是实际利率上升 6 个基点（+6 bp）！",
          "这就是为什么“通胀回落”与“实际利率下行”之间隔着一道关键阀门：**名义利率有没有跌得比通胀预期更快**。只有当市场确信央行将因此更快降息（把名义利率压低得更多），实际利率才会真正往下走。",
        ],
        formulaBlock: {
          title: "费雪恒等式移项（实际利率决定式）",
          formula: "实际利率 r_real ≈ 名义利率 i_nominal − 盈亏平衡通胀 π_be",
          variableNotes: [
            {
              symbol: "名义利率 i_nominal",
              meaning: "受政策利率路径预期、经济增长预期与国债供需期限溢价共同牵引",
            },
            {
              symbol: "盈亏平衡通胀 π_be",
              meaning: "同期限名义国债与 TIPS 收益率之差，混含通胀风险溢价与流动性折价",
            },
          ],
          boundaryNote:
            "若央行因担心通胀反复而推迟降息（被动紧缩），通胀下降反而会让真实借贷成本越来越紧。",
        },
        keyTakeaway:
          "通胀退烧时，如果名义利率跟跌慢于通胀预期（或政策保持按兵不动），实际利率会不降反升。",
      },
      {
        id: "m2-1-sec-reaction",
        numberLabel: "§3",
        title: "发布日实盘定价：三条决定 DFII10 方向的检查项",
        summaryLine:
          "把理论落到 FRED 实盘核验：区分“同比低于上月”和“低于市场发布前预期”。",
        paragraphs: [
          "把前两节合在一起，到了真实交易日，决定 `DFII10` 是涨还是跌的核心有三件事：第一，实际公布值相对发布前一致预期有没有更低（如果市场早已押注同比从 3.2% 降到 2.9%，实际只降到 3.0%，虽然同比放缓了，但相对预期反而偏热，实际利率会跳涨）；第二，核心服务通胀与环比动能有没有同步降温；第三，同窗是否叠加了财政发债增供或强劲就业数据。",
          "在 DailyDesk 的「回访」板块中，我们已经把“美国 CPI 同比放缓后，10Y 实际利率 `DFII10` 是否必然下行？”做成了一条可一键直连 FRED 官方 CSV（`CPIAUCNS` + `DFII10`）的程序化核验条目，你可以随时用最新官方数据亲手验证这条结论。",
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
        "换到拉美某大型新兴经济体（如 2023–2024 年的巴西/墨西哥周期）：该国 CPI 同比从 6.8% 连续三个月放缓至 5.2%，但财政赤字偏高且核心服务通胀仍具粘性，央行选择将政策利率按兵不动维持在 11.0% 高位。",
      prompt:
        "在此期间，该国实体企业面对的“真实借贷利率”是变松了还是变紧了？为什么股票市场往往不会因为“CPI 同比连降三月”就立刻全面走牛？",
      hint: "把名义政策利率（11.0%）与正在下降的通胀率（6.8% → 5.2%）代入费雪恒等式，看实际利率的差值变化。",
      referenceAnswer:
        "真实借贷利率反而明显变紧了（发生被动紧缩）。当名义利率固定在 11.0% 不动、而通胀从 6.8% 回落到 5.2% 时，事前/事后实际利率近似从约 4.2% 被动抬升至约 5.8%（+160 bp）。真实资金成本上升反而压缩实体投资与企业估值，因此仅靠“通胀同比连降”不足以驱动宽松牛市，必须等央行确认核心粘性消退并开启名义利率下调。",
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
    title: "央行“放水”投放准备金，为什么物价和实体有时纹丝不动？",
    subtitle:
      "区分央行资产负债表与商业银行信用创造：为什么基础货币不等于流进实体经济的花钱能力",
    readingMinutes: 6,
    prerequisites: ["inflation-slowdown-real-rates"],
    status: "published",
    corePuzzle:
      "每逢央行宣布降准、MLF 加量或量化宽松（QE），社交媒体总会刷屏“大放水来了、通胀和全面牛市稳了”。可现实里却常出现另一种景象：银行间利率跌到地板，实体物价和消费却依旧偏冷。央行印出来的钱到底停在了哪里？",
    coreThesis:
      "央行只能直接创造银行体系内部的“准备金（基础货币）”，而能直接买商品和资产的“广义货币（存款）”主要由商业银行向企业和居民放贷创造；当私营部门忙着还债而非借钱时，准备金会淤积在银行账上，无法转化为广义信用扩张。",
    learningGoals: [
      "分清“准备金（基础货币）”与“企业和居民存款（广义货币）”两张不同资产负债表",
      "理解“贷款创造存款”机制，知道央行降准降息只是提供条件而非强制信用扩张",
      "掌握区分“金融空转”与“实体信用重启”的三项观测指标",
    ],
    sections: [
      {
        id: "m3-1-sec-two-monies",
        numberLabel: "§1",
        title: "两层货币：准备金留在银行间，存款才进实体",
        summaryLine:
          "央行买卖国债或降准改变的是银行在央行的准备金余额，普通人和企业不能拿着准备金去买菜。",
        paragraphs: [
          "现代信用货币体系是双层结构：第一层是央行与商业银行之间的结算货币，叫“准备金”（Reserve）；第二层才是企业和居民手里真正用来消费、投资和买股票的银行存款（广义货币 M2 的核心主体）。",
          "当央行在公开市场买进国债或下调法定存款准备金率时，商业银行账上可用的超额准备金立刻变多，银行间同业拆借利率随之下行。但请注意：此时企业和老百姓手里的存款并没有自动增加，除非有企业愿意扩产借钱、或者居民愿意按揭买房，商业银行才会通过放出一笔贷款，在借款人账户上同步记出一笔新存款。",
        ],
        formulaBlock: {
          title: "广义货币与准备金的传导关系",
          formula: "广义货币 M2 = 基础货币（准备金 + 现金） × 货币乘数 m",
          variableNotes: [
            {
              symbol: "基础货币（央行可控）",
              meaning: "央行通过降准、再贷款、买债（QE）直接投放的银行体系流动性",
            },
            {
              symbol: "货币乘数 m（内生决定）",
              meaning: "取决于银行放贷意愿与企业/居民真实借贷需求，并非固定常数",
            },
          ],
          boundaryNote:
            "当私营部门借贷意愿极弱时，基础货币扩张往往伴随着货币乘数同步下滑，两者相抵。",
        },
        keyTakeaway:
          "央行给的是“弹药库存”（准备金），但是否开火取决于实体部门有没有盈利预期和借贷意愿。",
      },
      {
        id: "m3-1-sec-balance-sheet",
        numberLabel: "§2",
        title: "当资产负债表受损：低利率为什么拉不动信贷？",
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
        "关键差别在于基础货币有没有转化为实体部门的广义活期存款（M2/M1）与真实支出。2009–2013 年次贷危机后，银行与美国家庭忙于修补资产负债表、谨慎放贷，QE 买债创造的巨额准备金大部分淤积在银行体系内（超额准备金飙升、货币乘数塌陷）；而 2020–2021 年财政部直接向居民发放现金支票与企业补贴，由美联储配合购债融资，资金绕过银行惜贷环节直接变成居民手里的活期存款并叠加供应链受限，迅速引爆广义物价上涨。",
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
    title: "财政发债扩张，为什么有时推高长端利率、有时却托底股市？",
    subtitle:
      "从国债久期供给到卡莱茨基利润恒等式：拆清财政赤字在“分母（期限溢价）”与“分子（企业名义盈利）”之间的双向拉扯",
    readingMinutes: 7,
    prerequisites: ["reserves-credit-creation"],
    status: "published",
    corePuzzle:
      "每当大国政府宣布扩大财政赤字、增发数万亿国债，市场上立刻吵成两派：债市空头警告“天量发债会吸干流动性、推高长端利率砸盘估值”，股市多头却欢呼“财政花出去的钱最终都会变成企业营收和利润”。同一份财政预算，为什么有时吓崩股债、有时又强力托底股市？",
    coreThesis:
      "财政赤字同时作用在资产定价公式的两端：它一方面通过增加政府债净供给推升分母端的“期限溢价”，另一方面依据卡莱茨基宏观众账恒等式直接扩大私人部门净盈余（分子端现金流）；最终谁占上风，取决于经济是否处于充分就业以及央行是否在配合吸收国债供给。",
    learningGoals: [
      "拆解长端国债收益率中的“预期政策利率路径”与“期限溢价（Term Premium）”，看懂发债久期结构如何冲击债市",
      "掌握卡莱茨基宏观利润恒等式与三部门资金配平，理解“政府赤字如何流进企业与居民盈余”",
      "分清财政扩张触发“名义增长托底”还是“利率挤出杀估值”的两类宏观体制",
    ],
    sections: [
      {
        id: "m4-1-sec-term-premium",
        numberLabel: "§1",
        title: "分母端：国债净供给与期限溢价怎样顶高长端利率",
        summaryLine:
          "长端国债利率不只反映市场对未来降息/加息的猜测，还包含买家承担长期利率波动与供需失衡所索要的额外补偿。",
        paragraphs: [
          "许多初学者以为 10 年期国债收益率只是“未来 10 年央行政策利率的平均值”。实际上，持有 10 年期长债要承担未来十年通胀失控、赤字失控与债券价格剧烈波动的风险，因此投资者在“预期短期利率均值”之上，还会额外索要一块风险补偿——这就是期限溢价（Term Premium）。",
          "当财政赤字扩大且财政部选择大量增发 10 年、30 年期长债（而非短融国库券）时，市场必须消化海量的久期供给。如果此时央行不但不买债（QE），反而在缩表（QT）把国债退回给市场，价格敏感型私人买家（基金、保险、海外机构）就会要求更高的期限溢价才肯接盘，推动长端名义利率与实际利率同步跳升，在分母端直接压缩股债估值。",
        ],
        formulaBlock: {
          title: "长期国债收益率双分解式",
          formula: "10Y 国债收益率 = 未来 10 年预期短端利率均值 + 期限溢价（Term Premium）",
          variableNotes: [
            {
              symbol: "预期短端利率均值",
              meaning: "由市场对央行未来加息/降息路径的预期主导",
            },
            {
              symbol: "期限溢价（供需与不确定性补偿）",
              meaning: "受长债净供给量、央行 QT/QE 吸收力度与通胀波动率显著影响",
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
        title: "分子端：卡莱茨基利润恒等式与“政府赤字 = 私人部门盈余”",
        summaryLine:
          "从全社会宏观会计配平来看，政府多花出去而未收税拿回的每一块钱，必然沉淀为企业利润或居民储蓄。",
        paragraphs: [
          "既然发债可能推高利率，为什么 2020–2021 年和 2023 年美国财政赤字居高不下，美股企业盈利却异常坚挺？答案藏在宏观经济学最硬核的会计恒等式——三部门资金平衡与卡莱茨基利润公式里。",
          "全社会由政府部门、国内私人部门（居民+企业）和国外部门组成，任何一方的支出必然是另一方的收入，三部门净金融盈余相加严格等于 0。移项即得：`私人部门净盈余 = 政府财政赤字 + 经常账户顺差`。当经济遭遇冲击、居民捂紧钱包、企业不敢投资时，如果没有政府扩大赤字下场花钱，全社会总需求就会螺旋塌陷；反之，政府扩大赤字（如基建投资、补贴、退税）会直接转化为企业订单与居民可支配收入，在分子端强力托住名义盈利。",
        ],
        workedExample: {
          title: "课堂数值配平：三部门资金流量恒等式（占 GDP 比重）",
          setup:
            "课堂假设（严格遵循全社会收支零和配平，非特定年份统计）：假设某国政府财政赤字扩大至 -6.0% GDP，对外经常账户逆差 -2.0% GDP（即国外部门对该国净盈余 +2.0% GDP）：",
          rows: [
            {
              scenario: "政府部门净平衡",
              inputs: "财政支出 > 税收",
              result: "-6.0% GDP",
              takeaway: "政府净发债向经济体系注入 6.0% GDP 的净金融资产",
            },
            {
              scenario: "国外部门净平衡（对本国）",
              inputs: "本国贸易逆差 2.0%",
              result: "+2.0% GDP",
              takeaway: "净进口流出 2.0% GDP 购买力至海外贸易伙伴",
            },
            {
              scenario: "国内私人部门净盈余（配平项）",
              inputs: "0 − (-6.0%) − (+2.0%)",
              result: "+4.0% GDP",
              takeaway: "居民与企业净金融资产增加 4.0%（如居民储蓄 +2.0%、企业净盈余 +2.0%）",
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
        summaryLine:
          "决定财政扩张利好还是利空股市的核心，是“产出缺口（闲置产能）”与“央行是否配合”。",
        paragraphs: [
          "把前两节合成一张实战判断表：当经济处于衰退或需求不足（存在大量闲置劳动力与产能）、通胀低迷且央行配合维持低利率/购债时，财政赤字扩张几乎不会推高利率，分子端名义盈利修复全面压倒分母端压力，股市与顺周期资产显著受益。",
          "相反，当经济已接近充分就业、通胀仍在目标上方，而政府仍在顺周期大举发长债、同时央行坚持紧缩或 QT 缩表时，私人部门为了接盘巨量国债要求大幅抬升期限溢价与实际利率，高利率反过来挤出对利率敏感的私人投资与高估值成长股——这就是经典的“挤出效应（Crowding Out）”。",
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
        "2020 年春季美国推出数万亿美元财政救助，但美联储同步无限量 QE 购债、经济处于深度封锁缺口，10Y 美债收益率压在 1% 以下，美股迅速创出新高；而 2023 年 8–10 月美国财政部意外扩大长债季度发债规模，叠加美联储 QT 与充分就业，10Y 美债收益率短线飙升至近 5%，引发美股科技与长债同步剧烈回调。",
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
        aliases: ["三部门资金平衡"],
        shortDefinition:
          "从宏观会计恒等式出发揭示全社会总利润来源：在私人储蓄高企时，政府财政赤字与净出口顺差会直接转化为国内私人部门净盈余。",
        intuitionNote: "政府赤字是私人部门的金融资产顺差，但前提是不能在充分就业期引爆恶性通胀。",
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
    title: "贸易顺差创纪录，为什么本币汇率有时反而承压？",
    subtitle:
      "读懂国际收支双账户恒等式、出口商“只收汇不结汇”的利差算术，以及跨境套息平仓的跨市场冲击",
    readingMinutes: 7,
    prerequisites: ["fiscal-deficits-term-premium"],
    status: "published",
    corePuzzle:
      "财经新闻里常出现一幅令人费解的画面：某出口大国当年贸易顺差创下历史新高，按直觉“全世界都在买它的货、都在换它的钱”，本币应该一路狂升才对，可外汇屏幕上本币汇率却偏弱甚至屡测前低。那么多赚回来的顺差外汇，为什么没把本币顶上去？",
    coreThesis:
      "汇率由“经常账户（货贸服务）”与“资本和金融账户（利差套利、证券与直接投资、企业留汇不结）”共同出清；当本外币利差倒挂驱使资本净流出或出口商“只收汇不结汇”时，哪怕贸易顺差创纪录，外汇现货市场上本币依然可能供大于求。",
    learningGoals: [
      "背下并活用国际收支双账户恒等式，彻底告别只看贸易顺差猜汇率的单眼视角",
      "用 1 年期存款利差公式亲手算清出口商“留美元吃息”还是“结汇换本币”的盈亏平衡点",
      "看懂跨境套息交易平仓如何在利差收窄与波动率飙升时联动冲击全球股债汇",
    ],
    sections: [
      {
        id: "m5-1-sec-bop-identity",
        numberLabel: "§1",
        title: "国际收支双账户恒等式：贸易顺差只是半张账单",
        summaryLine:
          "外汇市场的真实买卖力量来自“贸易项”和“金融资本项”的加总，而不是海关月度顺差一个数字。",
        paragraphs: [
          "一个国家与世界做生意和投融资的全部跨境资金流，记录在国际收支平衡表（Balance of Payments）的两大核心账户里：一是经常账户（Current Account，核心是货物贸易顺差与服务贸易）；二是资本与金融账户（Capital & Financial Account，涵盖外资买股买债、FDI、对外放贷以及本国企业把外汇留在境外存款）。",
          "按照复式记账，在不考虑统计误差时，国际收支满足严格恒等式：`经常账户（CA）+ 资本与金融账户（FA）+ 官方储备变动（ΔR）= 0`。这意味着，如果海关报出 8,000 亿美元的经常账户顺差，但同期因为本外币利差倒挂、外资减持或本国企业把赚到的美元留在海外账户，导致资本与金融账户录得更大规模的逆差（流出），现货外汇市场上的本币买盘就会明显弱于账面顺差，汇率反而承压。",
        ],
        formulaBlock: {
          title: "国际收支平衡恒等式（不含误差与遗漏）",
          formula: "经常账户（CA） + 资本与金融账户（FA） + 官方储备变动（ΔR） = 0",
          variableNotes: [
            {
              symbol: "经常账户 CA",
              meaning: "货物贸易顺差/逆差 + 服务贸易 + 初次投资收益（慢变量底座）",
            },
            {
              symbol: "资本与金融账户 FA",
              meaning: "跨境股债证券流、直接投资、外债借还与企业境外留汇（高频且对利差高度敏感）",
            },
          ],
          boundaryNote:
            "短期（周度至季度）汇率波动几乎由资本与金融账户和利差预期主导；长期（数年）贸易竞争力与购买力平价才会重新拉回中枢。",
        },
        keyTakeaway:
          "贸易顺差是汇率的安全垫，但只要资本与金融账户的流出速度盖过顺差流入，本币短期照样可以走弱。",
      },
      {
        id: "m5-1-sec-settlement",
        numberLabel: "§2",
        title: "利差算术与“只收汇不结汇”：出口商的理性账本",
        summaryLine:
          "出口商赚到美元后并非必须立刻换成人民币；只要美元利息远高于本币利息，留存美元吃息就是极理性的财务选择。",
        paragraphs: [
          "理解中国或东亚顺差国汇率的关键细节，是区分“海关贸易顺差”和“银行代客结汇”。出口企业把货卖给欧美客户、收到 100 万美元货款后，面临一个非常现实的财务选择题：是今天就去银行结汇换成人民币存起来，还是把这 100 万美元先留在美元存款账户里吃高息？",
          "当美元无风险利率大幅高于本币利率时，出口商只要判断未来一年本币升值幅度跑不赢这笔利差，就会倾向于“只收汇、不结汇”——在海关统计里这是一笔实打实的贸易顺差，但在国内银行间外汇市场上，它却没有形成买入本币的真实成交！而一旦美元降息预期升温、本币开始快速升值并击穿盈亏平衡线，前期囤积的未结汇美元集中涌入结汇，又会瞬间放大本币的双向弹性。",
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
              inputs: "本币 1 年升值幅度 vs 3.25%",
              result: "临界升幅 3.25%",
              takeaway: "若预期本币年升幅 < 3.25%，理性出口商更愿留汇；一旦升幅预期突破 3.25%，结汇潮迅速释放",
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
        "在危机 Risk-Off 阶段，低息融资货币的“海外资产回流 + 套息空头回补”会瞬间压倒静态利差劣势。",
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
          "一国对外经济往来的复式记账总恒等式：经常账户 + 资本与金融账户 + 官方储备变动 = 0；汇率由贸易项与金融项共同决定。",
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
    title: "贴现率与现金流的拔河：股债为什么有时同涨同跌？",
    subtitle:
      "从久期算例到 2022 股债双杀：什么时候债券能保护股票，什么时候两者一起挨打",
    readingMinutes: 6,
    prerequisites: ["inflation-slowdown-real-rates"],
    status: "published",
    corePuzzle:
      "过去二十年很多投资教材都教导“股债跷跷板”——股市跌的时候买国债能对冲风险。可 2022 年美股纳指大跌逾三成，长期美债却同步暴跌，让无数 60/40 组合投资者措手不及。为什么教科书里的负相关会突然翻脸？",
    coreThesis:
      "股债相关性不是物理常数，而取决于主导市场的宏观冲击类型：当“增长冲击”主导时股债负相关（跷跷板）；当“通胀与贴现率冲击”主导时，股票和债券共用同一个折现率分母，因而同涨同跌。",
    learningGoals: [
      "亲手算清“1 年现金流 vs 10 年远期现金流”对贴现率上行的敏感度差距（久期效应）",
      "用“增长冲击 vs 通胀冲击”两分法解释股债负相关与正相关的切换条件",
      "在日常读研报时能迅速区分：今天的利率变动是分母冲击，还是分子预警",
    ],
    sections: [
      {
        id: "m6-1-sec-duration",
        numberLabel: "§1",
        title: "久期的本质：现金流越靠后，对贴现率越敏感",
        summaryLine:
          "高估值成长股和长期国债表面上风马牛不相及，在定价公式里却共享“长久期”基因。",
        paragraphs: [
          "无论是债券还是股票，内在价值都可以写成未来各期现金流按贴现率折算回今天的加总。区别只在于现金流什么时候落袋：传统高股息成熟公司像短久期债券，大部分现金流在未来几年就能收到；而尚未大规模兑现利润的高成长科技股，像 10 年甚至 30 年期的零息长债，大头现金流都在遥远的未来。",
          "复利的力量让分母的变化被时间成倍放大。下面这组纯算术对照最能建立直觉：同样是未来收到 100 元、同样遭遇贴现率从 4% 抬升到 6%（+200 bp），1 年后到账的钱几乎没怎么缩水，而 10 年后才到账的钱直接蒸发了超过 17%。",
        ],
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
        "股债负相关依赖“通胀温和可控”这一隐含前提。在高通胀迫使央行激进加息的 regime 里，股票和长债面对的是同一个敌人（贴现率飙升），相关性会由负转正。",
      boundaryCondition:
        "通胀中枢高于央行目标且通胀波动率高企时，长久期国债的股市对冲属性会显著衰减。",
    },
    historicalAnchor: {
      era: "2022 · 全球通胀再燃与股债双杀",
      title: "美股与美债罕见同步大跌的历史一课",
      whatHappened:
        "2022 年美国通胀攀升至 40 年高位，美联储在一年内将政策利率从接近 0% 迅速加至 4% 以上，标普 500 指数全年下跌约 19%，美国长期国债价格同步暴跌逾 25%。",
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
