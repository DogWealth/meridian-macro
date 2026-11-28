"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  FileSpreadsheet,
  Inbox,
  LayoutGrid,
  Menu,
  Moon,
  Newspaper,
  Scale,
  Settings,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  X,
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
  DailyEarningsReport,
  DrillUserAttempt,
  InboxMessage,
  MessagePriority,
  MultiTimeframeMarketStudy,
  NavTab,
  NewsItem,
  NewsSource,
  QuickLink,
  QuickNote,
  SourceFetchStatus,
  StorageMode,
  TodoItem,
} from "@/lib/types";
import type { CrossNavigationTarget } from "./PrimerSection";
import { CurriculumSection } from "./CurriculumSection";
import { TrackRecordSection } from "./TrackRecordSection";
import { BriefingSection } from "./BriefingSection";
import { EarningsSection } from "./EarningsSection";
import { TechnicalSection } from "./TechnicalSection";
import { MacroPulseStrip } from "./MacroPulseStrip";
import { AllocationLabPanel } from "./AllocationLabPanel";
import { NewsSection } from "./NewsSection";
import { InboxSection } from "./InboxSection";
import { ToolsSection } from "./ToolsSection";
import { SettingsSection } from "./SettingsSection";

type LabSubTab = "earnings" | "technical" | "allocation";
type AllocationSubView = "household" | "world_ledger";

const KEYS = {
  sourcesV1: "dailydesk:sources:v1",
  sources: "dailydesk:sources:v2-finance",
  readNews: "dailydesk:readNews:v1",
  bookmarkedNews: "dailydesk:bookmarkedNews:v1",
  todos: "dailydesk:todos:v2-finance",
  links: "dailydesk:links:v2-finance",
  notes: "dailydesk:notes:v2-finance",
  attempts: "dailydesk:briefingAttempts:v1",
  masteredLessons: "dailydesk:masteredLessons:v1",
  darkMode: "dailydesk:darkMode:v1",
  autoRefresh: "dailydesk:autoRefresh:v1",
};

