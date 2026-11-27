"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Circle,
  ExternalLink,
  Inbox,
  Newspaper,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { InboxMessage, NavTab, NewsItem, TodoItem } from "@/lib/types";
import {
  formatChineseDate,
  formatClock,
  formatRelativeTime,
  getGreeting,
} from "@/lib/format";

interface OverviewSectionProps {
  news: NewsItem[];
  newsLoading: boolean;
  readNewsIds: string[];
  bookmarkedNewsIds: string[];
  messages: InboxMessage[];
  todos: TodoItem[];
  onRefreshNews: () => void;
  onNavigate: (tab: NavTab) => void;
  onMarkNewsRead: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onToggleTodo: (id: string) => void;
  onAddTodo: (text: string) => void;
}

export function OverviewSection({
  news,
  newsLoading,
  readNewsIds,
  bookmarkedNewsIds,
  messages,
  todos,
  onRefreshNews,
  onNavigate,
  onMarkNewsRead,
  onToggleBookmark,
  onToggleTodo,
  onAddTodo,
}: OverviewSectionProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [quickTodo, setQuickTodo] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const unreadNewsCount = news.filter((n) => !readNewsIds.includes(n.id)).length;
  const unreadMsgCount = messages.filter((m) => !m.read).length;
  const completedTodos = todos.filter((t) => t.done).length;
  const topNews = news.slice(0, 6);
  const recentMessages = messages.slice(0, 4);

  const handleQuickAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTodo.trim();
    if (!trimmed) return;
    onAddTodo(trimmed);
    setQuickTodo("");
  };

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <section className="rounded-2xl border bg-white p-6 shadow-xs dark:bg-[#18191C]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{formatChineseDate(now)}</span>
              <span>·</span>
              <span className="tabular-nums">{formatClock(now)}</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">
              {getGreeting(now)}，欢迎回到每日工作台
            </h1>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              今日已为你聚合 {news.length} 条最新资讯，收件箱有 {unreadMsgCount} 条未读消息。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onRefreshNews}
              disabled={newsLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-[#FAF9F6] px-3.5 py-2 text-sm font-medium transition hover:bg-neutral-100 disabled:opacity-50 dark:bg-[#222429] dark:hover:bg-[#2A2D34]"
            >
              <RefreshCw
                className={`h-4 w-4 ${newsLoading ? "animate-spin" : ""}`}
              />
              刷新新闻
            </button>
            <button
              onClick={() => onNavigate("inbox")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
            >
              <Inbox className="h-4 w-4" />
              打开收件箱
            </button>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          onClick={() => onNavigate("news")}
          className="group rounded-2xl border bg-white p-4 text-left transition hover:border-blue-300 hover:shadow-xs dark:bg-[#18191C] dark:hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>未读新闻</span>
            <Newspaper className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {unreadNewsCount}
            </span>
            <span className="text-xs text-neutral-400">/ {news.length} 条</span>
          </div>
        </button>

        <button
          onClick={() => onNavigate("inbox")}
          className="group rounded-2xl border bg-white p-4 text-left transition hover:border-emerald-300 hover:shadow-xs dark:bg-[#18191C] dark:hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>未读消息</span>
            <Inbox className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {unreadMsgCount}
            </span>
            <span className="text-xs text-neutral-400">
              共 {messages.length} 条
            </span>
          </div>
        </button>

        <button
          onClick={() => onNavigate("news")}
          className="group rounded-2xl border bg-white p-4 text-left transition hover:border-amber-300 hover:shadow-xs dark:bg-[#18191C] dark:hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>收藏文章</span>
            <Bookmark className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {bookmarkedNewsIds.length}
            </span>
            <span className="text-xs text-neutral-400">已归档</span>
          </div>
        </button>

        <button
          onClick={() => onNavigate("tools")}
          className="group rounded-2xl border bg-white p-4 text-left transition hover:border-violet-300 hover:shadow-xs dark:bg-[#18191C] dark:hover:border-violet-500/40"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>今日待办</span>
            <CheckCircle2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">
              {completedTodos}
            </span>
            <span className="text-xs text-neutral-400">/ {todos.length} 完成</span>
          </div>
        </button>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Top News */}
        <section className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-7 dark:bg-[#18191C]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">今日精选新闻</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                自动从你开启的媒体源实时拉取
              </p>
            </div>
            <button
              onClick={() => onNavigate("news")}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              查看全部
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {newsLoading && topNews.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/70"
                />
              ))}
            </div>
          ) : topNews.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-neutral-500">
              暂无新闻内容，点击上方「刷新新闻」或在新闻页启用订阅源。
            </div>
          ) : (
            <div className="divide-y">
              {topNews.map((item) => {
                const isRead = readNewsIds.includes(item.id);
                const isBookmarked = bookmarkedNewsIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    className="group flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                          {item.sourceName}
                        </span>
                        <span>{formatRelativeTime(item.publishedAt)}</span>
                      </div>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onMarkNewsRead(item.id)}
                        className={`mt-1 flex items-center gap-1.5 text-sm font-medium leading-snug transition hover:text-blue-600 dark:hover:text-blue-400 ${
                          isRead ? "text-neutral-400 dark:text-neutral-500" : ""
                        }`}
                      >
                        <span className="line-clamp-2">{item.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-60" />
                      </a>
                    </div>
                    <button
                      onClick={() => onToggleBookmark(item.id)}
                      title={isBookmarked ? "取消收藏" : "收藏文章"}
                      className={`mt-1 shrink-0 rounded-lg p-1.5 transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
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
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right column: Recent Inbox + Quick Todos */}
        <div className="space-y-6 lg:col-span-5">
          {/* Latest Inbox */}
          <section className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="text-base font-semibold">最新消息收件箱</h2>
              <button
                onClick={() => onNavigate("inbox")}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                全部消息
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {recentMessages.length === 0 ? (
              <p className="py-4 text-center text-sm text-neutral-500">
                收件箱空空如也
              </p>
            ) : (
              <div className="space-y-2.5">
                {recentMessages.map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => onNavigate("inbox")}
                    className="block w-full rounded-xl border bg-[#FAF9F6]/70 p-3 text-left transition hover:border-blue-300 dark:bg-[#202227] dark:hover:border-blue-500/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-neutral-600 dark:text-neutral-300">
                        {!msg.read && (
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                        )}
                        {msg.source}
                      </span>
                      <span className="text-neutral-400">
                        {formatRelativeTime(msg.createdAt)}
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-1 text-sm font-medium">
                      {msg.title}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {msg.content}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Quick Todos */}
          <section className="rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold">今日待办</h2>
              <span className="text-xs text-neutral-400">
                {completedTodos}/{todos.length}
              </span>
            </div>
            <form onSubmit={handleQuickAddTodo} className="mb-3 flex gap-2">
              <input
                type="text"
                value={quickTodo}
                onChange={(e) => setQuickTodo(e.target.value)}
                placeholder="快速添加一条待办..."
                className="flex-1 rounded-xl border bg-[#FAF9F6] px-3 py-1.5 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-neutral-700 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
            <div className="space-y-1.5">
              {todos.slice(0, 5).map((todo) => (
                <button
                  key={todo.id}
                  onClick={() => onToggleTodo(todo.id)}
                  className="flex w-full items-start gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm transition hover:bg-neutral-100/80 dark:hover:bg-neutral-800/70"
                >
                  {todo.done ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
                  )}
                  <span
                    className={
                      todo.done
                        ? "text-neutral-400 line-through"
                        : "text-neutral-800 dark:text-neutral-200"
                    }
                  >
                    {todo.text}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
