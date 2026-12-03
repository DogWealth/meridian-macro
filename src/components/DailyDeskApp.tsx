"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  Cloud,
  FileSpreadsheet,
  Inbox,
  LayoutGrid,
  Lock,
  Menu,
  Moon,
  Newspaper,
  Scale,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  Unlock,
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
import {
  acknowledgePersonalStorageChanges,
  pendingPersonalStorageChanges,
  restorePersonalStorage,
  subscribePersonalStorage,
  type SpacedReviewRecord,
} from "@/lib/personal-learning-sync";
import type {
  CrossNavigationTarget,
  DailyBriefing,
  DailyEarningsReport,
  DrillUserAttempt,
  EarningsViewMode,
  InboxMessage,
  IndustryId,
  MessagePriority,
  MultiTimeframeMarketStudy,
  NavTab,
  NavigationReturnContext,
  NewsItem,
  NewsSource,
  QuickLink,
  QuickNote,
  SourceFetchStatus,
  StorageMode,
  TodoItem,
} from "@/lib/types";
import type { PersonalLearningState } from "@/lib/personal-state-store";
import type { TrackRecordNavigationTarget } from "./TrackRecordSection";
import { BriefingSection } from "./BriefingSection";
import { usePersonalStorage } from "./usePersonalStorage";
import { useTermMastery } from "./TermPopover";

const MacroPulseStrip = dynamic(
  () => import("./MacroPulseStrip").then((m) => m.MacroPulseStrip),
  { ssr: false }
);
const IndustryAtlasSection = dynamic(
  () => import("./IndustryAtlasSection").then((m) => m.IndustryAtlasSection),
  { ssr: false, loading: () => <SectionLoadingCard label="行业画布与深度长文" /> }
);

function SectionLoadingCard({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-[960px] rounded-[10px] border border-rule bg-surface px-6 py-12 text-center">
      <div className="text-[14px] font-medium text-ink">正在打开{label}…</div>
      <div className="mt-1.5 text-[12px] text-muted">
        请稍候，内容即将呈现
      </div>
    </div>
  );
}

const CurriculumSection = dynamic(
  () => import("./CurriculumSection").then((m) => m.CurriculumSection),
  { ssr: false, loading: () => <SectionLoadingCard label="经济学体系课" /> }
);
const TrackRecordSection = dynamic(
  () => import("./TrackRecordSection").then((m) => m.TrackRecordSection),
  { ssr: false, loading: () => <SectionLoadingCard label="预测与答案册" /> }
);
const EarningsSection = dynamic(
  () => import("./EarningsSection").then((m) => m.EarningsSection),
  { ssr: false, loading: () => <SectionLoadingCard label="财报与反向估值实验室" /> }
);
const TechnicalSection = dynamic(
  () => import("./TechnicalSection").then((m) => m.TechnicalSection),
  { ssr: false, loading: () => <SectionLoadingCard label="盘面与订单流实验室" /> }
);
const AllocationLabPanel = dynamic(
  () => import("./AllocationLabPanel").then((m) => m.AllocationLabPanel),
  { ssr: false, loading: () => <SectionLoadingCard label="家庭配置与世界账本" /> }
);
const NewsSection = dynamic(
  () => import("./NewsSection").then((m) => m.NewsSection),
  { ssr: false, loading: () => <SectionLoadingCard label="财经新闻资料库" /> }
);
const InboxSection = dynamic(
  () => import("./InboxSection").then((m) => m.InboxSection),
  { ssr: false, loading: () => <SectionLoadingCard label="收件箱" /> }
);
const ToolsSection = dynamic(
  () => import("./ToolsSection").then((m) => m.ToolsSection),
  { ssr: false, loading: () => <SectionLoadingCard label="复盘笔记与清单" /> }
);
const SettingsSection = dynamic(
  () => import("./SettingsSection").then((m) => m.SettingsSection),
  { ssr: false, loading: () => <SectionLoadingCard label="设置与备份" /> }
);

type LabSubTab = "earnings" | "technical" | "allocation";
type IndustriesSubTab = "atlas" | "company";
type AllocationSubView = "household" | "world_ledger";
const EARNINGS_REPORT_ANCHOR = "earnings-report:";

interface BriefingSummaryRow {
  schemaVersion?: number;
  id: string;
  editionDate: string;
  timeZone?: string;
  cutoffAt?: string;
  revision?: number;
  status: DailyBriefing["status"];
  headline: string;
  subtitle: string;
  topic: DailyBriefing["topic"];
  regions?: DailyBriefing["regions"];
  assets?: string[];
  readingMinutes?: number;
  editorialOpenQuestion?: string;
  primerChapterKey?: string;
  primerChapterTitle?: string;
  evidence?: DailyBriefing["evidence"];
  verifiedFacts?: DailyBriefing["verifiedFacts"];
  publishedAt: string;
}

const EMPTY_SPACED_REVIEWS: Record<string, SpacedReviewRecord> = {};