export function DailyDeskApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("briefing");
  const [labSubTab, setLabSubTab] = useState<LabSubTab>("earnings");
  const [allocationSubView, setAllocationSubView] =
    useState<AllocationSubView>("household");
  const [utilityDrawerOpen, setUtilityDrawerOpen] = useState(false);
  const utilityDrawerRef = useRef<HTMLDivElement | null>(null);
  const [selectedBriefingId, setSelectedBriefingId] = useState<string | null>(
    null
  );
  const [pendingAnchorId, setPendingAnchorId] = useState<string | null>(null);
  const [highlightAnchorId, setHighlightAnchorId] = useState<string | null>(
    null
  );
  const [darkMode, setDarkMode] = useState(false);
  const [autoRefreshMinutes, setAutoRefreshMinutes] = useState(30);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // User persisted state
  const [sources, setSources] = useState<NewsSource[]>(DEFAULT_NEWS_SOURCES);
  const [readNewsIds, setReadNewsIds] = useState<string[]>([]);
  const [bookmarkedNewsIds, setBookmarkedNewsIds] = useState<string[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>(DEFAULT_TODOS);
  const [links, setLinks] = useState<QuickLink[]>(DEFAULT_QUICK_LINKS);
  const [notes, setNotes] = useState<QuickNote[]>(DEFAULT_NOTES);
  const [attempts, setAttempts] = useState<Record<string, DrillUserAttempt>>(
    {}
  );
  const [masteredLessonIds, setMasteredLessonIds] = useState<string[]>([]);

  // Server data
  const [briefings, setBriefings] = useState<DailyBriefing[]>([]);
  const [briefingsLoading, setBriefingsLoading] = useState(true);
  const [briefingsError, setBriefingsError] = useState<string | null>(null);

  const [mtfStudies, setMtfStudies] = useState<MultiTimeframeMarketStudy[]>([]);
  const [mtfFetchedAt, setMtfFetchedAt] = useState<string | null>(null);
  const [mtfLoading, setMtfLoading] = useState(false);
  const [mtfInitialized, setMtfInitialized] = useState(false);

  const [earningsReports, setEarningsReports] = useState<DailyEarningsReport[]>(
    []
  );
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [earningsInitialized, setEarningsInitialized] = useState(false);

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

  // Hydrate client localStorage once on mount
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
    setMasteredLessonIds(
      readLocalStorage<string[]>(KEYS.masteredLessons, [])
    );
    const savedDark = readLocalStorage<boolean>(KEYS.darkMode, false);
    setDarkMode(savedDark);
    setAutoRefreshMinutes(readLocalStorage<number>(KEYS.autoRefresh, 30));

    // Sync initial tab / lab sub-tab / edition / anchor from URL (backward-compatible)
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get("tab") as NavTab | null;
    const urlSub = params.get("sub");
    const validTabs: NavTab[] = [
      "briefing",
      "primer",
      "lab",
      "track-record",
      "earnings",
      "technical",
      "news",
      "inbox",
      "tools",
      "settings",
    ];
    if (urlTab && validTabs.includes(urlTab)) {
      if (urlTab === "earnings") {
        setActiveTab("lab");
        setLabSubTab("earnings");
      } else if (urlTab === "technical") {
        setActiveTab("lab");
        setLabSubTab("technical");
      } else {
        setActiveTab(urlTab);
        if (urlTab === "lab") {
          if (urlSub === "technical") setLabSubTab("technical");
          else if (urlSub === "allocation") {
            setLabSubTab("allocation");
            setAllocationSubView("household");
          } else if (urlSub === "world_ledger") {
            setLabSubTab("allocation");
            setAllocationSubView("world_ledger");
          } else {
            setLabSubTab("earnings");
          }
        }
      }
    }
    const urlEdition = params.get("edition");
    if (urlEdition) {
      setSelectedBriefingId(urlEdition);
    }
    const urlHash = window.location.hash.replace(/^#/, "");
    if (urlHash) {
      setPendingAnchorId(urlHash);
    }
    setHydrated(true);
  }, []);

  // Support browser Back/Forward across 4 pillars, lab sub-tabs & Primer <-> Briefing cross-jumps
  useEffect(() => {
    const validTabs: NavTab[] = [
      "briefing",
      "primer",
      "lab",
      "track-record",
      "earnings",
      "technical",
      "news",
      "inbox",
      "tools",
      "settings",
    ];
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab") as NavTab | null;
      const urlSub = params.get("sub");
      if (urlTab && validTabs.includes(urlTab)) {
        if (urlTab === "earnings") {
          setActiveTab("lab");
          setLabSubTab("earnings");
        } else if (urlTab === "technical") {
          setActiveTab("lab");
          setLabSubTab("technical");
        } else {
          setActiveTab(urlTab);
          if (urlTab === "lab") {
            if (urlSub === "technical") setLabSubTab("technical");
            else if (urlSub === "allocation") {
              setLabSubTab("allocation");
              setAllocationSubView("household");
            } else if (urlSub === "world_ledger") {
              setLabSubTab("allocation");
              setAllocationSubView("world_ledger");
            } else {
              setLabSubTab("earnings");
            }
          }
        }
      } else {
        setActiveTab("briefing");
      }
      const urlEdition = params.get("edition");
      setSelectedBriefingId(urlEdition || null);
      const urlHash = window.location.hash.replace(/^#/, "");
      if (urlHash) {
        setPendingAnchorId(urlHash);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Close top-right light utility drawer on outside click or Escape
  useEffect(() => {
    if (!utilityDrawerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        utilityDrawerRef.current &&
        !utilityDrawerRef.current.contains(e.target as Node)
      ) {
        setUtilityDrawerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUtilityDrawerOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [utilityDrawerOpen]);

  // Scroll cleanly to pending anchor after tab/edition renders
  useEffect(() => {
    if (!pendingAnchorId || briefingsLoading) return;
    const targetId = pendingAnchorId;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        setHighlightAnchorId(targetId);
        window.setTimeout(() => {
          setHighlightAnchorId((prev) => (prev === targetId ? null : prev));
        }, 2400);
      }
      setPendingAnchorId(null);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [pendingAnchorId, activeTab, selectedBriefingId, briefingsLoading]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", darkMode);
    writeLocalStorage(KEYS.darkMode, darkMode);
  }, [darkMode, hydrated]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(
        Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100))
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeTab]);

  // Persist user state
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
    writeLocalStorage(KEYS.masteredLessons, masteredLessonIds);
  }, [masteredLessonIds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocalStorage(KEYS.autoRefresh, autoRefreshMinutes);
  }, [autoRefreshMinutes, hydrated]);

  const fetchBriefings = useCallback(
    async (silent = false) => {
      setBriefingsLoading(true);
      setBriefingsError(null);
      try {
        const res = await fetch("/api/briefings", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          briefings: DailyBriefing[];
          storageMode: StorageMode;
        };
        setBriefings(data.briefings ?? []);
        if (data.storageMode) setStorageMode(data.storageMode);
        if (!silent) notify(`已同步 ${data.briefings?.length ?? 0} 期研报`);
      } catch {
        setBriefingsError("暂时无法连接研报服务，请稍后重试。");
        if (!silent) notify("刷新研报失败，请稍后重试");
      } finally {
        setBriefingsLoading(false);
      }
    },
    [notify]
  );

  const fetchEarnings = useCallback(
    async (silent = false) => {
      setEarningsLoading(true);
      try {
        const res = await fetch("/api/earnings", { cache: "no-store" });
        if (!res.ok) throw new Error("earnings fetch failed");
        const data = (await res.json()) as {
          reports: DailyEarningsReport[];
        };
        setEarningsReports(data.reports ?? []);
        setEarningsInitialized(true);
        if (!silent)
          notify(`已同步 ${data.reports?.length ?? 0} 期每日财报精读课`);
      } catch {
        if (!silent) notify("刷新财报精读课失败，请稍后重试");
      } finally {
        setEarningsLoading(false);
      }
    },
    [notify]
  );

  const fetchMtfStudies = useCallback(
    async (silent = false) => {
      setMtfLoading(true);
      try {
        const res = await fetch("/api/market/mtf", { cache: "no-store" });
        if (!res.ok) throw new Error("mtf market fetch failed");
        const data = (await res.json()) as {
          studies: MultiTimeframeMarketStudy[];
          fetchedAt: string;
        };
        setMtfStudies(data.studies ?? []);
        setMtfFetchedAt(data.fetchedAt ?? new Date().toISOString());
        setMtfInitialized(true);
        if (!silent)
          notify(`已同步 ${data.studies?.length ?? 0} 个标的四周期结构数据`);
      } catch {
        if (!silent) notify("刷新多周期行情失败，请稍后重试");
      } finally {
        setMtfLoading(false);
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

  useEffect(() => {
    if (!hydrated) return;
    void fetchBriefings(true);
    void fetchInbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Lazy load RSS news on first visit to News tab
  useEffect(() => {
    if (!hydrated || activeTab !== "news" || newsInitialized || newsLoading) {
      return;
    }
    void fetchNews(sources, true);
  }, [hydrated, activeTab, newsInitialized, newsLoading, fetchNews, sources]);

  // Lazy load Earnings lessons on first visit to Lab -> Earnings
  useEffect(() => {
    const onEarningsView =
      activeTab === "earnings" ||
      (activeTab === "lab" && labSubTab === "earnings");
    if (!hydrated || !onEarningsView || earningsInitialized || earningsLoading) {
      return;
    }
    void fetchEarnings(true);
  }, [
    hydrated,
    activeTab,
    labSubTab,
    earningsInitialized,
    earningsLoading,
    fetchEarnings,
  ]);

  // Lazy load Multi-Timeframe PA/ICT studies on first visit to Lab -> Technical
  useEffect(() => {
    const onTechView =
      activeTab === "technical" ||
      (activeTab === "lab" && labSubTab === "technical");
    if (!hydrated || !onTechView || mtfInitialized || mtfLoading) {
      return;
    }
    void fetchMtfStudies(true);
  }, [hydrated, activeTab, labSubTab, mtfInitialized, mtfLoading, fetchMtfStudies]);

  useEffect(() => {
    if (!hydrated || autoRefreshMinutes <= 0) return;
    const ms = autoRefreshMinutes * 60 * 1000;
    const id = setInterval(() => {
      void fetchBriefings(true);
      void fetchInbox();
      if (newsInitialized) void fetchNews(sources, true);
      if (mtfInitialized) void fetchMtfStudies(true);
    }, ms);
    return () => clearInterval(id);
  }, [
    hydrated,
    autoRefreshMinutes,
    fetchBriefings,
    fetchNews,
    fetchMtfStudies,
    fetchInbox,
    sources,
    newsInitialized,
    mtfInitialized,
  ]);

  const syncUrl = useCallback(
    (
      tab: NavTab,
      briefingId?: string | null,
      anchorId?: string,
      sub?: string
    ) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams();
      if (tab !== "briefing") params.set("tab", tab);
      if (tab === "lab" && sub && sub !== "earnings") params.set("sub", sub);
      if (briefingId) params.set("edition", briefingId);
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${anchorId ? `#${anchorId}` : ""}`;
      if (
        nextUrl !==
        `${window.location.pathname}${window.location.search}${window.location.hash}`
      ) {
        window.history.pushState({ tab, briefingId, anchorId, sub }, "", nextUrl);
      }
    },
    []
  );

  const openLab = (sub: LabSubTab, allocView?: AllocationSubView) => {
    setActiveTab("lab");
    setLabSubTab(sub);
    if (allocView) setAllocationSubView(allocView);
    setMobileMenuOpen(false);
    setUtilityDrawerOpen(false);
    setPendingAnchorId(null);
    const urlSub =
      sub === "allocation" && allocView === "world_ledger"
        ? "world_ledger"
        : sub;
    syncUrl("lab", selectedBriefingId, undefined, urlSub);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateTo = (tab: NavTab) => {
    setMobileMenuOpen(false);
    setUtilityDrawerOpen(false);
    setPendingAnchorId(null);
    if (tab === "earnings") {
      openLab("earnings");
      return;
    }
    if (tab === "technical") {
      openLab("technical");
      return;
    }
    setActiveTab(tab);
    syncUrl(
      tab,
      selectedBriefingId,
      undefined,
      tab === "lab" ? labSubTab : undefined
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleJumpToTarget = (target: CrossNavigationTarget) => {
    const nextEdition = target.briefingId ?? selectedBriefingId;
    if (target.briefingId) {
      setSelectedBriefingId(target.briefingId);
    }
    setMobileMenuOpen(false);
    setUtilityDrawerOpen(false);

    if (target.tab === "earnings" || target.tab === "technical") {
      const sub: LabSubTab =
        target.tab === "earnings" ? "earnings" : "technical";
      setActiveTab("lab");
      setLabSubTab(sub);
      syncUrl("lab", nextEdition, target.anchorId, sub);
    } else {
      setActiveTab(target.tab);
      syncUrl(
        target.tab,
        nextEdition,
        target.anchorId,
        target.tab === "lab" ? labSubTab : undefined
      );
    }

    if (target.anchorId) {
      setPendingAnchorId(target.anchorId);
    } else {
      setPendingAnchorId(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSelectBriefing = (id: string) => {
    setSelectedBriefingId(id);
    syncUrl(activeTab, id);
  };

  const handleToggleMastered = (lessonId: string) => {
    setMasteredLessonIds((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId]
    );
  };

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
        n.id === id
          ? { ...n, ...patch, updatedAt: new Date().toISOString() }
          : n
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
      masteredLessonIds,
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
          masteredLessonIds: string[];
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
        if (Array.isArray(parsed.masteredLessonIds))
          setMasteredLessonIds(parsed.masteredLessonIds);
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

  const unreadInboxCount = messages.filter((m) => !m.read).length;
  const pendingWatchCount = briefings.reduce(
    (sum, b) =>
      sum + (b.watchList?.filter((w) => w.status === "pending").length ?? 0),
    0
  );
  const activeBriefingForTech =
    (selectedBriefingId
      ? briefings.find((b) => b.id === selectedBriefingId)
      : briefings[0]) ?? null;

  const isUtilityTab =
    activeTab === "news" || activeTab === "tools" || activeTab === "settings";

  const primaryTabs: Array<{ id: NavTab; label: string; badge?: number }> = [
    { id: "briefing", label: "今日" },
    { id: "primer", label: "体系课" },
    { id: "lab", label: "实验室" },
    {
      id: "track-record",
      label: "回访",
      badge: pendingWatchCount > 0 ? pendingWatchCount : undefined,
    },
  ];

  const labSubTabs: Array<{
    id: LabSubTab;
    label: string;
    desc: string;
  }> = [
    {
      id: "earnings",
      label: "财报与反向估值",
      desc: "SEC 原表 · 5 步跟读 · 隐含预期与敏感性",
    },
    {
      id: "technical",
      label: "盘面与订单流",
      desc: "四周期结构 · 盲测仓位纪律 · OKX 实时足迹",
    },
    {
      id: "allocation",
      label: "家庭配置与世界账本",
      desc: "本位币压力测试 · 中美部门资产负债表对照",
    },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Editorial Top Masthead (4 Pillars + Top-Right Light Drawer) */}
      <header className="sticky top-0 z-40 border-b border-rule bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-5 sm:px-8 md:h-16">
          {/* Left: Publication Title */}
          <button
            onClick={() => navigateTo("briefing")}
            className="flex items-baseline gap-2.5 text-left transition hover:opacity-80"
          >
            <span className="font-editorial text-lg font-bold tracking-tight text-ink sm:text-xl">
              宏观投资日课
            </span>
            <span className="hidden font-numeric text-xs tracking-wider text-muted uppercase lg:inline">
              DailyDesk
            </span>
          </button>

          {/* Center: Desktop 4-Pillar Primary Navigation */}
          <nav
            aria-label="主栏目"
            className="hidden h-full items-center gap-7 md:flex lg:gap-10"
          >
            {primaryTabs.map((tab) => {
              const active =
                activeTab === tab.id ||
                (tab.id === "lab" &&
                  (activeTab === "earnings" || activeTab === "technical"));
              return (
                <button
                  key={tab.id}
                  onClick={() => navigateTo(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-full items-center gap-1.5 px-1 text-[15px] font-medium transition ${
                    active ? "text-brand" : "text-muted hover:text-ink"
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.badge === "number" && (
                    <span
                      className={`font-numeric rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                        active
                          ? "bg-brand-wash text-brand"
                          : "bg-inset text-muted"
                      }`}
                    >
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-brand" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Desktop Light Utility Controls + Drawer */}
          <div className="hidden items-center gap-1 md:flex">
            <button
              onClick={() => navigateTo("inbox")}
              aria-label="通知收件箱"
              aria-current={activeTab === "inbox" ? "page" : undefined}
              className={`relative inline-flex h-11 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium transition ${
                activeTab === "inbox"
                  ? "bg-brand-wash text-brand"
                  : "text-muted hover:bg-inset hover:text-ink"
              }`}
            >
              <Inbox className="h-4 w-4" />
              <span className="hidden lg:inline">收件箱</span>
              {unreadInboxCount > 0 && (
                <span className="font-numeric ml-0.5 rounded-full bg-brand px-1.5 py-0.5 text-[11px] leading-none font-medium text-on-brand">
                  {unreadInboxCount > 99 ? "99+" : unreadInboxCount}
                </span>
              )}
            </button>

            {/* Light Utility Drawer Trigger */}
            <div className="relative" ref={utilityDrawerRef}>
              <button
                type="button"
                onClick={() => setUtilityDrawerOpen((v) => !v)}
                aria-label="展开工具抽屉"
                aria-expanded={utilityDrawerOpen}
                className={`inline-flex h-11 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium transition ${
                  utilityDrawerOpen || isUtilityTab
                    ? "bg-brand-wash text-brand"
                    : "text-muted hover:bg-inset hover:text-ink"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden lg:inline">工具</span>
              </button>

              {utilityDrawerOpen && (
                <div
                  role="menu"
                  className="absolute top-[calc(100%+8px)] right-0 z-50 w-64 rounded-[10px] border border-rule bg-surface p-2 shadow-xl"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-muted uppercase">
                    轻工具与资料库
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo("news")}
                      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] transition ${
                        activeTab === "news"
                          ? "bg-brand-wash font-medium text-brand"
                          : "text-ink hover:bg-inset"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Newspaper className="h-4 w-4 text-muted" />
                        财经新闻证据池
                      </span>
                      {newsInitialized && (
                        <span className="font-numeric text-[12px] text-muted">
                          {news.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo("tools")}
                      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] transition ${
                        activeTab === "tools"
                          ? "bg-brand-wash font-medium text-brand"
                          : "text-ink hover:bg-inset"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <SlidersHorizontal className="h-4 w-4 text-muted" />
                        复盘笔记与清单
                      </span>
                      <span className="font-numeric text-[12px] text-muted">
                        {todos.filter((t) => t.done).length}/{todos.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => navigateTo("settings")}
                      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] transition ${
                        activeTab === "settings"
                          ? "bg-brand-wash font-medium text-brand"
                          : "text-ink hover:bg-inset"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Settings className="h-4 w-4 text-muted" />
                        设置与数据备份
                      </span>
                    </button>
                  </div>

                  <div className="my-2 border-t border-rule" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDarkMode((d) => !d);
                      setUtilityDrawerOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-left text-[13px] text-muted transition hover:bg-inset hover:text-ink"
                  >
                    <span>
                      {darkMode ? "切换暖纸浅色模式" : "切换墨灰深色模式"}
                    </span>
                    {darkMode ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => setDarkMode((d) => !d)}
              aria-label={
                darkMode ? "切换为暖纸浅色模式" : "切换为墨灰深色模式"
              }
              title={darkMode ? "切换为暖纸浅色模式" : "切换为墨灰深色模式"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-muted transition hover:bg-inset hover:text-ink"
            >
              {darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              onClick={() =>
                navigateTo(activeTab === "primer" ? "briefing" : "primer")
              }
              className="inline-flex h-11 items-center rounded-[6px] px-2.5 text-[14px] font-medium text-brand"
            >
              {activeTab === "primer" ? "今日" : "体系课"}
            </button>
            <button
              onClick={() =>
                navigateTo(activeTab === "lab" ? "track-record" : "lab")
              }
              className="inline-flex h-11 items-center rounded-[6px] px-2.5 text-[14px] font-medium text-muted"
            >
              {activeTab === "lab" ? "回访" : "实验室"}
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="展开更多菜单"
              aria-expanded={mobileMenuOpen}
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-ink hover:bg-inset"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
              {!mobileMenuOpen && unreadInboxCount > 0 && (
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-brand" />
              )}
            </button>
          </div>
        </div>

        {/* Reading Progress Hairline */}
        {(activeTab === "briefing" ||
          activeTab === "primer" ||
          activeTab === "track-record") && (
          <div className="h-[2px] w-full bg-transparent">
            <div
              className="h-full bg-brand transition-[width] duration-150 ease-out"
              style={{ width: `${scrollProgress}%` }}
            />
          </div>
        )}

        {/* Mobile Popover Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-rule bg-surface px-5 py-3 shadow-lg md:hidden">
            <div className="flex flex-col divide-y divide-rule">
              {(
                [
                  ["briefing", "今日（宏观晨报 + 世界经济脉搏）"],
                  ["primer", "体系课（常设经济学课程树 + 前导章）"],
                  ["lab", "实验室（财报估值 / 盘面订单流 / 家庭配置）"],
                  [
                    "track-record",
                    pendingWatchCount > 0
                      ? `回访（观点核验与错题账本 · ${pendingWatchCount} 待验）`
                      : "回访（观点核验与错题账本）",
                  ],
                  ["news", "财经新闻证据池"],
                  ["tools", "复盘笔记与清单"],
                  [
                    "inbox",
                    unreadInboxCount > 0
                      ? `通知收件箱 (${unreadInboxCount})`
                      : "通知收件箱",
                  ],
                  ["settings", "设置与数据备份"],
                ] as Array<[NavTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => navigateTo(id)}
                  className={`flex min-h-[44px] items-center justify-between text-left text-[15px] font-medium ${
                    activeTab === id ? "text-brand" : "text-ink"
                  }`}
                >
                  <span>{label}</span>
                  {activeTab === id && (
                    <span className="text-xs text-brand">当前</span>
                  )}
                </button>
              ))}
              <button
                onClick={() => {
                  setDarkMode((d) => !d);
                  setMobileMenuOpen(false);
                }}
                className="flex min-h-[44px] items-center justify-between text-left text-[15px] text-muted"
              >
                <span>
                  {darkMode ? "切换为暖纸浅色模式" : "切换为墨灰深色模式"}
                </span>
                {darkMode ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Editorial Content Shell */}
      <main className="mx-auto w-full max-w-[1280px] px-5 pt-7 pb-24 sm:px-8 lg:pt-12">
        {/* Pillar 1: Today (Macro Pulse Strip + Quick Desk Ribbon + Full Dual-AI Briefing) */}
        {activeTab === "briefing" && (
          <div className="space-y-8">
            <MacroPulseStrip
              onOpenWorldLedger={() => openLab("allocation", "world_ledger")}
            />

            {/* Compact Editorial Desk Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3 text-[13px]">
              <span className="font-medium text-muted">今日工作台直达</span>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <button
                  type="button"
                  onClick={() => openLab("earnings")}
                  className="inline-flex items-center gap-1.5 text-ink transition hover:text-brand"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-brand" />
                  <span>18:30 财报与反向估值</span>
                  <ArrowRight className="h-3 w-3 text-muted" />
                </button>
                <button
                  type="button"
                  onClick={() => openLab("technical")}
                  className="inline-flex items-center gap-1.5 text-ink transition hover:text-brand"
                >
                  <TrendingUp className="h-3.5 w-3.5 text-brand" />
                  <span>盘面盲测与订单流</span>
                  <ArrowRight className="h-3 w-3 text-muted" />
                </button>
                <button
                  type="button"
                  onClick={() => openLab("allocation", "household")}
                  className="inline-flex items-center gap-1.5 text-ink transition hover:text-brand"
                >
                  <Scale className="h-3.5 w-3.5 text-brand" />
                  <span>家庭配置沙盘</span>
                  <ArrowRight className="h-3 w-3 text-muted" />
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo("track-record")}
                  className="inline-flex items-center gap-1.5 text-ink transition hover:text-brand"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 text-brand" />
                  <span>
                    观点回访账本
                    {pendingWatchCount > 0 ? `（${pendingWatchCount} 待验）` : ""}
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted" />
                </button>
              </div>
            </div>

            <BriefingSection
              briefings={briefings}
              selectedBriefingId={selectedBriefingId}
              onSelectBriefingId={handleSelectBriefing}
              highlightAnchorId={highlightAnchorId}
              loading={briefingsLoading}
              error={briefingsError}
              attempts={attempts}
              onSaveAttempt={handleSaveAttempt}
              onRefresh={() => void fetchBriefings(false)}
              onJumpToTarget={handleJumpToTarget}
            />
          </div>
        )}

        {/* Pillar 2: Standalone Economics Curriculum Spine + Companion Primer */}
        {activeTab === "primer" && (
          <CurriculumSection
            briefings={briefings}
            selectedBriefingId={selectedBriefingId}
            onSelectBriefingId={handleSelectBriefing}
            highlightAnchorId={highlightAnchorId || pendingAnchorId}
            masteredLessonIds={masteredLessonIds}
            onToggleMastered={handleToggleMastered}
            onJumpToTarget={handleJumpToTarget}
          />
        )}

        {/* Pillar 3: Unified Practical Lab (Earnings+Valuation / Technical+Orderflow / Household Allocation+World Ledger) */}
        {(activeTab === "lab" ||
          activeTab === "earnings" ||
          activeTab === "technical") && (
          <div className="space-y-8">
            <div className="border-b border-rule pb-5">
              <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
                实操实验室 · Practical Lab
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {labSubTabs.map((sub) => {
                  const active = labSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() =>
                        openLab(
                          sub.id,
                          sub.id === "allocation" ? allocationSubView : undefined
                        )
                      }
                      className={`rounded-[8px] border px-4 py-3 text-left transition ${
                        active
                          ? "border-brand bg-brand-wash/70"
                          : "border-rule bg-surface hover:bg-inset"
                      }`}
                    >
                      <div
                        className={`text-[15px] font-semibold ${
                          active ? "text-brand" : "text-ink"
                        }`}
                      >
                        {sub.label}
                      </div>
                      <div className="mt-0.5 text-[12px] text-muted">
                        {sub.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {labSubTab === "earnings" && (
              <div className="mx-auto max-w-[1120px]">
                <EarningsSection
                  reports={earningsReports}
                  loading={earningsLoading}
                  onRefresh={() => void fetchEarnings(false)}
                />
              </div>
            )}

            {labSubTab === "technical" && (
              <div className="mx-auto max-w-[1160px]">
                <TechnicalSection
                  briefing={activeBriefingForTech}
                  mtfStudies={mtfStudies}
                  mtfFetchedAt={mtfFetchedAt}
                  loading={mtfLoading}
                  onRefreshMtf={() => void fetchMtfStudies(false)}
                />
              </div>
            )}

            {labSubTab === "allocation" && (
              <div className="mx-auto max-w-[1140px]">
                <AllocationLabPanel defaultSubView={allocationSubView} />
              </div>
            )}
          </div>
        )}

        {/* Pillar 4: Automated Track Record & Mistake Ledger */}
        {activeTab === "track-record" && (
          <div className="mx-auto max-w-[1080px]">
            <TrackRecordSection
              briefings={briefings}
              onJumpToTarget={handleJumpToTarget}
              onNotify={notify}
            />
          </div>
        )}

        {/* Utility Views (Opened via Top-Right Inbox & Light Drawer) */}
        {activeTab === "news" && (
          <div className="mx-auto max-w-[832px] space-y-5">
            <button
              type="button"
              onClick={() => navigateTo("briefing")}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回今日
            </button>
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
          </div>
        )}

        {activeTab === "inbox" && (
          <div className="mx-auto max-w-[832px] space-y-5">
            <button
              type="button"
              onClick={() => navigateTo("briefing")}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回今日
            </button>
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
          </div>
        )}

        {activeTab === "tools" && (
          <div className="mx-auto max-w-[832px] space-y-5">
            <button
              type="button"
              onClick={() => navigateTo("briefing")}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回今日
            </button>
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
          </div>
        )}

        {activeTab === "settings" && (
          <div className="mx-auto max-w-[832px] space-y-5">
            <button
              type="button"
              onClick={() => navigateTo("briefing")}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回今日
            </button>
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
          </div>
        )}
      </main>

      {/* Editorial Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-6 z-50 rounded-[10px] border border-rule bg-surface px-4 py-3 text-[13px] font-medium text-ink shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
