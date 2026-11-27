import type { NewsSource, QuickLink, TodoItem, QuickNote } from "./types";

export const DEFAULT_NEWS_SOURCES: NewsSource[] = [
  {
    id: "bbc-zh",
    name: "BBC 中文",
    url: "https://feeds.bbci.co.uk/zhongwen/simp/rss.xml",
    category: "综合",
    description: "全球要闻、时政与社会热点（中文简体）",
    enabled: true,
  },
  {
    id: "ifanr",
    name: "爱范儿",
    url: "https://www.ifanr.com/feed",
    category: "商业",
    description: "新消费、AI 产品、商业动态与前沿科技报道",
    enabled: true,
  },
  {
    id: "sspai",
    name: "少数派",
    url: "https://sspai.com/feed",
    category: "效率",
    description: "数字生活、效率工具与精选应用推荐",
    enabled: true,
  },
  {
    id: "ithome",
    name: "IT之家",
    url: "https://www.ithome.com/rss/",
    category: "科技",
    description: "高频数码与科技行业实时快讯",
    enabled: true,
  },
  {
    id: "hacker-news",
    name: "Hacker News",
    url: "https://hnrss.org/frontpage",
    category: "科技",
    description: "硅谷与全球开发者关注的前沿科技头条（英文）",
    enabled: true,
  },
  {
    id: "ruanyifeng",
    name: "阮一峰的网络日志",
    url: "https://www.ruanyifeng.com/blog/atom.xml",
    category: "科技",
    description: "每周五更新的科技爱好者周刊与深度文章",
    enabled: false,
  },
  {
    id: "solidot",
    name: "Solidot 奇客",
    url: "https://www.solidot.org/index.rss",
    category: "科技",
    description: "开源、科学与极客圈简讯",
    enabled: false,
  },
  {
    id: "bbc-world",
    name: "BBC World",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    category: "国际",
    description: "Global breaking news & world affairs (English)",
    enabled: false,
  },
  {
    id: "techcrunch",
    name: "TechCrunch",
    url: "https://techcrunch.com/feed/",
    category: "商业",
    description: "AI, startups, and global tech news (English)",
    enabled: false,
  },
  {
    id: "the-verge",
    name: "The Verge",
    url: "https://www.theverge.com/rss/index.xml",
    category: "科技",
    description: "Consumer tech, hardware, and culture (English)",
    enabled: false,
  },
];

export const DEFAULT_QUICK_LINKS: QuickLink[] = [
  { id: "ql-1", title: "Google", url: "https://www.google.com", category: "搜索" },
  { id: "ql-2", title: "GitHub", url: "https://github.com", category: "开发" },
  { id: "ql-3", title: "Vercel 控制台", url: "https://vercel.com/dashboard", category: "部署" },
  { id: "ql-4", title: "少数派", url: "https://sspai.com", category: "阅读" },
];

export const DEFAULT_TODOS: TodoItem[] = [
  {
    id: "todo-1",
    text: "浏览今天的重点新闻，收藏感兴趣的文章",
    done: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "todo-2",
    text: "在「消息收件箱」点击发送一条测试推送，体验外部消息接入",
    done: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "todo-3",
    text: "在「设置与部署」查看如何免费部署到 Vercel",
    done: false,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_NOTES: QuickNote[] = [
  {
    id: "note-1",
    title: "欢迎使用每日工作台",
    content:
      "这里可以随手记下每天的灵感、会议要点或待查资料。所有便签与待办会自动保存在你的浏览器中，也支持一键导出备份。",
    updatedAt: new Date().toISOString(),
  },
];
