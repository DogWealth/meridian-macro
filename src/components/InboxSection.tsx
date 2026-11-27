"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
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

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("备忘");
  const [priority, setPriority] = useState<MessagePriority>("normal");
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-site.vercel.app";
  const webhookUrl = `${origin}/api/webhook`;

  const curlSnippet = `curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\${
    webhookSecretEnabled ? '\n  -H "x-webhook-secret: 你的密钥" \\' : ""
  }
  -d '{"title":"晨报已发布","content":"今日双 AI 宏观研报已更新","source":"悉尼定时任务","tag":"晨报","priority":"important"}'`;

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
        : "临时内存模式";

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            {storageLabel} · {unreadCount} 条未读通知
          </div>
          <h1 className="font-editorial mt-2 text-[28px] font-bold leading-[1.25] text-ink sm:text-[34px]">
            通知收件箱
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowWebhookPanel((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border px-3.5 text-[14px] font-medium transition ${
              showWebhookPanel
                ? "border-brand bg-brand-wash text-brand"
                : "border-control text-ink hover:bg-inset"
            }`}
          >
            <Webhook className="h-4 w-4" />
            Webhook 接入
          </button>
          <button
            type="button"
            onClick={() => setShowComposer((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            新建备忘
          </button>
        </div>
      </header>

      {/* Webhook Panel */}
      {showWebhookPanel && (
        <section className="space-y-4 rounded-[10px] bg-inset p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-editorial text-[19px] font-semibold text-ink">
                Webhook 推送接收地址
              </h2>
              <p className="mt-1 text-[14px] leading-[1.7] text-muted">
                云端定时任务发布新研报或监控到关键宏观信号时，可通过此地址推送短通知到这里。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowWebhookPanel(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <code className="font-numeric flex-1 overflow-x-auto rounded-[6px] border border-rule bg-surface px-3.5 py-2.5 text-[13px] text-ink">
              {webhookUrl}
            </code>
            <button
              type="button"
              onClick={() => copyText(webhookUrl, " Webhook 地址")}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-paper"
            >
              <Copy className="h-3.5 w-3.5" />
              复制
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {webhookSecretEnabled && (
              <input
                type="password"
                value={testSecret}
                onChange={(e) => setTestSecret(e.target.value)}
                placeholder="输入 WEBHOOK_SECRET"
                className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[13px] text-ink"
              />
            )}
            <button
              type="button"
              onClick={handleTestWebhook}
              disabled={sendingTest}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand hover:bg-brand-hover disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingTest ? "发送中..." : "一键测试推送"}
            </button>
            <button
              type="button"
              onClick={() => copyText(curlSnippet, " curl 示例")}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-paper"
            >
              <Copy className="h-3.5 w-3.5" />
              复制 curl 示例
            </button>
          </div>

          <pre className="font-numeric overflow-x-auto rounded-[6px] border border-rule bg-surface p-4 text-[12px] leading-relaxed text-ink">
            <code>{curlSnippet}</code>
          </pre>
        </section>
      )}

      {/* Manual Composer */}
      {showComposer && (
        <form onSubmit={handleSubmit} className="space-y-3 rounded-[10px] bg-inset p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-[19px] font-semibold text-ink">
              新建个人备忘
            </h2>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-muted hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="标题..."
            className="min-h-[44px] w-full rounded-[6px] border border-control bg-surface px-3.5 text-[15px] text-ink"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            placeholder="填写备忘内容..."
            className="w-full rounded-[6px] border border-control bg-surface p-3.5 text-[15px] leading-[1.7] text-ink"
          />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="标签"
              className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as MessagePriority)}
              className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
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
              className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="min-h-[42px] rounded-[6px] border border-control px-4 text-[14px] text-ink hover:bg-surface"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting || (!title.trim() && !content.trim())}
              className="min-h-[42px] rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand hover:bg-brand-hover disabled:opacity-50"
            >
              {submitting ? "保存中..." : "保存"}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {(
            [
              ["all", "全部"],
              ["unread", "未读"],
              ["starred", "星标"],
              ["webhook", "Webhook"],
              ["manual", "手动备忘"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] text-[14px] font-medium transition ${
                filter === key
                  ? "text-brand underline decoration-2 underline-offset-8"
                  : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-[13px] text-muted">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex min-h-[38px] items-center gap-1 hover:text-ink"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            刷新
          </button>
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex min-h-[38px] items-center gap-1 hover:text-ink"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            全部已读
          </button>
          <button
            type="button"
            onClick={onClearRead}
            className="inline-flex min-h-[38px] items-center gap-1 hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清理已读
          </button>
        </div>
      </div>

      {/* Message List */}
      {filteredMessages.length === 0 ? (
        <div className="py-14 text-center">
          <p className="font-editorial text-[20px] font-semibold text-ink">
            当前筛选下暂无通知
          </p>
          <p className="mt-2 text-[14px] text-muted">
            你可以点击「新建备忘」或「Webhook 接入」测试推送。
          </p>
        </div>
      ) : (
        <div className="divide-y divide-rule">
          {filteredMessages.map((msg) => (
            <article
              key={msg.id}
              className={`py-6 ${
                !msg.read ? "border-l-2 border-brand pl-4" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="reading-measure min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
                    <span className="font-medium text-ink">{msg.source}</span>
                    <span>·</span>
                    <span>{msg.tag}</span>
                    {msg.priority === "urgent" && (
                      <span className="rounded-[4px] bg-danger-wash px-1.5 py-0.5 text-[12px] font-medium text-danger">
                        紧急
                      </span>
                    )}
                    {msg.priority === "important" && (
                      <span className="rounded-[4px] bg-caution-wash px-1.5 py-0.5 text-[12px] font-medium text-caution">
                        重要
                      </span>
                    )}
                    <span className="font-numeric">
                      {formatRelativeTime(msg.createdAt)}
                    </span>
                  </div>

                  <h3 className="font-editorial mt-2 text-[20px] font-semibold leading-[1.4] text-ink">
                    {msg.title}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-[16px] leading-[1.75] text-muted">
                    {msg.content}
                  </p>

                  {msg.url && (
                    <a
                      href={msg.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1 text-[14px] font-medium text-brand hover:underline underline-offset-4"
                    >
                      查看相关链接
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleStar(msg.id, msg.starred)}
                    title={msg.starred ? "取消星标" : "加星标"}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] hover:bg-inset ${
                      msg.starred ? "text-caution" : "text-muted"
                    }`}
                  >
                    <Star
                      className="h-4 w-4"
                      fill={msg.starred ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRead(msg.id, msg.read)}
                    title={msg.read ? "标为未读" : "标为已读"}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] hover:bg-inset ${
                      msg.read ? "text-brand" : "text-muted"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMessage(msg.id)}
                    title="删除消息"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-muted hover:bg-danger-wash hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