function summaryRowToStub(row: BriefingSummaryRow): DailyBriefing {
  return {
    schemaVersion: 1,
    id: row.id,
    editionDate: row.editionDate,
    timeZone: row.timeZone ?? "Asia/Shanghai",
    cutoffAt: row.cutoffAt ?? row.publishedAt,
    revision: row.revision ?? 1,
    status: row.status,
    headline: row.headline,
    subtitle: row.subtitle,
    topic: row.topic,
    regions: row.regions ?? ["US", "CN"],
    assets: row.assets ?? [],
    readingMinutes: row.readingMinutes ?? 6,
    editorialOpenQuestion: row.editorialOpenQuestion,
    evidence: row.evidence ?? [],
    verifiedFacts: row.verifiedFacts ?? [],
    transmissionChain: [],
    views: [],
    consensus: [],
    divergences: [],
    flashes: [],
    drill: {
      question: "",
      hint: "",
      referenceAnswer: "",
      keyTakeaway: "",
    },
    watchList: [],
    publishedAt: row.publishedAt,
  };
}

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
  const [industriesSubTab, setIndustriesSubTab] =
    useState<IndustriesSubTab>("atlas");
  const [selectedIndustryId, setSelectedIndustryId] = useState<IndustryId | null>(
    null
  );
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [returnBreadcrumb, setReturnBreadcrumb] =
    useState<NavigationReturnContext | null>(null);
  const [labSubTab, setLabSubTab] = useState<LabSubTab>("technical");
  const [earningsViewMode, setEarningsViewMode] = useState<
    EarningsViewMode | undefined
  >(undefined);
  const [earningsSourceAnchor, setEarningsSourceAnchor] = useState("");
  const [allocationSubView, setAllocationSubView] =
    useState<AllocationSubView>("household");
  const { termMastery, toggleTermMastery } = useTermMastery();
  const [utilityDrawerOpen, setUtilityDrawerOpen] = useState(false);
  const utilityDrawerRef = useRef<HTMLDivElement | null>(null);
  const [selectedBriefingId, setSelectedBriefingId] = useState<string | null>(
    null
  );
  const loadedFullBriefingsRef = useRef<Map<string, DailyBriefing>>(new Map());
  const [trackRecordPending, setTrackRecordPending] = useState<number | null>(
    null
  );
  const [dueRecord, setDueRecord] = useState<{ id: string; title: string } | null>(null);
  const previousTrackFetchTab = useRef<NavTab | null>(null);
  const [latestChapter, setLatestChapter] = useState<{ key: string; title?: string } | null>(null);
  const [spacedReviews] = usePersonalStorage("spacedReviews", EMPTY_SPACED_REVIEWS);

  // Personal Passcode Lock & Cross-Device Cloud Sync State
  const [authRequired, setAuthRequired] = useState(false);
  const [authUnlocked, setAuthUnlocked] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [cloudSyncAt, setCloudSyncAt] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [storageChangeKey, setStorageChangeKey] = useState("");
  const lastSyncedLegacyRef = useRef("");
  const cloudWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const cloudSession = useRef(0);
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

    // Sync initial tab / industry / ticker / lab sub-tab / edition / anchor from URL (backward-compatible)
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get("tab") as NavTab | null;
    const urlSub = params.get("sub");
    const urlIndustry = params.get("industry") as IndustryId | null;
    const urlArticle = params.get("article");
    const urlTicker = params.get("ticker");
    const validTabs: NavTab[] = [
      "briefing",
      "industries",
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
    if (urlIndustry) setSelectedIndustryId(urlIndustry);
    if (urlArticle) setSelectedArticleId(urlArticle);
    if (urlTicker) setSelectedTicker(urlTicker.toUpperCase());

    if (urlTab && validTabs.includes(urlTab)) {
      if (urlTab === "earnings") {
        setActiveTab("industries");
        setIndustriesSubTab("company");
        setEarningsViewMode(
          urlSub === "earnings_daily"
            ? "daily_lesson"
            : urlSub === "valuation"
              ? "valuation"
              : undefined
        );
      } else if (urlTab === "industries") {
        setActiveTab("industries");
        if (urlSub === "company" || urlTicker) {
          setIndustriesSubTab("company");
          setEarningsViewMode(
            urlSub === "earnings_daily"
              ? "daily_lesson"
              : urlSub === "valuation"
                ? "valuation"
                : undefined
          );
        } else {
          setIndustriesSubTab("atlas");
        }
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
            setActiveTab("industries");
            setIndustriesSubTab("company");
            setEarningsViewMode(
              urlSub === "earnings_daily" ? "daily_lesson" : undefined
            );
          }
        }
      }
    }
    const urlEdition = params.get("edition");
    if (urlEdition) {
      setSelectedBriefingId(urlEdition);
    }
    const urlHash = window.location.hash.replace(/^#/, "");
    if (urlHash.startsWith(EARNINGS_REPORT_ANCHOR)) setEarningsSourceAnchor(urlHash);
    if (urlHash) {
      setPendingAnchorId(urlHash);
    }
    setHydrated(true);
  }, []);

  // Support browser Back/Forward across 4 pillars, deep-links & return routes
  useEffect(() => {
    const validTabs: NavTab[] = [
      "briefing",
      "industries",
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
      const urlIndustry = params.get("industry") as IndustryId | null;
      const urlArticle = params.get("article");
      const urlTicker = params.get("ticker");
      setSelectedIndustryId(urlIndustry || null);
      setSelectedArticleId(urlArticle || null);
      setSelectedTicker(urlTicker ? urlTicker.toUpperCase() : null);

      if (urlTab && validTabs.includes(urlTab)) {
        if (urlTab === "earnings") {
          setActiveTab("industries");
          setIndustriesSubTab("company");
          setEarningsViewMode(
            urlSub === "earnings_daily"
              ? "daily_lesson"
              : urlSub === "valuation"
                ? "valuation"
                : undefined
          );
        } else if (urlTab === "industries") {
          setActiveTab("industries");
          if (urlSub === "company" || urlTicker) {
            setIndustriesSubTab("company");
          } else {
            setIndustriesSubTab("atlas");
          }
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
              setActiveTab("industries");
              setIndustriesSubTab("company");
              setEarningsViewMode(
                urlSub === "earnings_daily" ? "daily_lesson" : undefined
              );
            }
          }
        }
      } else {
        setActiveTab("briefing");
      }
      const urlEdition = params.get("edition");
      setSelectedBriefingId(urlEdition || null);
      const urlHash = window.location.hash.replace(/^#/, "");
      setEarningsSourceAnchor(urlHash.startsWith(EARNINGS_REPORT_ANCHOR) ? urlHash : "");
      if (urlHash) {
        setPendingAnchorId(urlHash);
      } else {
        setPendingAnchorId(null);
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
    const observer = new MutationObserver(scrollToTarget);
    const timeout = window.setTimeout(() => setPendingAnchorId(null), 10_000);
    function scrollToTarget() {
      const el = document.getElementById(targetId);
      if (!el) return;
      observer.disconnect();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setHighlightAnchorId(targetId);
      setPendingAnchorId(null);
    }
    observer.observe(document.body, { childList: true, subtree: true });
    scrollToTarget();
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [pendingAnchorId, activeTab, selectedBriefingId, briefingsLoading]);

  useEffect(() => {
    if (!highlightAnchorId) return;
    const timer = window.setTimeout(() => setHighlightAnchorId(null), 2400);
    return () => window.clearTimeout(timer);
  }, [highlightAnchorId]);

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

  const loadFullBriefing = useCallback(
    async (id: string, force = false): Promise<DailyBriefing | null> => {
      if (!force && loadedFullBriefingsRef.current.has(id)) {
        return loadedFullBriefingsRef.current.get(id) ?? null;
      }
      try {
        const res = await fetch(
          `/api/briefings/${encodeURIComponent(id)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as { briefing?: DailyBriefing };
        if (!data.briefing) return null;
        loadedFullBriefingsRef.current.set(data.briefing.id, data.briefing);
        setBriefings((prev) => {
          const exists = prev.some((b) => b.id === data.briefing!.id);
          if (!exists) return [data.briefing!, ...prev];
          return prev.map((b) =>
            b.id === data.briefing!.id ? data.briefing! : b
          );
        });
        return data.briefing;
      } catch {
        return null;
      }
    },
    []
  );

  const fetchBriefings = useCallback(
    async (silent = false, targetId?: string | null) => {
      setBriefingsLoading(true);
      setBriefingsError(null);
      try {
        const res = await fetch("/api/briefings?mode=summary", {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          briefings: BriefingSummaryRow[];
          latestId?: string | null;
          storageMode: StorageMode;
        };
        const rows = data.briefings ?? [];
        const latest = rows[0];
        setLatestChapter(latest?.primerChapterKey
          ? { key: latest.primerChapterKey, title: latest.primerChapterTitle }
          : null);
        if (data.storageMode) setStorageMode(data.storageMode);

        // Fetch full payload only for the active edition (or latest)
        const activeId =
          targetId && rows.some((r) => r.id === targetId)
            ? targetId
            : data.latestId ?? rows[0]?.id ?? null;

        let activeFull: DailyBriefing | null = null;
        if (activeId) {
          const fullRes = await fetch(
            `/api/briefings/${encodeURIComponent(activeId)}`,
            { cache: "no-store" }
          );
          if (fullRes.ok) {
            const fullData = (await fullRes.json()) as {
              briefing?: DailyBriefing;
            };
            if (fullData.briefing) {
              activeFull = fullData.briefing;
              loadedFullBriefingsRef.current.set(
                fullData.briefing.id,
                fullData.briefing
              );
            }
          }
        }

        const mergedList = rows.map((row) => {
          if (activeFull && row.id === activeFull.id) return activeFull;
          return loadedFullBriefingsRef.current.get(row.id) ?? summaryRowToStub(row);
        });

        setBriefings(mergedList);
        if (!silent) notify(`已更新，共 ${rows.length} 期研报`);
      } catch {
        setBriefingsError("暂未连上研报服务，请稍后重试。");
        if (!silent) notify("刷新研报失败，请稍后重试");
      } finally {
        setBriefingsLoading(false);
      }
    },
    [notify]
  );

  const fetchTrackRecordPending = useCallback(async () => {
    try {
      const res = await fetch("/api/track-record?mode=summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        stats?: { pending?: number };
        dueRecord?: { id: string; title: string } | null;
      };
      if (typeof data.stats?.pending === "number") {
        setTrackRecordPending(data.stats.pending);
      }
      setDueRecord(data.dueRecord ?? null);
    } catch {
      // Non-fatal: badge falls back gracefully
    }
  }, []);

  const updateTrackRecordStats = useCallback((stats: { pending: number }) => {
    setTrackRecordPending(stats.pending);
  }, []);

  const hydrateCloudState = useCallback(async () => {
    const session = cloudSession.current;
    try {
      const res = await fetch("/api/personal-state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        state: PersonalLearningState | null;
        unlocked: boolean;
      };
      if (!data.unlocked || session !== cloudSession.current) return;
      restorePersonalStorage(data.state);
      if (data.state) {
        const s = data.state;
        if (s.attempts && Object.keys(s.attempts).length > 0) {
          setAttempts((prev) => {
            const merged = { ...prev, ...s.attempts };
            for (const [id, local] of Object.entries(prev)) {
              if (local.submittedAnswer !== undefined && s.attempts[id]?.submittedAnswer === undefined) {
                merged[id] = { ...s.attempts[id], ...local };
              }
            }
            return merged;
          });
        }
        if (Array.isArray(s.masteredLessonIds) && s.masteredLessonIds.length > 0) {
          setMasteredLessonIds((prev) =>
            Array.from(new Set([...prev, ...s.masteredLessonIds]))
          );
        }
        if (Array.isArray(s.notes)) {
          setNotes(s.notes);
        }
        if (Array.isArray(s.todos)) {
          setTodos(s.todos);
        }
        if (Array.isArray(s.links)) {
          setLinks(s.links);
        }
        setCloudSyncAt(s.updatedAt);
      }
      setCloudReady(true);
    } catch {
      // A later manual sync or reconnection retries hydration.
    }
  }, []);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/unlock", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authRequired: boolean;
        unlocked: boolean;
      };
      setAuthRequired(Boolean(data.authRequired));
      setAuthUnlocked(Boolean(data.unlocked));
      setAuthChecked(true);
      if (data.unlocked) {
        await hydrateCloudState();
      }
    } catch {
      setAuthChecked(true);
    }
  }, [hydrateCloudState]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    setUnlocking(true);
    setPasscodeError(null);
    try {
      const res = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPasscodeError(data.error || "口令有误，请重新输入。");
        return;
      }
      setAuthUnlocked(true);
      setPasscodeInput("");
      setLockModalOpen(false);
      await hydrateCloudState();
      notify("已解锁个人模式，30 天内无需重复输入");
    } catch {
      setPasscodeError("网络异常，暂时无法验证口令。");
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockDevice = async () => {
    try {
      await fetch("/api/auth/unlock", { method: "DELETE" });
      cloudSession.current++;
      setAuthUnlocked(false);
      setCloudReady(false);
      setLockModalOpen(false);
      notify("已切换回只读模式");
    } catch {
      notify("锁定失败，请重试");
    }
  };

  const pushPersonalStateNow = useCallback(
    async (silent = true) => {
      if (!authUnlocked) return;
      if (!cloudReady) {
        if (!silent) await hydrateCloudState();
        return;
      }
      const session = cloudSession.current;
      const localProgress = { attempts, masteredLessonIds, notes, todos, links };
      const progressKey = JSON.stringify(localProgress);
      const send = async () => {
        if (session !== cloudSession.current) return;
        const storageChanges = pendingPersonalStorageChanges();
        const sendProgress = progressKey !== lastSyncedLegacyRef.current;
        if (!sendProgress && !Object.keys(storageChanges).length && silent) return;
        try {
          const res = await fetch("/api/personal-state", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(sendProgress ? localProgress : {}),
              storageChanges,
            }),
          });
          if (!res.ok) throw new Error(`Sync failed (${res.status})`);
          const data = (await res.json()) as { state?: PersonalLearningState };
          if (!data.state || session !== cloudSession.current) return;
          lastSyncedLegacyRef.current = progressKey;
          acknowledgePersonalStorageChanges(storageChanges);
          restorePersonalStorage(data.state);
          setCloudSyncAt(data.state.updatedAt);
          if (!silent) notify("学习进度与笔记已同步");
        } catch {
          if (!silent) notify("同步未完成，记录已暂存在本机");
        }
      };
      const job = cloudWriteQueue.current.then(send);
      cloudWriteQueue.current = job.catch(() => {});
      await job;
    },
    [authUnlocked, cloudReady, hydrateCloudState, attempts, masteredLessonIds, notes, todos, links, notify]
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
        if (!silent)
          notify(`已更新 ${data.reports?.length ?? 0} 期财报课`);
      } catch {
        if (!silent) notify("刷新财报课失败，请稍后重试");
      } finally {
        setEarningsLoading(false);
        setEarningsInitialized(true);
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
          notify(`已更新 ${data.studies?.length ?? 0} 个标的的多周期行情`);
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
    void fetchBriefings(true, selectedBriefingId);
    void fetchInbox();
    void checkAuthStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (previousTrackFetchTab.current === null ||
        (activeTab === "briefing" && previousTrackFetchTab.current !== activeTab)) {
      void fetchTrackRecordPending();
    }
    previousTrackFetchTab.current = activeTab;
  }, [activeTab, fetchTrackRecordPending, hydrated]);

  useEffect(() => {
    return subscribePersonalStorage(() =>
      setStorageChangeKey(JSON.stringify(pendingPersonalStorageChanges()))
    );
  }, []);

  useEffect(() => {
    if (!authUnlocked) return;
    const onOnline = () => {
      if (cloudReady) void pushPersonalStateNow();
      else void hydrateCloudState();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [authUnlocked, cloudReady, hydrateCloudState, pushPersonalStateNow]);

  useEffect(() => {
    if (!hydrated || !authUnlocked || !cloudReady) return;
    const timer = window.setTimeout(() => {
      void pushPersonalStateNow(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [hydrated, authUnlocked, cloudReady, storageChangeKey, pushPersonalStateNow]);

  // Lazy load RSS news on first visit to News tab
  useEffect(() => {
    if (!hydrated || activeTab !== "news" || newsInitialized || newsLoading) {
      return;
    }
    void fetchNews(sources, true);
  }, [hydrated, activeTab, newsInitialized, newsLoading, fetchNews, sources]);

  // Lazy load Earnings lessons on first visit to Company Earnings
  useEffect(() => {
    const onEarningsView =
      activeTab === "earnings" ||
      (activeTab === "industries" && industriesSubTab === "company") ||
      (activeTab === "lab" && labSubTab === "earnings");
    if (!hydrated || !onEarningsView || earningsInitialized || earningsLoading) {
      return;
    }
    void fetchEarnings(true);
  }, [
    hydrated,
    activeTab,
    industriesSubTab,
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
      sub?: string,
      extra?: { industry?: string | null; article?: string | null; ticker?: string | null }
    ) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams();
      if (tab !== "briefing") params.set("tab", tab);
      if ((tab === "lab" || tab === "industries") && sub) params.set("sub", sub);
      if (extra?.industry) params.set("industry", extra.industry);
      if (extra?.article) params.set("article", extra.article);
      if (extra?.ticker) params.set("ticker", extra.ticker);
      if (briefingId) params.set("edition", briefingId);
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${anchorId ? `#${anchorId}` : ""}`;
      if (
        nextUrl !==
        `${window.location.pathname}${window.location.search}${window.location.hash}`
      ) {
        window.history.pushState({ tab, briefingId, anchorId, sub, extra }, "", nextUrl);
      }
    },
    []
  );

  const openIndustriesHub = (opts?: {
    sub?: IndustriesSubTab;
    industryId?: IndustryId | null;
    articleId?: string | null;
    ticker?: string | null;
    earningsView?: EarningsViewMode;
    returnTo?: NavigationReturnContext | null;
  }) => {
    const nextSub = opts?.sub ?? (opts?.ticker ? "company" : "atlas");
    setActiveTab("industries");
    setIndustriesSubTab(nextSub);
    if (opts && "industryId" in opts) setSelectedIndustryId(opts.industryId ?? null);
    if (opts && "articleId" in opts) setSelectedArticleId(opts.articleId ?? null);
    if (opts && "ticker" in opts) setSelectedTicker(opts.ticker ? opts.ticker.toUpperCase() : null);
    if (nextSub === "company") {
      setEarningsViewMode(opts?.earningsView);
      setEarningsSourceAnchor("");
    }
    if (opts && "returnTo" in opts) {
      setReturnBreadcrumb(opts.returnTo ?? null);
    } else {
      setReturnBreadcrumb(null);
    }
    setMobileMenuOpen(false);
    setUtilityDrawerOpen(false);
    setPendingAnchorId(null);
    syncUrl("industries", selectedBriefingId, undefined, nextSub === "company" ? "company" : undefined, {
      industry: opts?.industryId ?? null,
      article: opts?.articleId ?? null,
      ticker: opts?.ticker ? opts.ticker.toUpperCase() : null,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openLab = (
    sub: LabSubTab,
    allocView?: AllocationSubView,
    targetEarningsView?: EarningsViewMode
  ) => {
    if (sub === "earnings") {
      openIndustriesHub({
        sub: "company",
        earningsView: targetEarningsView,
      });
      return;
    }
    setActiveTab("lab");
    setLabSubTab(sub);
    if (allocView) setAllocationSubView(allocView);
    setReturnBreadcrumb(null);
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
    setReturnBreadcrumb(null);
    if (tab === "earnings") {
      openIndustriesHub({ sub: "company" });
      return;
    }
    if (tab === "industries") {
      setActiveTab("industries");
      syncUrl(
        "industries",
        selectedBriefingId,
        undefined,
        industriesSubTab === "company" ? "company" : undefined,
        {
          industry: selectedIndustryId,
          article: selectedArticleId,
          ticker: industriesSubTab === "company" ? selectedTicker : null,
        }
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  const handleJumpToTarget = (
    target: CrossNavigationTarget & TrackRecordNavigationTarget
  ) => {
    const nextEdition = target.briefingId ?? selectedBriefingId;
    let anchorId = target.anchorId;
    if (target.briefingId) {
      setSelectedBriefingId(target.briefingId);
      void loadFullBriefing(target.briefingId);
    }
    setReturnBreadcrumb(target.returnTo ?? null);
    setMobileMenuOpen(false);
    setUtilityDrawerOpen(false);

    if (target.tab === "industries" || target.tab === "earnings") {
      const targetSub: IndustriesSubTab =
        target.tab === "earnings" ||
        target.sub === "company" ||
        Boolean(target.ticker) ||
        Boolean(target.earningsReportId) ||
        Boolean(target.earningsView)
          ? "company"
          : "atlas";

      setActiveTab("industries");
      setIndustriesSubTab(targetSub);

      if (target.industryId) setSelectedIndustryId(target.industryId);
      setSelectedArticleId(target.articleId ?? null);

      if (targetSub === "company") {
        if (target.ticker) {
          setSelectedTicker(target.ticker.toUpperCase());
        } else if (!target.earningsReportId) {
          setSelectedTicker(null);
        }
        if (target.earningsReportId) {
          const reportAnchor = EARNINGS_REPORT_ANCHOR + target.earningsReportId;
          anchorId ??= reportAnchor;
          setEarningsSourceAnchor(reportAnchor);
          setEarningsViewMode("daily_lesson");
          syncUrl("industries", nextEdition, anchorId, "company", {
            ticker: target.ticker?.toUpperCase() ?? null,
          });
        } else {
          setEarningsSourceAnchor("");
          setEarningsViewMode(target.earningsView);
          syncUrl("industries", nextEdition, anchorId, "company", {
            industry: target.industryId ?? null,
            ticker: target.ticker?.toUpperCase() ?? null,
          });
        }
      } else {
        syncUrl("industries", nextEdition, anchorId, undefined, {
          industry: target.industryId ?? null,
          article: target.articleId ?? null,
        });
      }
    } else if (target.tab === "technical") {
      setActiveTab("lab");
      setLabSubTab("technical");
      anchorId ??= "technical-spotlight";
      syncUrl("lab", nextEdition, anchorId, "technical");
    } else if (
      target.tab === "primer" &&
      (target.anchorId?.startsWith("industry:") ||
        target.anchorId?.startsWith("industry-article:"))
    ) {
      // Legacy deep-links to industry atlas route smoothly into unified Industries hub
      const isArticle = target.anchorId.startsWith("industry-article:");
      const value = target.anchorId.slice(target.anchorId.indexOf(":") + 1).trim();
      setActiveTab("industries");
      setIndustriesSubTab("atlas");
      if (isArticle) {
        setSelectedArticleId(value);
      } else {
        setSelectedIndustryId(value as IndustryId);
        setSelectedArticleId(null);
      }
      anchorId = undefined;
      syncUrl("industries", nextEdition, undefined, undefined, {
        industry: isArticle ? null : value,
        article: isArticle ? value : null,
      });
    } else {
      setActiveTab(target.tab);
      syncUrl(
        target.tab,
        nextEdition,
        target.anchorId,
        target.tab === "lab" ? labSubTab : undefined
      );
    }

    if (anchorId) {
      setPendingAnchorId(anchorId);
    } else {
      setPendingAnchorId(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleReturnFromBreadcrumb = () => {
    if (!returnBreadcrumb) return;
    const dest = returnBreadcrumb;
    setReturnBreadcrumb(null);
    handleJumpToTarget({
      tab: dest.tab,
      briefingId: dest.briefingId,
      anchorId: dest.anchorId,
      industryId: dest.industryId,
      articleId: dest.articleId,
      ticker: dest.ticker,
      sub: dest.sub,
    });
  };

  const handleSelectBriefing = (id: string) => {
    setSelectedBriefingId(id);
    syncUrl(activeTab, id);
    void loadFullBriefing(id);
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
        title: "经纬日课测试通知",
        content:
          "接收通道已打通。每日自动出刊或盘中提醒发出后，都会直接送到这里。",
        source: "通道测试",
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
      notify("已清空未标星的已读消息");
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
    a.download = `meridian-macro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("已导出学习记录与偏好备份");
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
        notify("已从备份恢复数据");
      } catch {
        notify("导入失败：备份文件格式有误");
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
    notify("已恢复默认设置");
  };

  const unreadInboxCount = messages.filter((m) => !m.read).length;
  const fallbackBriefingPending = briefings.reduce(
    (sum, b) =>
      sum + (b.watchList?.filter((w) => w.status === "pending").length ?? 0),
    0
  );
  const pendingWatchCount =
    trackRecordPending !== null ? trackRecordPending : fallbackBriefingPending;
  const earningsSourceReport = earningsSourceAnchor
    ? earningsReports.find((report) => report.id === earningsSourceAnchor.slice(EARNINGS_REPORT_ANCHOR.length))
    : undefined;
  const activeBriefingForTech =
    (selectedBriefingId
      ? briefings.find((b) => b.id === selectedBriefingId)
      : briefings[0]) ?? null;

  const latestBriefing = briefings[0];
  const latestAttempt = latestBriefing && attempts[latestBriefing.id];
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format();
  const dueSpacedReview = Object.values(spacedReviews)
    .filter((review) => !review.delayedCompletedAt && Date.parse(review.dueAt) <= Date.now())
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
  const dueReflection = Object.values(attempts)
    .filter((attempt) => attempt.nextReviewDate && attempt.nextReviewDate <= today && briefings.some(b => b.id === attempt.briefingId))
    .sort((a, b) => (a.nextReviewDate ?? "").localeCompare(b.nextReviewDate ?? ""))[0];
  const companionKey = latestBriefing?.primerChapter?.chapterKey ?? latestChapter?.key;
  let focus: { label: string; detail: string; target: CrossNavigationTarget } | null = null;
  if (latestBriefing) {
    const briefingId = latestBriefing.id;
    if (!latestAttempt?.completedAt || !latestAttempt.userAnswer.trim()) {
      focus = {
        label: "读本期研报并作答",
        detail: latestBriefing.headline,
        target: { tab: "briefing", briefingId, anchorId: latestAttempt?.userAnswer.trim() ? "study" : "hero" },
      };
    } else if (companionKey && !masteredLessonIds.includes("chapter:" + companionKey) && !spacedReviews[companionKey]) {
      focus = {
        label: "做一道配套迁移题",
        detail: latestBriefing.primerChapter?.title ?? latestChapter?.title ?? "换一组陌生素材，检验本期研报的因果逻辑。",
        target: { tab: "primer", briefingId, anchorId: "chapter:" + companionKey },
      };
    } else if (dueSpacedReview) {
      focus = {
        label: "完成到期隔周复答",
        detail: dueSpacedReview.chapterTitle,
        target: { tab: "primer", anchorId: "review:" + dueSpacedReview.chapterKey },
      };
    } else if (dueReflection) {
      focus = {
        label: "复查往期判断",
        detail: attempts[dueReflection.briefingId].watchNote || "对照最新证据，更新下一次复查日期。",
        target: { tab: "briefing", briefingId: dueReflection.briefingId, anchorId: "daily-reflection" },
      };
    } else if (dueRecord) {
      focus = {
        label: "核对到期预测",
        detail: dueRecord.title,
        target: { tab: "track-record", anchorId: "track-record:" + dueRecord.id },
      };
    } else if (!latestAttempt.watchNote.trim() || !latestAttempt.nextReviewDate) {
      focus = {
        label: "记下本期判断与复查日",
        detail: "写清哪条证据出现后，你会推翻现在的判断。",
        target: { tab: "briefing", briefingId, anchorId: "daily-reflection" },
      };
    }
  }

  const isUtilityTab =
    activeTab === "lab" ||
    activeTab === "technical" ||
    activeTab === "news" ||
    activeTab === "tools" ||
    activeTab === "settings";

  const primaryTabs: Array<{ id: NavTab; label: string; badge?: number }> = [
    { id: "briefing", label: "今日推演" },
    { id: "industries", label: "行业与公司" },
    { id: "primer", label: "世界规律" },
    {
      id: "track-record",
      label: "回访验证",
      badge: pendingWatchCount > 0 ? pendingWatchCount : undefined,
    },
  ];

  const labSubTabs: Array<{
    id: Exclude<LabSubTab, "earnings">;
    label: string;
    desc: string;
  }> = [
    {
      id: "technical",
      label: "盘面与订单流",
      desc: "四周期结构读图、逐根盲测演练与实时盘口观察",
    },
    {
      id: "allocation",
      label: "家庭配置与世界账本",
      desc: "测算家庭组合的危机耐受度，追踪中美部门资金流向",
    },
  ];

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Editorial Top Masthead (4 Cognitive Pillars + Top-Right Advanced Tools Drawer) */}
      <header className="sticky top-0 z-40 border-b border-rule bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-5 sm:px-8 md:h-16">
          {/* Left: Publication Title */}
          <button
            onClick={() => navigateTo("briefing")}
            className="flex items-baseline gap-2.5 text-left transition hover:opacity-80"
          >
            <span className="font-editorial text-lg font-bold tracking-tight text-ink sm:text-xl">
              经纬日课
            </span>
            <span className="hidden font-numeric text-xs tracking-[0.16em] text-muted uppercase lg:inline">
              Meridian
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
                (tab.id === "industries" && activeTab === "earnings");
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

          {/* Right: Desktop Light Utility Controls + Passcode Lock + Advanced Tools Drawer */}
          <div className="hidden items-center gap-1 md:flex">
            {authChecked && (
              <button
                type="button"
                onClick={() => {
                  setPasscodeError(null);
                  setLockModalOpen(true);
                }}
                aria-label={
                  authUnlocked ? "已解锁个人模式并开启同步" : "输入口令解锁保存"
                }
                title={
                  authUnlocked
                    ? "已解锁，进度与笔记将自动跨设备同步"
                    : "当前为只读浏览，输入口令后可保存记录"
                }
                className={`inline-flex h-11 items-center gap-1.5 rounded-[6px] px-2.5 text-[13px] font-medium transition ${
                  authUnlocked
                    ? "text-brand hover:bg-brand-wash/70"
                    : "bg-caution-wash/70 text-caution hover:bg-caution-wash"
                }`}
              >
                {authUnlocked ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span className="hidden xl:inline">
                  {authUnlocked ? "已同步" : "口令解锁"}
                </span>
              </button>
            )}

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

            {/* Advanced Tools Drawer Trigger */}
            <div className="relative" ref={utilityDrawerRef}>
              <button
                type="button"
                onClick={() => setUtilityDrawerOpen((v) => !v)}
                aria-label="展开进阶工具抽屉"
                aria-expanded={utilityDrawerOpen}
                className={`inline-flex h-11 items-center gap-1.5 rounded-[6px] px-3 text-[13px] font-medium transition ${
                  utilityDrawerOpen || isUtilityTab
                    ? "bg-brand-wash text-brand"
                    : "text-muted hover:bg-inset hover:text-ink"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
                <span className="hidden lg:inline">进阶工具</span>
              </button>

              {utilityDrawerOpen && (
                <div
                  role="menu"
                  className="absolute top-[calc(100%+8px)] right-0 z-50 w-68 rounded-[10px] border border-rule bg-surface p-2 shadow-xl"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-medium tracking-wider text-muted uppercase">
                    进阶投研工具
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openLab("technical")}
                      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] transition ${
                        activeTab === "lab" && labSubTab === "technical"
                          ? "bg-brand-wash font-medium text-brand"
                          : "text-ink hover:bg-inset"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <TrendingUp className="h-4 w-4 text-muted" />
                        盘面与订单流
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        openIndustriesHub({
                          sub: "company",
                          ticker: selectedTicker ?? "NVDA",
                          earningsView: "valuation",
                        })
                      }
                      className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] text-ink transition hover:bg-inset"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Scale className="h-4 w-4 text-muted" />
                        跨市场反向估值
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openLab("allocation", "household")}
                      className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-2.5 text-left text-[14px] transition ${
                        activeTab === "lab" && labSubTab === "allocation"
                          ? "bg-brand-wash font-medium text-brand"
                          : "text-ink hover:bg-inset"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <FileSpreadsheet className="h-4 w-4 text-muted" />
                        家庭配置与世界账本
                      </span>
                    </button>
                  </div>

                  <div className="my-2 border-t border-rule" />

                  <div className="px-2.5 py-1 text-[11px] font-medium tracking-wider text-muted uppercase">
                    资料与个人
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
                        财经新闻资料库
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
                        设置与备份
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

          {/* Mobile Right Controls (Unified Naming with Desktop) */}
          <div className="flex items-center gap-1 md:hidden">
            <button
              onClick={() =>
                navigateTo(activeTab === "industries" ? "briefing" : "industries")
              }
              className="inline-flex h-11 items-center rounded-[6px] px-2 text-[13.5px] font-medium text-brand"
            >
              {activeTab === "industries" ? "今日推演" : "行业与公司"}
            </button>
            <button
              onClick={() =>
                navigateTo(activeTab === "primer" ? "track-record" : "primer")
              }
              className="inline-flex h-11 items-center rounded-[6px] px-2 text-[13.5px] font-medium text-muted"
            >
              {activeTab === "primer" ? "回访验证" : "世界规律"}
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
          activeTab === "industries" ||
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
                  ["briefing", "今日推演 · U 型溯源与回推主课"],
                  ["industries", "行业与公司 · 赚钱画布、长文与财报"],
                  ["primer", "世界规律 · 底层常识课与体系教材"],
                  [
                    "track-record",
                    pendingWatchCount > 0
                      ? `回访验证 · ${pendingWatchCount} 题待揭晓`
                      : "回访验证 · 现实检验与错题本",
                  ],
                  ["technical", "进阶工具 · 盘面与订单流"],
                  ["news", "财经新闻资料库"],
                  ["tools", "复盘笔记与清单"],
                  [
                    "inbox",
                    unreadInboxCount > 0
                      ? `收件箱（${unreadInboxCount}）`
                      : "收件箱",
                  ],
                  ["settings", "设置与备份"],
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
                type="button"
                onClick={() => openLab("allocation", "household")}
                className="flex min-h-[44px] items-center justify-between text-left text-[15px] font-medium text-ink"
              >
                <span>进阶工具 · 家庭配置与世界账本</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setPasscodeError(null);
                  setLockModalOpen(true);
                }}
                className="flex min-h-[44px] items-center justify-between text-left text-[15px] font-medium text-brand"
              >
                <span>
                  {authUnlocked
                    ? "个人模式已解锁 · 自动同步"
                    : "输入口令解锁并开启同步"}
                </span>
                {authUnlocked ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </button>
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
      <main className="mx-auto w-full max-w-[1280px] px-5 pt-7 pb-24 sm:px-8 lg:pt-10">
        {/* Global Return Breadcrumb Bar when drilling down from U-Loop / Industry */}
        {returnBreadcrumb && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-brand/35 bg-brand-wash/60 px-4 py-2.5 text-[13px]">
            <button
              type="button"
              onClick={handleReturnFromBreadcrumb}
              className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-brand hover:underline underline-offset-4"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {returnBreadcrumb.label}
            </button>
            <div className="flex items-center gap-3 text-[12px] text-muted">
              <span>原地深钻模式 · 点左侧随时一键回主线</span>
              <button
                type="button"
                onClick={() => setReturnBreadcrumb(null)}
                aria-label="关闭返回条"
                className="rounded p-1 text-muted hover:bg-inset hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Pillar 1: Today's U-Loop Briefing (Lean Hero, Zero Clutter) */}
        {activeTab === "briefing" && (
          <div className="space-y-6">
            {latestBriefing && focus && (
              <div className="mx-auto flex max-w-[832px] flex-wrap items-center justify-between gap-3 rounded-[8px] border border-rule bg-surface px-4 py-2.5 text-[13px]">
                <div className="flex min-w-0 items-center gap-2 text-muted">
                  <span className="shrink-0 rounded-[4px] bg-brand-wash px-1.5 py-0.5 text-[11px] font-semibold text-brand">
                    今日任务
                  </span>
                  <span className="truncate text-ink">{focus.detail}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleJumpToTarget(focus.target)}
                    className="inline-flex items-center gap-1 font-semibold text-brand hover:underline underline-offset-4"
                  >
                    {focus.label}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openIndustriesHub({
                        sub: "company",
                        earningsView: "daily_lesson",
                        returnTo: {
                          label: "返回今日推演",
                          tab: "briefing",
                          briefingId: latestBriefing.id,
                        },
                      })
                    }
                    className="hidden items-center gap-1 text-muted hover:text-brand sm:inline-flex"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    每日财报课
                  </button>
                </div>
              </div>
            )}

            <BriefingSection
              briefings={briefings}
              selectedBriefingId={selectedBriefingId}
              onSelectBriefingId={handleSelectBriefing}
              highlightAnchorId={highlightAnchorId}
              loading={briefingsLoading}
              error={briefingsError}
              attempts={attempts}
              onSaveAttempt={handleSaveAttempt}
              onRefresh={() => void fetchBriefings(false, selectedBriefingId)}
              onJumpToTarget={handleJumpToTarget}
            />
          </div>
        )}

        {/* Pillar 2: Unified Industries & Companies Hub */}
        {(activeTab === "industries" || activeTab === "earnings") && (
          <div className="space-y-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
              <div className="inline-flex rounded-[8px] border border-control bg-surface p-1">
                <button
                  type="button"
                  onClick={() =>
                    openIndustriesHub({
                      sub: "atlas",
                      industryId: selectedIndustryId,
                      returnTo: returnBreadcrumb,
                    })
                  }
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[6px] px-4 text-[13.5px] font-semibold transition ${
                    industriesSubTab === "atlas"
                      ? "bg-brand text-on-brand"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  8 大行业画布与深度长文
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openIndustriesHub({
                      sub: "company",
                      ticker: selectedTicker,
                      industryId: selectedIndustryId,
                      returnTo: returnBreadcrumb,
                    })
                  }
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-[6px] px-4 text-[13.5px] font-semibold transition ${
                    industriesSubTab === "company"
                      ? "bg-brand text-on-brand"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  公司财报拆解（16 家 SEC + 跨市场）
                </button>
              </div>
              {selectedTicker && industriesSubTab === "company" && (
                <div className="text-[12.5px] text-muted">
                  当前聚焦公司：
                  <span className="font-numeric ml-1 font-semibold text-brand">
                    {selectedTicker}
                  </span>
                </div>
              )}
            </div>

            {industriesSubTab === "atlas" ? (
              <IndustryAtlasSection
                initialIndustryId={selectedIndustryId}
                initialArticleId={selectedArticleId}
                termMastery={termMastery}
                onToggleTermMastery={toggleTermMastery}
                onOpenMacroChapter={(chapterKey) =>
                  handleJumpToTarget({
                    tab: "primer",
                    anchorId: `chapter:${chapterKey}`,
                    returnTo: {
                      label: "返回行业画布",
                      tab: "industries",
                      industryId: selectedIndustryId ?? undefined,
                    },
                  })
                }
                onOpenEarningsLab={(ticker, industryId) =>
                  handleJumpToTarget({
                    tab: "industries",
                    sub: "company",
                    ticker,
                    industryId: industryId ?? selectedIndustryId ?? undefined,
                    returnTo: {
                      label: "返回行业画布",
                      tab: "industries",
                      industryId: industryId ?? selectedIndustryId ?? undefined,
                    },
                  })
                }
                onOpenBriefing={(briefingId) =>
                  handleJumpToTarget({
                    tab: "briefing",
                    briefingId,
                    returnTo: {
                      label: "返回行业画布",
                      tab: "industries",
                      industryId: selectedIndustryId ?? undefined,
                    },
                  })
                }
              />
            ) : (
              <div
                id={earningsSourceAnchor || undefined}
                className="mx-auto max-w-[1120px] scroll-mt-24"
              >
                <EarningsSection
                  key={`${earningsSourceAnchor}:${selectedTicker ?? ""}`}
                  reports={
                    earningsSourceReport
                      ? [
                          earningsSourceReport,
                          ...earningsReports.filter(
                            (report) => report.id !== earningsSourceReport.id
                          ),
                        ]
                      : earningsReports
                  }
                  loading={earningsLoading}
                  onRefresh={() => void fetchEarnings(false)}
                  initialViewMode={earningsViewMode}
                  initialTicker={selectedTicker}
                  onOpenIndustry={(industryId) =>
                    openIndustriesHub({
                      sub: "atlas",
                      industryId,
                      returnTo: selectedTicker
                        ? {
                            label: `返回 ${selectedTicker} 公司财报`,
                            tab: "industries",
                            sub: "company",
                            ticker: selectedTicker,
                          }
                        : undefined,
                    })
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* Pillar 3: World Rules (Curriculum Spine + Companion Primer + Macro Slow-Variable Pulse) */}
        {activeTab === "primer" && (
          <div className="space-y-10">
            <CurriculumSection
              briefings={briefings}
              selectedBriefingId={selectedBriefingId}
              onSelectBriefingId={handleSelectBriefing}
              highlightAnchorId={pendingAnchorId || highlightAnchorId}
              masteredLessonIds={masteredLessonIds}
              onToggleMastered={handleToggleMastered}
              onJumpToTarget={handleJumpToTarget}
            />
            <div className="mx-auto max-w-[1040px] border-t border-rule pt-8">
              <div className="mb-3 text-[12px] font-semibold tracking-wider text-muted uppercase">
                世界底层慢变量实时脉搏
              </div>
              <MacroPulseStrip
                onOpenWorldLedger={() => openLab("allocation", "world_ledger")}
              />
            </div>
          </div>
        )}

        {/* Advanced Tools Hub (Technical+Orderflow / Household Allocation+World Ledger) */}
        {(activeTab === "lab" || activeTab === "technical") && (
          <div className="space-y-8">
            <div className="border-b border-rule pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12px] font-medium tracking-wider text-muted uppercase">
                  进阶投研工具
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo("briefing")}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted hover:text-brand"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  返回今日推演
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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

            {labSubTab === "technical" && (
              <div id="technical-spotlight" className="mx-auto max-w-[1160px] scroll-mt-24">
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

        {/* Pillar 4: Prediction and Answer Book */}
        {activeTab === "track-record" && (
          <div className="mx-auto max-w-[1080px]">
            <TrackRecordSection
              briefings={briefings}
              onJumpToTarget={handleJumpToTarget}
              onNotify={notify}
              onStatsChange={updateTrackRecordStats}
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

      {/* Personal Passcode Unlock & Cloud Sync Modal */}
      {lockModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-xs"
          onClick={() => setLockModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="个人口令锁与跨端云同步"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-[12px] border border-rule bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand">
                  {authUnlocked ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>个人档案与跨设备同步</span>
                </div>
                <h2 className="font-editorial mt-1 text-[20px] font-bold text-ink">
                  {authUnlocked ? "已开启个人模式" : "输入个人口令"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLockModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-muted hover:bg-inset hover:text-ink"
                aria-label="关闭弹窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {authUnlocked ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-[8px] border border-rule bg-inset/70 p-3.5 text-[13px] leading-[1.65] text-muted">
                  <p className="text-ink">
                    {authRequired
                      ? "本设备已完成口令验证，30 天内无需重复输入。"
                      : "当前运行在本地环境，未启用口令保护，可直接保存记录。"}
                  </p>
                  <p className="mt-1.5">
                    {cloudReady
                      ? "你的答题、隔周复答、笔记、估值快照与再平衡台账将自动跨设备同步。"
                      : "正在连接同步服务，新改动会先保存在本机。"}
                  </p>
                  {cloudSyncAt && (
                    <p className="font-numeric mt-2 text-[12px] text-brand">
                      上次同步：{new Date(cloudSyncAt).toLocaleString("zh-CN")}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => void pushPersonalStateNow(false)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover"
                  >
                    <Cloud className="h-4 w-4" />
                    立即同步
                  </button>
                  {authRequired && (
                    <button
                      type="button"
                      onClick={() => void handleLockDevice()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-rule bg-paper px-3.5 text-[13px] font-medium text-muted transition hover:border-danger hover:text-danger"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      切回只读模式
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleUnlockSubmit} className="mt-4 space-y-4">
                <p className="text-[13px] leading-[1.65] text-muted">
                  手动批卷与保存笔记前需验证口令；你的站队记录会先存在本机，解锁后自动跨设备同步，30 天内无需重复输入。
                </p>

                <div>
                  <label
                    htmlFor="desk-passcode-input"
                    className="block text-[12px] font-medium text-muted"
                  >
                    个人口令
                  </label>
                  <input
                    id="desk-passcode-input"
                    type="password"
                    autoFocus
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="请输入口令"
                    className="mt-1.5 min-h-[44px] w-full rounded-[6px] border border-control bg-paper px-3.5 text-[15px] text-ink"
                  />
                  {passcodeError && (
                    <p className="mt-1.5 text-[12px] text-danger">
                      {passcodeError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLockModalOpen(false)}
                    className="inline-flex min-h-[42px] items-center rounded-[6px] border border-rule px-4 text-[13px] text-muted hover:bg-inset"
                  >
                    暂不解锁，仅浏览
                  </button>
                  <button
                    type="submit"
                    disabled={unlocking || !passcodeInput.trim()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] bg-brand px-4 text-[13px] font-medium text-on-brand transition hover:bg-brand-hover disabled:opacity-50"
                  >
                    <Unlock className="h-4 w-4" />
                    {unlocking ? "验证中…" : "解锁并同步"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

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
