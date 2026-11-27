"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Plus,
  Trash2,
} from "lucide-react";
import type { QuickLink, QuickNote, TodoItem } from "@/lib/types";
import { formatRelativeTime } from "@/lib/format";

interface ToolsSectionProps {
  todos: TodoItem[];
  links: QuickLink[];
  notes: QuickNote[];
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onClearDoneTodos: () => void;
  onAddLink: (link: Omit<QuickLink, "id">) => void;
  onDeleteLink: (id: string) => void;
  onAddNote: () => void;
  onUpdateNote: (
    id: string,
    patch: { title?: string; content?: string }
  ) => void;
  onDeleteNote: (id: string) => void;
}

export function ToolsSection({
  todos,
  links,
  notes,
  onAddTodo,
  onToggleTodo,
  onDeleteTodo,
  onClearDoneTodos,
  onAddLink,
  onDeleteLink,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: ToolsSectionProps) {
  const [todoText, setTodoText] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkCategory, setLinkCategory] = useState("宏观数据");
  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id ?? "");

  const activeNote =
    notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? null;

  const doneCount = todos.filter((t) => t.done).length;

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoText.trim()) return;
    onAddTodo(todoText.trim());
    setTodoText("");
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const title = linkTitle.trim();
    let url = linkUrl.trim();
    if (!title || !url) return;
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    onAddLink({ title, url, category: linkCategory.trim() || "常用" });
    setLinkTitle("");
    setLinkUrl("");
  };

  return (
    <div className="space-y-14">
      <header className="border-b border-rule pb-6">
        <div className="text-[13px] text-muted">
          研究笔记 · 交易纪律复盘 · 常用宏观与看盘入口
        </div>
        <h1 className="font-editorial mt-2 text-[28px] font-bold leading-[1.25] text-ink sm:text-[34px]">
          复盘与研究工具
        </h1>
      </header>

      {/* Research & Review Notebook */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-editorial text-[24px] font-semibold text-ink">
            投资复盘笔记
          </h2>
          <button
            type="button"
            onClick={onAddNote}
            className="inline-flex min-h-[40px] items-center gap-1 text-[14px] font-medium text-brand hover:underline underline-offset-4"
          >
            <Plus className="h-4 w-4" />
            新建笔记
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="divide-y divide-rule border-t border-b border-rule md:col-span-4">
            {notes.map((note) => {
              const selected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setActiveNoteId(note.id)}
                  className={`block w-full px-3 py-3.5 text-left transition ${
                    selected
                      ? "bg-brand-wash text-brand"
                      : "text-ink hover:bg-inset"
                  }`}
                >
                  <div className="truncate text-[15px] font-medium">
                    {note.title || "未命名笔记"}
                  </div>
                  <div className="font-numeric mt-0.5 text-[12px] text-muted">
                    {formatRelativeTime(note.updatedAt)}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-8">
            {activeNote ? (
              <div className="space-y-3 rounded-[10px] bg-inset p-5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, { title: e.target.value })
                    }
                    placeholder="复盘标题..."
                    className="min-h-[44px] flex-1 rounded-[6px] border border-control bg-surface px-3.5 text-[16px] font-medium text-ink"
                  />
                  {notes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteNote(activeNote.id)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-control bg-surface text-muted hover:text-danger"
                      title="删除笔记"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <textarea
                  value={activeNote.content}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, { content: e.target.value })
                  }
                  rows={9}
                  placeholder="记录你的宏观假设、K 线关键位、失效条件与事后复盘..."
                  className="w-full rounded-[6px] border border-control bg-surface p-4 text-[16px] leading-[1.8] text-ink"
                />
              </div>
            ) : (
              <p className="py-8 text-[14px] text-muted">点击右上角新建第一篇笔记</p>
            )}
          </div>
        </div>
      </section>

      {/* Daily Study Checklist */}
      <section className="border-t border-rule pt-10">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-editorial text-[24px] font-semibold text-ink">
              学习与观察清单
            </h2>
            <p className="font-numeric mt-1 text-[13px] text-muted">
              已完成 {doneCount} / {todos.length}
            </p>
          </div>
          {doneCount > 0 && (
            <button
              type="button"
              onClick={onClearDoneTodos}
              className="min-h-[40px] text-[13px] text-muted hover:text-danger"
            >
              清除已完成
            </button>
          )}
        </div>

        <form onSubmit={handleAddTodo} className="reading-measure mt-5 flex gap-2.5">
          <input
            type="text"
            value={todoText}
            onChange={(e) => setTodoText(e.target.value)}
            placeholder="添加一条学习或看盘待办..."
            className="min-h-[44px] flex-1 rounded-[6px] border border-control bg-surface px-3.5 text-[15px] text-ink"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] bg-brand px-4 text-[14px] font-medium text-on-brand hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            添加
          </button>
        </form>

        <div className="reading-measure mt-5 divide-y divide-rule">
          {todos.map((todo) => (
            <div
              key={todo.id}
              className="group flex items-start justify-between gap-3 py-3.5"
            >
              <button
                type="button"
                onClick={() => onToggleTodo(todo.id)}
                className="flex flex-1 items-start gap-3 text-left text-[16px] leading-[1.65]"
              >
                {todo.done ? (
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand" />
                ) : (
                  <Circle className="mt-1 h-4 w-4 shrink-0 text-muted" />
                )}
                <span className={todo.done ? "text-muted line-through" : "text-ink"}>
                  {todo.text}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDeleteTodo(todo.id)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-muted opacity-0 transition hover:text-danger group-hover:opacity-100"
                title="删除"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Research Bookmarks */}
      <section className="border-t border-rule pt-10">
        <h2 className="font-editorial text-[24px] font-semibold text-ink">
          常用数据与看盘入口
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-x-8 divide-y divide-rule border-t border-b border-rule sm:grid-cols-2 sm:divide-y-0">
          {links.map((item) => (
            <div
              key={item.id}
              className="group flex items-center justify-between gap-3 border-b border-rule py-3.5"
            >
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1"
              >
                <div className="flex items-center gap-1.5 text-[16px] font-medium text-ink transition group-hover:text-brand">
                  <span className="truncate">{item.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" />
                </div>
                <div className="mt-0.5 text-[13px] text-muted">
                  {item.category}
                </div>
              </a>
              <button
                type="button"
                onClick={() => onDeleteLink(item.id)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                title="移除"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddLink}
          className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder="网站名"
            className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink sm:col-span-3"
          />
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="网址（https://...）"
            className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink sm:col-span-5"
          />
          <input
            type="text"
            value={linkCategory}
            onChange={(e) => setLinkCategory(e.target.value)}
            placeholder="分类"
            className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink sm:col-span-2"
          />
          <button
            type="submit"
            className="min-h-[42px] rounded-[6px] bg-brand px-3 text-[14px] font-medium text-on-brand hover:bg-brand-hover sm:col-span-2"
          >
            添加
          </button>
        </form>
      </section>
    </div>
  );
}
