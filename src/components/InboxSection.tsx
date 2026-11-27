"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  HelpCircle,
  Inbox,
  Plus,
  RefreshCw,
  Send,
  Star,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import type {
  InboxMessage,
  MessagePriority,
  StorageMode,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

type InboxFilter = "all" | "unread" | "starred" | "webhook" | "manual";

interface InboxSectionProps {
  messages: InboxMessage[];
  loading: boolean;
  storageMode: StorageMode;
  webhookSecretEnabled: boolean;
  onRefresh: () => void;
  onCreateMessage: (payload: {
    title: string;
    content: string;
    tag: string;
    priority: MessagePriority;
    url?: string;
  }) => Promise<void>;
  onSendTestWebhook: (secret?: string) => Promise<void>;
  onToggleRead: (id: string, currentRead: boolean) => Promise<void>;
  onToggleStar: (id: string, currentStar: boolean) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onClearRead: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function InboxSection({
  messages,
  loading,
  storageMode,
  webhookSecretEnabled,
  onRefresh,
  onCreateMessage,
  onSendTestWebhook,
  onToggleRead,
  onToggleStar,
  onDeleteMessage,
  onMarkAllRead,
  onClearRead,
  onNotify,
}: InboxSectionProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [showWebhookPanel, setShowWebhookPanel] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testSecret, setTestSecret] = useState("");

  // Composer form
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("备忘");
  const [priority, setPriority] = useState<MessagePriority>("normal");
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-site.vercel.app";
  const webhookUrl = `${origin}/api/webhook`;

  const curlSnippet = `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\${
    webhookSecretEnabled ? '\n  -H "x-webhook-secret: 你的密钥" \\' : ""
  }
  -d '{"title":"每日早报","content":"今天重点关注 3 条行业动态","source":"自动化脚本","tag":"日报","priority":"normal"}'`;

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (filter === "unread") return !m.read;
      if (filter === "starred") return m.starred;
      if (filter === "webhook") return m.channel === "webhook";
      if (filter === "manual") return m.channel === "manual";
      return true;
    });
  }, [messages, filter]);

  const unreadCount = messages.filter((m) => !m.read).length;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`已复制${label}`);
    } catch {
      onNotify("复制失败，请手动选中复制");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    setSubmitting(true);
    try {
      await onCreateMessage({
        title: title.trim(),
        content: content.trim(),
        tag: tag.trim() || "备忘",
        priority,
        url: url.trim() || undefined,
      });
      setTitle("");
      setContent("");
      setUrl("");
      setPriority("normal");
      setShowComposer(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestWebhook = async () => {
    setSendingTest(true);
    try {
      await onSendTestWebhook(testSecret || undefined);
    } finally {
      setSendingTest(false);
    }
  };

  const storageLabel =
    storageMode === "upstash-redis"
      ? "Upstash 云端持久化"
      : storageMode === "local-file"
        ? "本地文件持久保存"
        : "临时内存模式（可在设置中开启免费云存储）";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">消息收件箱</h1>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {storageLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            集中接收外部 Webhook 推送的消息与你的日常备忘（{unreadCount} 条未读）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowWebhookPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              showWebhookPanel
                ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                : "bg-white hover:bg-neutral-50 dark:bg-[#18191C] dark:hover:bg-[#222429]"
            }`}
          >
            <Webhook className="h-4 w-4" />
            接入与测试
          </button>
          <button
            onClick={() => setShowComposer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            新建消息
          </button>
        </div>
      </div>

      {/* Webhook Guide & Live Test Panel */}
      {showWebhookPanel && (
        <section className="space-y-4 rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs dark:border-blue-500/30 dark:bg-[#18191C]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold">
                <HelpCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>什么是 Webhook 推送？怎么用？</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                Webhook 相当于这个网站的<strong>专属电子信箱地址</strong>。以后如果你用苹果「快捷指令」、GitHub
                Actions、n8n 或任何脚本定时抓新闻/查天气/监控价格，只要往下面这个地址发一条消息，它就会自动出现在你的收件箱里。
              </p>
            </div>
            <button
              onClick={() => setShowWebhookPanel(false)}
              className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-neutral-500">
              你的 Webhook 接收地址（POST JSON）
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-xl border bg-[#FAF9F6] px-3 py-2 text-xs font-mono dark:bg-[#202227]">
                {webhookUrl}
              </code>
              <button
                onClick={() => copyText(webhookUrl, " Webhook 地址")}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
              >
                <Copy className="h-3.5 w-3.5" />
                复制
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {webhookSecretEnabled && (
              <input
                type="password"
                value={testSecret}
                onChange={(e) => setTestSecret(e.target.value)}
                placeholder="输入 WEBHOOK_SECRET 密钥"
                className="rounded-xl border bg-[#FAF9F6] px-3 py-2 text-xs outline-none focus:border-blue-500 dark:bg-[#202227]"
              />
            )}
            <button
              onClick={handleTestWebhook}
              disabled={sendingTest}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingTest ? "发送中..." : "一键发送测试推送"}
            </button>
            <button
              onClick={() => copyText(curlSnippet, " curl 测试命令")}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              <Copy className="h-3.5 w-3.5" />
              复制 curl 示例
            </button>
          </div>

          <pre className="overflow-x-auto rounded-xl bg-neutral-900 p-3.5 text-[11px] leading-relaxed text-neutral-100">
            <code>{curlSnippet}</code>
          </pre>
        </section>
      )}

      {/* Manual Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">新建消息 / 个人备忘</h2>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题（例如：本周阅读清单 / 重要提醒）"
            className="w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            placeholder="填写消息内容..."
            className="w-full rounded-xl border bg-[#FAF9F6] px-3.5 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="标签（如：备忘、新闻）"
              className="rounded-xl border bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as MessagePriority)}
              className="rounded-xl border bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
            >
              <option value="normal">优先级：普通</option>
              <option value="important">优先级：重要</option>
              <option value="urgent">优先级：紧急</option>
            </select>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="可选链接（https://...）"
              className="rounded-xl border bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-xl border px-3.5 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting || (!title.trim() && !content.trim())}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? "保存中..." : "保存到收件箱"}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-white p-3.5 shadow-xs dark:bg-[#18191C]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "全部"],
              ["unread", "未读"],
              ["starred", "星标"],
              ["webhook", "Webhook 推送"],
              ["manual", "手动记录"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === key
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新
          </button>
          <button
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            全部已读
          </button>
          <button
            onClick={onClearRead}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-neutral-600 hover:bg-red-50 hover:text-red-600 dark:text-neutral-300 dark:hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清理已读
          </button>
        </div>
      </div>

      {/* Messages List */}
      {filteredMessages.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white p-12 text-center dark:bg-[#18191C]">
          <Inbox className="mx-auto h-8 w-8 text-neutral-300 dark:text-neutral-600" />
          <p className="mt-3 text-sm font-medium">当前筛选下没有消息</p>
          <p className="mt-1 text-xs text-neutral-500">
            你可以点击上方「新建消息」或「接入与测试」发送第一条推送。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMessages.map((msg) => {
            const priorityBadge =
              msg.priority === "urgent"
                ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
                : msg.priority === "important"
                  ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                  : null;

            return (
              <article
                key={msg.id}
                className={`rounded-2xl border bg-white p-4 transition dark:bg-[#18191C] ${
                  !msg.read
                    ? "border-l-4 border-l-blue-600"
                    : "opacity-80"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        {msg.source}
                      </span>
                      <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                        {msg.tag}
                      </span>
                      {msg.channel === "webhook" && (
                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Webhook
                        </span>
                      )}
                      {priorityBadge && (
                        <span className={`rounded-md px-1.5 py-0.5 font-medium ${priorityBadge}`}>
                          {msg.priority === "urgent" ? "紧急" : "重要"}
                        </span>
                      )}
                      <span className="text-neutral-400">
                        {formatRelativeTime(msg.createdAt)}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-base font-semibold leading-snug">
                      {msg.title}
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {msg.content}
                    </p>

                    {msg.url && (
                      <a
                        href={msg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        查看相关链接
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => onToggleStar(msg.id, msg.starred)}
                      title={msg.starred ? "取消星标" : "加星标"}
                      className={`rounded-lg p-1.5 transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                        msg.starred ? "text-amber-500" : "text-neutral-400"
                      }`}
                    >
                      <Star
                        className="h-4 w-4"
                        fill={msg.starred ? "currentColor" : "none"}
                      />
                    </button>
                    <button
                      onClick={() => onToggleRead(msg.id, msg.read)}
                      title={msg.read ? "标为未读" : "标为已读"}
                      className={`rounded-lg p-1.5 transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                        msg.read ? "text-emerald-600" : "text-neutral-400"
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onDeleteMessage(msg.id)}
                      title="删除消息"
                      className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
