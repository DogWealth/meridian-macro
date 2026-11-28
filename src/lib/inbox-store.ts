import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import type { InboxMessage, MessagePriority, StorageMode } from "./types";

const REDIS_KEY = "dailydesk:inbox:v1";
const LOCAL_FILE_PATH = path.join(process.cwd(), ".data", "inbox.json");
const MAX_MESSAGES = 200;

function createWelcomeMessages(): InboxMessage[] {
  const now = new Date().toISOString();
  return [
    {
      id: "welcome-1",
      title: "欢迎来到你的每日工作台",
      content:
        "这里是你的个人消息收件箱。你可以随时手动记录备忘，也可以把外部工具、自动化脚本或定时任务的提醒推送到这里。",
      source: "系统引导",
      tag: "指南",
      priority: "normal",
      read: false,
      starred: true,
      createdAt: now,
      channel: "system",
    },
    {
      id: "welcome-2",
      title: "试试一键接收外部消息（Webhook）",
      content:
        "点击右上角的「接入与测试」按钮，即可体验外部程序向你的网站推送新闻摘要、价格提醒或每日报告。",
      source: "Webhook 助手",
      tag: "提示",
      priority: "important",
      read: false,
      starred: false,
      createdAt: now,
      channel: "system",
    },
  ];
}

// Module-level fallback for serverless environments without Redis configured
const globalStore = globalThis as unknown as {
  __dailyDeskInbox?: InboxMessage[];
};

export function getStorageMode(): StorageMode {
  if (
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    return "upstash-redis";
  }
  if (process.env.VERCEL === "1" || process.env.NETLIFY === "true") {
    return "memory";
  }
  return "local-file";
}

async function redisRequest(command: unknown[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { result: unknown };
  return data.result;
}

async function readMessages(): Promise<InboxMessage[]> {
  const mode = getStorageMode();

  if (mode === "upstash-redis") {
    try {
      const raw = await redisRequest(["GET", REDIS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return JSON.parse(raw) as InboxMessage[];
      }
      const seeded = createWelcomeMessages();
      await writeMessages(seeded);
      return seeded;
    } catch {
      // Fallback safely to memory if Redis temporarily fails
      if (!globalStore.__dailyDeskInbox) {
        globalStore.__dailyDeskInbox = createWelcomeMessages();
      }
      return globalStore.__dailyDeskInbox;
    }
  }

  if (mode === "local-file") {
    try {
      const content = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
      return JSON.parse(content) as InboxMessage[];
    } catch {
      const seeded = createWelcomeMessages();
      await writeMessages(seeded);
      return seeded;
    }
  }

  if (!globalStore.__dailyDeskInbox) {
    globalStore.__dailyDeskInbox = createWelcomeMessages();
  }
  return globalStore.__dailyDeskInbox;
}

async function writeMessages(messages: InboxMessage[]): Promise<void> {
  const trimmed = messages.slice(0, MAX_MESSAGES);
  const mode = getStorageMode();

  if (mode === "upstash-redis") {
    await redisRequest(["SET", REDIS_KEY, JSON.stringify(trimmed)]);
    return;
  }

  if (mode === "local-file") {
    await fs.mkdir(path.dirname(LOCAL_FILE_PATH), { recursive: true });
    await fs.writeFile(
      LOCAL_FILE_PATH,
      JSON.stringify(trimmed, null, 2),
      "utf-8"
    );
    return;
  }

  globalStore.__dailyDeskInbox = trimmed;
}

export async function listInboxMessages(): Promise<InboxMessage[]> {
  return readMessages();
}

export interface AddMessageInput {
  dedupeKey?: string;
  title: string;
  content: string;
  source?: string;
  tag?: string;
  url?: string;
  priority?: MessagePriority;
  channel?: "webhook" | "manual" | "system";
}

export async function addInboxMessage(
  input: AddMessageInput
): Promise<InboxMessage> {
  const existing = await readMessages();
  if (input.dedupeKey) {
    const dup = existing.find((m) => m.dedupeKey === input.dedupeKey);
    if (dup) return dup;
  }

  const priority: MessagePriority =
    input.priority === "urgent" || input.priority === "important"
      ? input.priority
      : "normal";

  const message: InboxMessage = {
    id: `msg-${crypto.randomBytes(6).toString("hex")}`,
    dedupeKey: input.dedupeKey?.trim() || undefined,
    title: input.title.trim().slice(0, 140),
    content: input.content.trim().slice(0, 4000),
    source: (input.source || "外部推送").trim().slice(0, 40),
    tag: (input.tag || "通知").trim().slice(0, 24),
    url: input.url?.trim() || undefined,
    priority,
    read: false,
    starred: false,
    createdAt: new Date().toISOString(),
    channel: input.channel || "manual",
  };

  await writeMessages([message, ...existing]);
  return message;
}

export async function updateInboxMessage(
  id: string,
  patch: { read?: boolean; starred?: boolean }
): Promise<InboxMessage | null> {
  const existing = await readMessages();
  let updated: InboxMessage | null = null;
  const next = existing.map((msg) => {
    if (msg.id !== id) return msg;
    updated = {
      ...msg,
      read: patch.read !== undefined ? patch.read : msg.read,
      starred: patch.starred !== undefined ? patch.starred : msg.starred,
    };
    return updated;
  });
  if (updated) {
    await writeMessages(next);
  }
  return updated;
}

export async function markAllInboxRead(): Promise<InboxMessage[]> {
  const existing = await readMessages();
  const next = existing.map((msg) => ({ ...msg, read: true }));
  await writeMessages(next);
  return next;
}

export async function deleteInboxMessage(id: string): Promise<boolean> {
  const existing = await readMessages();
  const next = existing.filter((msg) => msg.id !== id);
  if (next.length === existing.length) return false;
  await writeMessages(next);
  return true;
}

export async function clearReadInboxMessages(): Promise<InboxMessage[]> {
  const existing = await readMessages();
  const next = existing.filter((msg) => !msg.read || msg.starred);
  await writeMessages(next);
  return next;
}
