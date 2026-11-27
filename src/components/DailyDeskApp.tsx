"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpenCheck,
  Inbox,
  Moon,
  Newspaper,
  Settings,
  Sun,
  Wrench,
} from "lucide-react";
import {
  DEFAULT_NEWS_SOURCES,
  DEFAULT_NOTES,
  DEFAULT_QUICK_LINKS,
  DEFAULT_TODOS,
  mergeNewsSources,
} from "@/lib/default-sources";
import { readLocalStorage, writeLocalStorage } from "@/lib/format";
import type {
  DailyBriefing,
  DrillUserAttempt,
  InboxMessage,
  MessagePriority,
  NavTab,
  NewsItem,
  NewsSource,
  QuickLink,
  QuickNote,
  SourceFetchStatus,
  StorageMode,
  TodoItem,
} from "@/lib/types";
import { BriefingSection } from "./BriefingSection";
import { NewsSection } from "./NewsSection";
import { InboxSection } from "./InboxSection";
import { ToolsSection } from "./ToolsSection";
import { SettingsSection } from "./SettingsSection";

const KEYS = {
  sourcesV1: "dailydesk:sources:v1",
  sources: "dailydesk:sources:v2-finance",
  readNews: "dailydesk:readNews:v1",
  bookmarkedNews: "dailydesk:bookmarkedNews:v1",
  todos: "dailydesk:todos:v2-finance",
  links: "dailydesk:links:v2-finance",
  notes: "dailydesk:notes:v2-finance",
  attempts: "dailydesk:briefingAttempts:v1",
  darkMode: "dailydesk:darkMode:v1",
  autoRefresh: "dailydesk:autoRefresh:v1",
};

