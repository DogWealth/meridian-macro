import { NextRequest, NextResponse } from "next/server";
import {
  addInboxMessage,
  clearReadInboxMessages,
  deleteInboxMessage,
  getStorageMode,
  listInboxMessages,
  markAllInboxRead,
  updateInboxMessage,
} from "@/lib/inbox-store";
import type { MessagePriority } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const messages = await listInboxMessages();
  return NextResponse.json({
    messages,
    storageMode: getStorageMode(),
    webhookSecretEnabled: Boolean(process.env.WEBHOOK_SECRET),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      title?: string;
      content?: string;
      source?: string;
      tag?: string;
      url?: string;
      priority?: MessagePriority;
    };

    const title = (body.title || "").trim();
    const content = (body.content || "").trim();
    if (!title && !content) {
      return NextResponse.json(
        { error: "标题或内容至少填写一项" },
        { status: 400 }
      );
    }

    const message = await addInboxMessage({
      title: title || content.slice(0, 32),
      content: content || title,
      source: body.source || "手动记录",
      tag: body.tag || "备忘",
      url: body.url,
      priority: body.priority || "normal",
      channel: "manual",
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "请求数据格式错误" }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      read?: boolean;
      starred?: boolean;
      markAllRead?: boolean;
    };

    if (body.markAllRead) {
      const messages = await markAllInboxRead();
      return NextResponse.json({ messages });
    }

    if (!body.id) {
      return NextResponse.json({ error: "缺少消息 id" }, { status: 400 });
    }

    const updated = await updateInboxMessage(body.id, {
      read: body.read,
      starred: body.starred,
    });

    if (!updated) {
      return NextResponse.json({ error: "未找到该消息" }, { status: 404 });
    }

    return NextResponse.json({ message: updated });
  } catch {
    return NextResponse.json({ error: "更新失败" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const clearRead = searchParams.get("clearRead") === "true";

  if (clearRead) {
    const messages = await clearReadInboxMessages();
    return NextResponse.json({ messages });
  }

  if (!id) {
    return NextResponse.json({ error: "缺少消息 id" }, { status: 400 });
  }

  const deleted = await deleteInboxMessage(id);
  if (!deleted) {
    return NextResponse.json({ error: "未找到该消息" }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
