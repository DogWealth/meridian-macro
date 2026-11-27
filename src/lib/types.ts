export type NewsCategory =
  | "综合"
  | "科技"
  | "商业"
  | "效率"
  | "国际"
  | "自定义";

export interface NewsSource {
  id: string;
  name: string;
  url: string;
  category: NewsCategory;
  description: string;
  enabled: boolean;
  isCustom?: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: string;
  sourceId: string;
  sourceName: string;
  category: NewsCategory;
  author?: string;
}

export interface SourceFetchStatus {
  sourceId: string;
  sourceName: string;
  ok: boolean;
  count: number;
  error?: string;
}

export type MessagePriority = "normal" | "important" | "urgent";

export interface InboxMessage {
  id: string;
  title: string;
  content: string;
  source: string;
  tag: string;
  url?: string;
  priority: MessagePriority;
  read: boolean;
  starred: boolean;
  createdAt: string;
  channel: "webhook" | "manual" | "system";
}

export type StorageMode = "upstash-redis" | "local-file" | "memory";

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface QuickLink {
  id: string;
  title: string;
  url: string;
  category: string;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export type NavTab = "overview" | "news" | "inbox" | "tools" | "settings";