export function DailyDeskApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("briefing");
  const [darkMode, setDarkMode] = useState(false);
  const [autoRefreshMinutes, setAutoRefreshMinutes] = useState(30);
  const [toast, setToast] = useState<string | null>(null);

  // User persisted state
  const [sources, setSources] = useState<NewsSource[]>(DEFAULT_NEWS_SOURCES);
  const [readNewsIds, setReadNewsIds] = useState<string[]>([]);
  const [bookmarkedNewsIds, setBookmarkedNewsIds] = useState<string[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>(DEFAULT_TODOS);
  const [links, setLinks] = useState<QuickLink[]>(DEFAULT_QUICK_LINKS);
  const [notes, setNotes] = useState<QuickNote[]>(DEFAULT_NOTES);
  const [attempts, setAttempts] = useState<Record<string, DrillUserAttempt>>({});

  // Server data
  const [briefings, setBriefings] = useState<DailyBriefing[]>([]);
  const [briefingsLoading, setBriefingsLoading] = useState(true);

  const [news, setNews] = useState<NewsItem[]>([]);
  const [sourceStatuses, setSourceStatuses] = useState<SourceFetchStatus[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsInitialized, setNewsInitialized] = useState(false);

  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [storageMode, setStorageMode] = useState<StorageMode>("local-file");
  const [webhookSecretEnabled, setWebhookSecretEnabled] = useState(false);

  const notify = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 2800);
  }, []);

  // Hydrate client localStorage once on mount (with safe migration from v1 custom sources)
  useEffect(() => {
    const savedV2 = readLocalStorage<NewsSource[] | null>(KEYS.sources, null);
    if (savedV2) {
      setSources(mergeNewsSources(savedV2));
    } else {
      const legacyV1 = readLocalStorage<NewsSource[] | null>(
        KEYS.sourcesV1,
        null
      );
      setSources(mergeNewsSources(legacyV1));
    }
    setReadNewsIds(readLocalStorage<string[]>(KEYS.readNews, []));
    setBookmarkedNewsIds(readLocalStorage<string[]>(KEYS.bookmarkedNews, []));
    setTodos(readLocalStorage<TodoItem[]>(KEYS.todos, DEFAULT_TODOS));
    setLinks(readLocalStorage<QuickLink[]>(KEYS.links, DEFAULT_QUICK_LINKS));
    setNotes(readLocalStorage<QuickNote[]>(KEYS.notes, DEFAULT_NOTES));
    setAttempts(
      readLocalStorage<Record<string, DrillUserAttempt>>(KEYS.attempts, {})
    );
    const savedDark = readLocalStorage<boolean>(KEYS.darkMode, false);
    setDarkMode(savedDark);
    setAutoRefreshMinutes(readLocalStorage<number>(KEYS.autoRefresh, 30));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", darkMode);
    writeLocalStorage(KEYS.darkMode, darkMode);
  }, [darkMode, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.sources, sources);
  }, [sources, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.readNews, readNewsIds);
  }, [readNewsIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.bookmarkedNews, bookmarkedNewsIds);
  }, [bookmarkedNewsIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.todos, todos);
  }, [todos, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.links, links);
  }, [links, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.notes, notes);
  }, [notes, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.attempts, attempts);
  }, [attempts, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.autoRefresh, autoRefreshMinutes);
  }, [autoRefreshMinutes, hydrated]);

  const fetchBriefings = useCallback(
    async (silent = false) => {
      setBriefingsLoading(true);
      try {
        const res = await fetch("/api/briefings", { cache: "no-store" });
        if (!res.ok) throw new Error("briefings fetch failed");
        const data = (await res.json()) as {
          briefings: DailyBriefing[];
          storageMode: StorageMode;
        };
        setBriefings(data.briefings ?? []);
        if (data.storageMode) setStorageMode(data.storageMode);
        if (!silent) notify(`已同步 ${data.briefings?.length ?? 0} 期双 AI 研报`);
      } catch {
        if (!silent) notify("加载研报失败，请稍后重试");
      } finally {
        setBriefingsLoading(false);
      }
    },
    [notify]
  );

  const fetchNews = useCallback(
    async (targetSources?: NewsSource[], silent = false) => {
      setNewsLoading(true);
      try {
        const res = await fetch("/api/news", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sources: targetSources ?? sources }),
        });
        if (!res.ok) throw new Error("fetch failed");
        const data = (await res.json()) as {
          items: NewsItem[];
          sourceStatuses: SourceFetchStatus[];
          fetchedAt: string;
        };
        setNews(data.items ?? []);
        setSourceStatuses(data.sourceStatuses ?? []);
        setFetchedAt(data.fetchedAt ?? new Date().toISOString());
        setNewsInitialized(true);
        if (!silent) notify(`已更新 ${data.items?.length ?? 0} 条财经资讯`);
      } catch {
        if (!silent) notify("刷新财经新闻失败，请稍后重试");
      } finally {
        setNewsLoading(false);
      }
    },
    [sources, notify]
  );

  const fetchInbox = useCallback(async () => {
    setInboxLoading(true);
    try {
      const res = await fetch("/api/inbox", { cache: "no-store" });
      if (!res.ok) throw new Error("inbox fetch failed");
      const data = (await res.json()) as {
        messages: InboxMessage[];
        storageMode: StorageMode;
        webhookSecretEnabled: boolean;
      };
      setMessages(data.messages ?? []);
      setStorageMode(data.storageMode ?? "local-file");
      setWebhookSecretEnabled(Boolean(data.webhookSecretEnabled));
    } catch {
      notify("加载收件箱失败");
    } finally {
      setInboxLoading(false);
    }
  }, [notify]);

  // Initial load: prioritize briefings + inbox so landing page is fast
  useEffect(() => {
    if (!hydrated) return;
    void fetchBriefings(true);
    void fetchInbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Lazy load RSS news when opening News tab for the first time
  useEffect(() => {
    if (!hydrated || activeTab !== "news" || newsInitialized || newsLoading) {
      return;
    }
    void fetchNews(sources, true);
  }, [hydrated, activeTab, newsInitialized, newsLoading, fetchNews, sources]);

  // Optional auto refresh timer
  useEffect(() => {
    if (!hydrated || autoRefreshMinutes <= 0) return;
    const ms = autoRefreshMinutes * 60 * 1000;
    const id = setInterval(() => {
      void fetchBriefings(true);
      void fetchInbox();
      if (newsInitialized) void fetchNews(sources, true);
    }, ms);
    return () => clearInterval(id);
  }, [
    hydrated,
    autoRefreshMinutes,
    fetchBriefings,
    fetchNews,
    fetchInbox,
    sources,
    newsInitialized,
  ]);

  // Briefing drill attempt handler
  const handleSaveAttempt = (
    briefingId: string,
    patch: Partial<DrillUserAttempt>
  ) => {
    setAttempts((prev) => {
      const existing = prev[briefingId] ?? {
        briefingId,
        userAnswer: "",
        watchNote: "",
        revealed: false,
      };
      return {
        ...prev,
        [briefingId]: { ...existing, ...patch },
      };
    });
  };

  // News handlers
  const handleMarkNewsRead = (id: string) => {
    setReadNewsIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleToggleNewsRead = (id: string) => {
    setReadNewsIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleBookmark = (id: string) => {
    setBookmarkedNewsIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleToggleSource = (id: string) => {
    setSources((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleAddCustomSource = (
    input: Omit<NewsSource, "id" | "enabled" | "isCustom">
  ) => {
    const next: NewsSource = {
      ...input,
      id: `custom-${Date.now()}`,
      enabled: true,
      isCustom: true,
    };
    setSources((prev) => [next, ...prev]);
    notify(`已添加财经信源：${next.name}`);
  };

  const handleRemoveCustomSource = (id: string) => {
    setSources((prev) => prev.filter((s) => s.id !== id));
    notify("已移除自定义信源");
  };

  // Inbox handlers
  const handleCreateMessage = async (payload: {
    title: string;
    content: string;
    tag: string;
    priority: MessagePriority;
    url?: string;
  }) => {
    const res = await fetch("/api/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as { message: InboxMessage };
      setMessages((prev) => [data.message, ...prev]);
      notify("消息已保存到收件箱");
    } else {
      notify("保存失败，请检查输入");
    }
  };

  const handleSendTestWebhook = async (secret?: string) => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (secret) headers["x-webhook-secret"] = secret;

    const res = await fetch("/api/webhook", {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "财经晨报 Webhook 测试通知",
        content:
          "你的 Webhook 接收通道正常！云端定时任务发布双 AI 研报或盘中监控告警时，都可以自动推送到这里。",
        source: "Webhook 测试",
        tag: "测试推送",
        priority: "important",
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { message: InboxMessage };
      setMessages((prev) => [data.message, ...prev]);
      notify("测试推送已成功送达收件箱");
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      notify(err.error || "推送失败，请检查密钥");
    }
  };

  const handleToggleMessageRead = async (id: string, currentRead: boolean) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, read: !currentRead } : m))
    );
    await fetch("/api/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read: !currentRead }),
    });
  };

  const handleToggleMessageStar = async (id: string, currentStar: boolean) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, starred: !currentStar } : m))
    );
    await fetch("/api/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, starred: !currentStar }),
    });
  };

  const handleDeleteMessage = async (id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    await fetch(`/api/inbox?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    notify("已删除消息");
  };

  const handleMarkAllRead = async () => {
    setMessages((prev) => prev.map((m) => ({ ...m, read: true })));
    await fetch("/api/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    notify("已全部标为已读");
  };

  const handleClearRead = async () => {
    const res = await fetch("/api/inbox?clearRead=true", { method: "DELETE" });
    if (res.ok) {
      const data = (await res.json()) as { messages: InboxMessage[] };
      setMessages(data.messages);
      notify("已清理非星标的已读消息");
    }
  };

  // Tools handlers
  const handleAddTodo = (text: string) => {
    setTodos((prev) => [
      {
        id: `todo-${Date.now()}`,
        text,
        done: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleToggleTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  };

  const handleDeleteTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearDoneTodos = () => {
    setTodos((prev) => prev.filter((t) => !t.done));
  };

  const handleAddLink = (link: Omit<QuickLink, "id">) => {
    setLinks((prev) => [...prev, { ...link, id: `ql-${Date.now()}` }]);
    notify(`已添加快捷网址：${link.title}`);
  };

  const handleDeleteLink = (id: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const handleAddNote = () => {
    const next: QuickNote = {
      id: `note-${Date.now()}`,
      title: "新复盘笔记",
      content: "",
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [next, ...prev]);
  };

  const handleUpdateNote = (
    id: string,
    patch: { title?: string; content?: string }
  ) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  // Backup handlers
  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      sources,
      readNewsIds,
      bookmarkedNewsIds,
      todos,
      links,
      notes,
      attempts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailydesk-finance-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("已导出个人学习与配置备份");
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<{
          sources: NewsSource[];
          readNewsIds: string[];
          bookmarkedNewsIds: string[];
          todos: TodoItem[];
          links: QuickLink[];
          notes: QuickNote[];
          attempts: Record<string, DrillUserAttempt>;
        }>;
        if (Array.isArray(parsed.sources))
          setSources(mergeNewsSources(parsed.sources));
        if (Array.isArray(parsed.readNewsIds)) setReadNewsIds(parsed.readNewsIds);
        if (Array.isArray(parsed.bookmarkedNewsIds))
          setBookmarkedNewsIds(parsed.bookmarkedNewsIds);
        if (Array.isArray(parsed.todos)) setTodos(parsed.todos);
        if (Array.isArray(parsed.links)) setLinks(parsed.links);
        if (Array.isArray(parsed.notes)) setNotes(parsed.notes);
        if (parsed.attempts && typeof parsed.attempts === "object")
          setAttempts(parsed.attempts);
        notify("数据备份恢复成功");
      } catch {
        notify("导入失败：JSON 文件格式不正确");
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    setSources(DEFAULT_NEWS_SOURCES);
    setReadNewsIds([]);
    setBookmarkedNewsIds([]);
    setTodos(DEFAULT_TODOS);
    setLinks(DEFAULT_QUICK_LINKS);
    setNotes(DEFAULT_NOTES);
    notify("已恢复默认财经学习配置");
  };

  const unreadNewsCount = news.filter((n) => !readNewsIds.includes(n.id)).length;
  const unreadInboxCount = messages.filter((m) => !m.read).length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: "briefing",
      label: "今日研报",
      icon: BookOpenCheck,
      badge: briefings.length > 0 ? briefings.length : undefined,
    },
    { id: "news", label: "财经新闻库", icon: Newspaper, badge: unreadNewsCount },
    { id: "inbox", label: "通知收件箱", icon: Inbox, badge: unreadInboxCount },
    { id: "tools", label: "复盘与工具", icon: Wrench },
    { id: "settings", label: "设置与部署", icon: Settings },
  ];

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r bg-white px-4 py-6 lg:sticky lg:top-0 lg:flex lg:h-screen dark:bg-[#151619]">
        <div>
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-sm font-bold text-white shadow-xs">
                宏
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight">
                  宏观投资日课
                </div>
                <div className="text-[11px] text-neutral-400">
                  Gemini × GPT 研报台
                </div>
              </div>
            </div>
            <button
              onClick={() => setDarkMode((d) => !d)}
              className="rounded-lg p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
              title={darkMode ? "切换为浅色模式" : "切换为深色模式"}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <nav className="mt-7 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                      : "text-neutral-600 hover:bg-neutral-100/80 dark:text-neutral-400 dark:hover:bg-neutral-800/70"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        active
                          ? "bg-blue-600 text-white"
                          : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                      }`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-xl border bg-[#FAF9F6] px-3 py-2.5 text-[11px] leading-relaxed text-neutral-500 dark:bg-[#1E2025] dark:text-neutral-400">
          中美宏观 · 美股/A股兼顾 · 每天 10 分钟深读一件事
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden dark:bg-[#151619]/90">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
            宏
          </div>
          <span className="text-sm font-semibold">宏观投资日课</span>
        </div>
        <button
          onClick={() => setDarkMode((d) => !d)}
          className="rounded-lg p-1.5 text-neutral-600 dark:text-neutral-300"
          aria-label="切换主题"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === "briefing" && (
          <BriefingSection
            briefings={briefings}
            loading={briefingsLoading}
            attempts={attempts}
            onSaveAttempt={handleSaveAttempt}
            onRefresh={() => void fetchBriefings(false)}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "news" && (
          <NewsSection
            news={news}
            sources={sources}
            statuses={sourceStatuses}
            fetchedAt={fetchedAt}
            loading={newsLoading}
            readNewsIds={readNewsIds}
            bookmarkedNewsIds={bookmarkedNewsIds}
            onRefresh={() => void fetchNews()}
            onMarkRead={handleMarkNewsRead}
            onToggleRead={handleToggleNewsRead}
            onToggleBookmark={handleToggleBookmark}
            onToggleSource={handleToggleSource}
            onAddCustomSource={handleAddCustomSource}
            onRemoveCustomSource={handleRemoveCustomSource}
          />
        )}

        {activeTab === "inbox" && (
          <InboxSection
            messages={messages}
            loading={inboxLoading}
            storageMode={storageMode}
            webhookSecretEnabled={webhookSecretEnabled}
            onRefresh={() => void fetchInbox()}
            onCreateMessage={handleCreateMessage}
            onSendTestWebhook={handleSendTestWebhook}
            onToggleRead={handleToggleMessageRead}
            onToggleStar={handleToggleMessageStar}
            onDeleteMessage={handleDeleteMessage}
            onMarkAllRead={handleMarkAllRead}
            onClearRead={handleClearRead}
            onNotify={notify}
          />
        )}

        {activeTab === "tools" && (
          <ToolsSection
            todos={todos}
            links={links}
            notes={notes}
            onAddTodo={handleAddTodo}
            onToggleTodo={handleToggleTodo}
            onDeleteTodo={handleDeleteTodo}
            onClearDoneTodos={handleClearDoneTodos}
            onAddLink={handleAddLink}
            onDeleteLink={handleDeleteLink}
            onAddNote={handleAddNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
          />
        )}

        {activeTab === "settings" && (
          <SettingsSection
            darkMode={darkMode}
            autoRefreshMinutes={autoRefreshMinutes}
            storageMode={storageMode}
            webhookSecretEnabled={webhookSecretEnabled}
            onToggleDarkMode={setDarkMode}
            onChangeAutoRefresh={setAutoRefreshMinutes}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onResetDefaults={handleResetDefaults}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t bg-white/95 px-2 py-2 backdrop-blur-md lg:hidden dark:bg-[#151619]/95">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium ${
                active
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-neutral-500 dark:text-neutral-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label.slice(0, 4)}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute top-0 right-1 h-2 w-2 rounded-full bg-blue-600" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-5 bottom-20 z-50 rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6 dark:bg-white dark:text-neutral-900">
          {toast}
        </div>
      )}
    </div>
  );
}
