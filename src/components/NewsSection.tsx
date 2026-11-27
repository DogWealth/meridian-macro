"use client";

import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ExternalLink,
  HelpCircle,
  Plus,
  RefreshCw,
  Rss,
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
  "综合",
  "科技",
  "商业",
  "效率",
  "国际",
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
  onAddCustomSource: (source: Omit<NewsSource, "id" | "enabled" | "isCustom">) => void;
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
  const [selectedCategory, setSelectedCategory] = useState<"全部" | NewsCategory>("全部");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);

  // Add custom feed form
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customCategory, setCustomCategory] = useState<NewsCategory>("自定义");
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
        const hay = `${item.title} ${item.summary} ${item.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [news, selectedCategory, searchQuery, onlyUnread, onlyBookmarked, readNewsIds, bookmarkedNewsIds]);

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
      description: "用户自定义订阅源",
    });
    setCustomName("");
    setCustomUrl("");
  };

  const enabledCount = sources.filter((s) => s.enabled).length;
  const failedSources = statuses.filter((s) => !s.ok);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">每日新闻</h1>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            已开启 {enabledCount} 个新闻源
            {fetchedAt ? ` · 上次更新：${formatRelativeTime(fetchedAt)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowSourceModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-white px-3.5 py-2 text-sm font-medium transition hover:bg-neutral-50 dark:bg-[#18191C] dark:hover:bg-[#222429]"
          >
            <SlidersHorizontal className="h-4 w-4" />
            管理新闻源
          </button>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            立即刷新
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border bg-white p-4 shadow-xs dark:bg-[#18191C]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索标题或来源..."
                className="w-full rounded-xl border bg-[#FAF9F6] py-1.5 pr-3 pl-9 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
              />
            </div>
            <button
              onClick={() => setOnlyUnread((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                onlyUnread
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                  : "hover:bg-neutral-50 dark:hover:bg-neutral-800"
              }`}
            >
              仅未读
            </button>
            <button
              onClick={() => setOnlyBookmarked((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                onlyBookmarked
                  ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                  : "hover:bg-neutral-50 dark:hover:bg-neutral-800"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              收藏
            </button>
          </div>
        </div>

        {failedSources.length > 0 && (
          <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            部分新闻源本次暂时无法连接：
            {failedSources.map((f) => `${f.sourceName}(${f.error})`).join("、")}
            。不影响其余新闻正常阅读。
          </div>
        )}
      </div>

      {/* Article List */}
      {loading && news.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border bg-white dark:bg-[#18191C]"
            />
          ))}
        </div>
      ) : filteredNews.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-white p-12 text-center dark:bg-[#18191C]">
          <Rss className="mx-auto h-8 w-8 text-neutral-300 dark:text-neutral-600" />
          <p className="mt-3 text-sm font-medium">没有符合条件的新闻</p>
          <p className="mt-1 text-xs text-neutral-500">
            尝试切换分类、清空搜索词，或点击「管理新闻源」开启更多媒体。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNews.map((item) => {
            const isRead = readNewsIds.includes(item.id);
            const isBookmarked = bookmarkedNewsIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`group rounded-2xl border bg-white p-4 transition hover:border-blue-300/80 hover:shadow-xs dark:bg-[#18191C] dark:hover:border-blue-500/40 ${
                  isRead ? "opacity-75" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 font-medium text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                        {item.sourceName}
                      </span>
                      <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 dark:bg-neutral-800">
                        {item.category}
                      </span>
                      <span>{formatRelativeTime(item.publishedAt)}</span>
                      {!isRead && (
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                      )}
                    </div>

                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onMarkRead(item.id)}
                      className="mt-2 inline-flex items-start gap-1.5 text-base font-semibold leading-snug transition hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 opacity-40 transition group-hover:opacity-100" />
                    </a>

                    {item.summary && (
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {item.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <button
                      onClick={() => onToggleBookmark(item.id)}
                      title={isBookmarked ? "取消收藏" : "收藏文章"}
                      className={`rounded-xl p-2 transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                        isBookmarked
                          ? "text-amber-500"
                          : "text-neutral-400 hover:text-neutral-700"
                      }`}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={isBookmarked ? "currentColor" : "none"}
                      />
                    </button>
                    <button
                      onClick={() => onToggleRead(item.id)}
                      title={isRead ? "标为未读" : "标为已读"}
                      className={`rounded-xl p-2 transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                        isRead
                          ? "text-emerald-600"
                          : "text-neutral-400 hover:text-neutral-700"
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
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border bg-white shadow-xl dark:bg-[#18191C]">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="text-base font-semibold">管理新闻源</h2>
                <p className="text-xs text-neutral-500">
                  勾选你想每天关注的媒体，修改后自动生效
                </p>
              </div>
              <button
                onClick={() => setShowSourceModal(false)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Friendly Explanation of RSS */}
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
                <div className="flex items-center gap-1.5 font-semibold">
                  <HelpCircle className="h-4 w-4 shrink-0" />
                  <span>什么是 RSS 自动抓取？</span>
                </div>
                <p className="mt-1">
                  你可以把它想象成<strong>免费的“报纸自动投递”</strong>。绝大多数新闻网站、科技媒体和博客都会公开一个叫
                  RSS 的订阅地址，本网站会自动帮你把这些来源的最新头条汇总到一起，不需要你每天手动打开十几个网站。
                </p>
              </div>

              {/* Built-in & Custom Source List */}
              <div className="space-y-2">
                {sources.map((src) => (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-3 rounded-xl border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{src.name}</span>
                        <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                          {src.category}
                        </span>
                        {src.isCustom && (
                          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[11px] text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                            自定义
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-neutral-500">
                        {src.description} · {src.url}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {src.isCustom && (
                        <button
                          onClick={() => onRemoveCustomSource(src.id)}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                          title="删除自定义源"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => onToggleSource(src.id)}
                        className={`relative h-6 w-11 rounded-full transition ${
                          src.enabled
                            ? "bg-blue-600"
                            : "bg-neutral-300 dark:bg-neutral-700"
                        }`}
                        aria-label={`切换 ${src.name}`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                            src.enabled ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom RSS Form */}
              <form
                onSubmit={handleAddCustom}
                className="space-y-3 rounded-xl border bg-[#FAF9F6] p-4 dark:bg-[#202227]"
              >
                <div className="text-sm font-semibold">添加自定义 RSS 新闻源</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="名称（如：知乎日报）"
                    className="rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#18191C]"
                  />
                  <select
                    value={customCategory}
                    onChange={(e) =>
                      setCustomCategory(e.target.value as NewsCategory)
                    }
                    className="rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#18191C]"
                  >
                    <option value="自定义">自定义</option>
                    <option value="综合">综合</option>
                    <option value="科技">科技</option>
                    <option value="商业">商业</option>
                    <option value="效率">效率</option>
                    <option value="国际">国际</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
                  >
                    <Plus className="h-4 w-4" />
                    添加并启用
                  </button>
                </div>
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="粘贴 RSS/Atom 订阅链接（例如 https://example.com/rss.xml）"
                  className="w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#18191C]"
                />
                {formError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {formError}
                  </p>
                )}
              </form>
            </div>

            <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
              <button
                onClick={() => {
                  setShowSourceModal(false);
                  onRefresh();
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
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
