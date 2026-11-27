"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type {
  NewsCategory,
  NewsItem,
  NewsSource,
  SourceFetchStatus,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

const CATEGORIES: Array<"全部" | NewsCategory> = [
  "全部",
  "增长与通胀",
  "货币与利率",
  "财政与贸易",
  "产业与企业",
  "市场与资产",
  "自定义",
];

interface NewsSectionProps {
  news: NewsItem[];
  sources: NewsSource[];
  statuses: SourceFetchStatus[];
  fetchedAt: string | null;
  loading: boolean;
  readNewsIds: string[];
  bookmarkedNewsIds: string[];
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onToggleRead: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onToggleSource: (id: string) => void;
  onAddCustomSource: (
    source: Omit<NewsSource, "id" | "enabled" | "isCustom">
  ) => void;
  onRemoveCustomSource: (id: string) => void;
}

export function NewsSection({
  news,
  sources,
  statuses,
  fetchedAt,
  loading,
  readNewsIds,
  bookmarkedNewsIds,
  onRefresh,
  onMarkRead,
  onToggleRead,
  onToggleBookmark,
  onToggleSource,
  onAddCustomSource,
  onRemoveCustomSource,
}: NewsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<"全部" | NewsCategory>(
    "全部"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [showFailedDetail, setShowFailedDetail] = useState(false);

  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customCategory, setCustomCategory] =
    useState<NewsCategory>("市场与资产");
  const [formError, setFormError] = useState("");

  const filteredNews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return news.filter((item) => {
      if (selectedCategory !== "全部" && item.category !== selectedCategory) {
        return false;
      }
      if (onlyUnread && readNewsIds.includes(item.id)) return false;
      if (onlyBookmarked && !bookmarkedNewsIds.includes(item.id)) return false;
      if (q) {
        const hay =
          `${item.title} ${item.summary} ${item.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    news,
    selectedCategory,
    searchQuery,
    onlyUnread,
    onlyBookmarked,
    readNewsIds,
    bookmarkedNewsIds,
  ]);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const name = customName.trim();
    const url = customUrl.trim();
    if (!name || !url) {
      setFormError("请填写名称和订阅地址");
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      setFormError("请输入以 http:// 或 https:// 开头的有效网址");
      return;
    }
    onAddCustomSource({
      name,
      url,
      category: customCategory,
      description: "用户自定义财经订阅源",
    });
    setCustomName("");
    setCustomUrl("");
  };

  const enabledCount = sources.filter((s) => s.enabled).length;
  const failedSources = statuses.filter((s) => !s.ok);

  return (
    <div className="space-y-8">
      {/* Editorial Section Header */}
      <header className="flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[13px] text-muted">
            已开启 {enabledCount} 个一手与财经信源
            {fetchedAt ? ` · 上次更新 ${formatRelativeTime(fetchedAt)}` : ""}
          </div>
          <h1 className="font-editorial mt-2 text-[28px] font-bold leading-[1.25] text-ink sm:text-[34px]">
            财经新闻索引
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSourceModal(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-control px-3.5 text-[14px] font-medium text-ink transition hover:bg-inset"
          >
            <SlidersHorizontal className="h-4 w-4" />
            管理信源
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[14px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            刷新新闻
          </button>
        </div>
      </header>

      {/* Underline Category Tabs & Search/Filter Row */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-rule">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`relative min-h-[42px] pb-2.5 text-[14px] font-medium transition ${
                  active ? "text-brand" : "text-muted hover:text-ink"
                }`}
              >
                {cat}
                {active && (
                  <span className="absolute right-0 bottom-[-1px] left-0 h-[2px] bg-brand" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索指标、事件或来源..."
              className="min-h-[44px] w-full rounded-[6px] border border-control bg-surface pr-3 pl-9 text-[14px] text-ink placeholder:text-muted/70"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={onlyUnread}
              onClick={() => setOnlyUnread((v) => !v)}
              className={`min-h-[40px] rounded-[6px] border px-3 text-[13px] font-medium transition ${
                onlyUnread
                  ? "border-brand bg-brand-wash text-brand"
                  : "border-rule text-muted hover:bg-inset hover:text-ink"
              }`}
            >
              仅未读
            </button>
            <button
              type="button"
              aria-pressed={onlyBookmarked}
              onClick={() => setOnlyBookmarked((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[6px] border px-3 text-[13px] font-medium transition ${
                onlyBookmarked
                  ? "border-brand bg-brand-wash text-brand"
                  : "border-rule text-muted hover:bg-inset hover:text-ink"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              仅收藏
            </button>

            {failedSources.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFailedDetail((v) => !v)}
                className="min-h-[40px] rounded-[6px] bg-caution-wash px-3 text-[13px] font-medium text-caution"
              >
                {failedSources.length} 个信源异常
              </button>
            )}
          </div>
        </div>

        {showFailedDetail && failedSources.length > 0 && (
          <div className="rounded-[6px] bg-caution-wash px-4 py-3 text-[13px] leading-relaxed text-caution">
            本次暂时无法连接：
            {failedSources.map((f) => `${f.sourceName}(${f.error})`).join("、")}
            。不影响其余信源正常阅读。
          </div>
        )}
      </div>

      {/* Editorial Hairline News Index */}
      {loading && news.length === 0 ? (
        <div className="divide-y divide-rule">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-2.5 py-6">
              <div className="h-3.5 w-40 animate-pulse rounded bg-inset" />
              <div className="h-6 w-11/12 animate-pulse rounded bg-inset" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-inset" />
            </div>
          ))}
        </div>
      ) : filteredNews.length === 0 ? (
        <div className="border-t border-rule py-14 text-center">
          <p className="font-editorial text-[20px] font-semibold text-ink">
            当前筛选下暂无财经新闻
          </p>
          <p className="mt-2 text-[14px] text-muted">
            尝试切换分类、清空关键词，或点击右上角「管理信源」开启更多官方与媒体源。
          </p>
        </div>
      ) : (
        <div className="divide-y divide-rule border-t border-rule">
          {filteredNews.map((item) => {
            const isRead = readNewsIds.includes(item.id);
            const isBookmarked = bookmarkedNewsIds.includes(item.id);
            return (
              <article key={item.id} className="group py-6">
                <div className="flex items-start justify-between gap-5">
                  <div className="reading-measure min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-muted">
                      <span className="font-medium text-brand">
                        {item.sourceName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-numeric">
                        {formatRelativeTime(item.publishedAt)}
                      </span>
                      {isRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>已读</span>
                        </>
                      )}
                    </div>

                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onMarkRead(item.id)}
                      className="font-editorial mt-2 inline-flex items-baseline gap-1.5 text-[20px] font-semibold leading-[1.4] text-ink transition hover:text-brand sm:text-[21px]"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted opacity-50 transition group-hover:text-brand group-hover:opacity-100" />
                    </a>

                    {item.summary && (
                      <p className="mt-2 line-clamp-2 text-[16px] leading-[1.7] text-muted">
                        {item.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(item.id)}
                      aria-label={isBookmarked ? "取消收藏" : "收藏文章"}
                      title={isBookmarked ? "取消收藏" : "收藏文章"}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-[6px] transition hover:bg-inset ${
                        isBookmarked ? "text-caution" : "text-muted hover:text-ink"
                      }`}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={isBookmarked ? "currentColor" : "none"}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleRead(item.id)}
                      aria-label={isRead ? "标为未读" : "标为已读"}
                      title={isRead ? "标为未读" : "标为已读"}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-[6px] transition hover:bg-inset ${
                        isRead ? "text-brand" : "text-muted hover:text-ink"
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Manage News Sources Modal */}
      {showSourceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[10px] border border-rule bg-surface shadow-xl">
            <div className="flex items-center justify-between border-b border-rule px-6 py-4">
              <div>
                <h2 className="font-editorial text-[20px] font-semibold text-ink">
                  管理财经信源
                </h2>
                <p className="mt-0.5 text-[13px] text-muted">
                  勾选每日关注的一手官方发布与财经媒体源
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSourceModal(false)}
                aria-label="关闭弹窗"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-muted hover:bg-inset hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="divide-y divide-rule">
                {sources.map((src) => (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-medium text-ink">
                          {src.name}
                        </span>
                        {src.region && (
                          <span className="font-numeric text-[12px] text-brand">
                            {src.region}
                          </span>
                        )}
                        <span className="text-[12px] text-muted">
                          {src.category}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        {src.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {src.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomSource(src.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-muted hover:bg-danger-wash hover:text-danger"
                          title="删除自定义源"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={src.enabled}
                        onClick={() => onToggleSource(src.id)}
                        className={`relative h-6 w-11 rounded-full transition ${
                          src.enabled ? "bg-brand" : "bg-rule"
                        }`}
                        aria-label={`切换 ${src.name}`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-surface shadow-xs transition-transform ${
                            src.enabled ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddCustom}
                className="space-y-3 rounded-[10px] bg-inset p-4"
              >
                <div className="text-[14px] font-semibold text-ink">
                  添加自定义财经 RSS 源
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="名称（如：财新宏观）"
                    className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
                  />
                  <select
                    value={customCategory}
                    onChange={(e) =>
                      setCustomCategory(e.target.value as NewsCategory)
                    }
                    className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
                  >
                    <option value="增长与通胀">增长与通胀</option>
                    <option value="货币与利率">货币与利率</option>
                    <option value="财政与贸易">财政与贸易</option>
                    <option value="产业与企业">产业与企业</option>
                    <option value="市场与资产">市场与资产</option>
                    <option value="自定义">自定义</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-[6px] bg-brand px-3 text-[14px] font-medium text-on-brand hover:bg-brand-hover"
                  >
                    <Plus className="h-4 w-4" />
                    添加并启用
                  </button>
                </div>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="粘贴 RSS/Atom 订阅链接（https://...）"
                  className="min-h-[42px] w-full rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
                />
                {formError && (
                  <p className="text-[13px] text-danger">{formError}</p>
                )}
              </form>
            </div>

            <div className="flex justify-end border-t border-rule px-6 py-3.5">
              <button
                type="button"
                onClick={() => {
                  setShowSourceModal(false);
                  onRefresh();
                }}
                className="min-h-[44px] rounded-[6px] bg-brand px-5 text-[14px] font-medium text-on-brand hover:bg-brand-hover"
              >
                完成并刷新新闻
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
