# 每日工作台 · DailyDesk

一个面向免费云平台部署（如 **Vercel**）的个人每日工作台，内置 **每日新闻自动聚合**、**消息收件箱（支持 Webhook 外部推送）** 与 **可扩展个人效率模块**（待办、灵感便签、快捷网址）。

## 核心功能

1. **今日概览**：问候语、日期时钟、未读新闻与消息统计、精选头条与快捷待办。
2. **每日新闻（内置 RSS 自动聚合）**：
   - 开箱即用，已预置 BBC 中文、爱范儿、少数派、IT之家、Hacker News、阮一峰等 10 个中英文源。
   - 支持分类筛选、关键词搜索、已读/未读、文章收藏，以及随时开关或新增自定义 RSS 源。
   - *什么是 RSS？* 就像免费的“报纸自动投递”，很多媒体会提供一个订阅网址，本网站由服务端自动拉取并整理成清爽的新闻列表。
3. **消息收件箱（手动备忘 + Webhook 推送）**：
   - 支持随时新建个人备忘与提醒。
   - 内置 `/api/webhook` 接口，可接收来自快捷指令、GitHub Actions、n8n、Python 脚本等任何工具推送的每日消息。
   - 页面内置「一键发送测试推送」按钮，不懂代码也能立即体验。
4. **可扩展工具箱**：今日待办清单、多标签灵感便签、常用网址导航，支持一键 JSON 导出/导入备份。

## 本地启动

```bash
npm install
npm run dev
```

打开浏览器访问 `http://localhost:3000`。

## 免费部署到 Vercel（公网随时访问）

1. 将本项目上传到你的 GitHub 仓库。
2. 登录 [Vercel](https://vercel.com)，点击 **Add New → Project**，导入该仓库。
3. 保持默认配置，点击 **Deploy**，约 1 分钟即可获得免费的 `https://xxx.vercel.app` 公网地址。

### 可选进阶配置（Vercel 环境变量）

| 变量名 | 作用 | 是否必填 |
| --- | --- | --- |
| `WEBHOOK_SECRET` | 给 `/api/webhook` 加上访问密钥（通过 `x-webhook-secret` 请求头或 `?secret=` 传递） | 可选 |
| `UPSTASH_REDIS_REST_URL` | 免费云端持久化存储（Upstash Redis）地址，让 Webhook 消息跨设备永久保存 | 可选 |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis 访问令牌 | 可选 |

> 本地运行时无需配置 Upstash，收件箱消息会自动保存在 `.data/inbox.json` 中。

## Webhook 调用示例

```bash
curl -X POST "https://你的域名/api/webhook" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "每日 AI 简报",
    "content": "今天共有 3 条重要行业动态...",
    "source": "自动化助手",
    "tag": "日报",
    "priority": "normal",
    "url": "https://example.com"
  }'
```
