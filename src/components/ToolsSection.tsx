"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Puzzle,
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
  onUpdateNote: (id: string, patch: { title?: string; content?: string }) => void;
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
  const [linkCategory, setLinkCategory] = useState("常用");
  const [activeNoteId, setActiveNoteId] = useState<string>(notes[0]?.id ?? "");

  const activeNote =
    notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? null;

  const doneCount = todos.filter((t) => t.done).length;
  const progress =
    todos.length > 0 ? Math.round((doneCount / todos.length) * 100) : 0;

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
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">扩展工具箱</h1>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          内置待办、灵感便签与快捷导航，所有模块独立解耦，方便日后按需扩展
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Todos Module */}
        <section className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-5 dark:bg-[#18191C]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              <h2 className="text-base font-semibold">今日待办清单</h2>
            </div>
            {doneCount > 0 && (
              <button
                onClick={onClearDoneTodos}
                className="text-xs text-neutral-500 hover:text-red-600"
              >
                清除已完成
              </button>
            )}
          </div>

          <div className="mt-3">
            <div className="flex justify-between text-xs text-neutral-500">
              <span>完成进度</span>
              <span className="tabular-nums">
                {doneCount}/{todos.length} ({progress}%)
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
              <div
                className="h-full rounded-full bg-violet-600 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleAddTodo} className="mt-4 flex gap-2">
            <input
              type="text"
              value={todoText}
              onChange={(e) => setTodoText(e.target.value)}
              placeholder="输入新待办事项..."
              className="flex-1 rounded-xl border bg-[#FAF9F6] px-3 py-2 text-sm outline-none focus:border-blue-500 dark:bg-[#202227]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
            >
              <Plus className="h-4 w-4" />
              添加
            </button>
          </form>

          <div className="mt-4 space-y-1.5">
            {todos.length === 0 ? (
              <p className="py-6 text-center text-xs text-neutral-400">
                今天还没有待办事项
              </p>
            ) : (
              todos.map((todo) => (
                <div
                  key={todo.id}
                  className="group flex items-start justify-between gap-2 rounded-xl px-2 py-2 hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
                >
                  <button
                    onClick={() => onToggleTodo(todo.id)}
                    className="flex flex-1 items-start gap-2.5 text-left text-sm"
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
                  <button
                    onClick={() => onDeleteTodo(todo.id)}
                    className="rounded-lg p-1 text-neutral-400 opacity-0 transition hover:text-red-600 group-hover:opacity-100"
                    title="删除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Quick Notes Module */}
        <section className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-7 dark:bg-[#18191C]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-semibold">灵感便签</h2>
            </div>
            <button
              onClick={onAddNote}
              className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5" />
              新建便签
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-4">
              {notes.map((note) => (
                <button
                  key={note.id}
                  onClick={() => setActiveNoteId(note.id)}
                  className={`block w-full rounded-xl border p-2.5 text-left transition ${
                    activeNote?.id === note.id
                      ? "border-blue-500 bg-blue-50/70 dark:bg-blue-500/15"
                      : "hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
                  }`}
                >
                  <div className="truncate text-xs font-semibold">
                    {note.title || "未命名便签"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-neutral-400">
                    {formatRelativeTime(note.updatedAt)}
                  </div>
                </button>
              ))}
            </div>

            <div className="sm:col-span-8">
              {activeNote ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={activeNote.title}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, { title: e.target.value })
                      }
                      placeholder="便签标题..."
                      className="flex-1 rounded-xl border bg-[#FAF9F6] px-3 py-1.5 text-sm font-medium outline-none focus:border-blue-500 dark:bg-[#202227]"
                    />
                    {notes.length > 1 && (
                      <button
                        onClick={() => onDeleteNote(activeNote.id)}
                        className="rounded-xl border p-2 text-neutral-400 hover:border-red-300 hover:text-red-600"
                        title="删除便签"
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
                    rows={8}
                    placeholder="在这里随手记录想法、链接或会议笔记（自动保存）..."
                    className="w-full rounded-xl border bg-[#FAF9F6] p-3 text-sm leading-relaxed outline-none focus:border-blue-500 dark:bg-[#202227]"
                  />
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-neutral-400">
                  点击右上角新建第一张便签
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Quick Links Module */}
        <section className="rounded-2xl border bg-white p-5 shadow-xs lg:col-span-7 dark:bg-[#18191C]">
          <div className="mb-4 flex items-center gap-2">
            <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold">常用网址快捷入口</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {links.map((item) => (
              <div
                key={item.id}
                className="group relative flex items-center justify-between rounded-xl border bg-[#FAF9F6] px-3 py-2.5 transition hover:border-blue-400 dark:bg-[#202227]"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1"
                >
                  <div className="truncate text-sm font-medium">{item.title}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-neutral-400">
                    <span>{item.category}</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </div>
                </a>
                <button
                  onClick={() => onDeleteLink(item.id)}
                  className="rounded-md p-1 text-neutral-400 opacity-0 hover:text-red-600 group-hover:opacity-100"
                  title="移除"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddLink}
            className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12"
          >
            <input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="网站名"
              className="rounded-xl border bg-[#FAF9F6] px-3 py-1.5 text-sm outline-none focus:border-blue-500 sm:col-span-3 dark:bg-[#202227]"
            />
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="网址（如 https://...）"
              className="rounded-xl border bg-[#FAF9F6] px-3 py-1.5 text-sm outline-none focus:border-blue-500 sm:col-span-5 dark:bg-[#202227]"
            />
            <input
              type="text"
              value={linkCategory}
              onChange={(e) => setLinkCategory(e.target.value)}
              placeholder="分类"
              className="rounded-xl border bg-[#FAF9F6] px-3 py-1.5 text-sm outline-none focus:border-blue-500 sm:col-span-2 dark:bg-[#202227]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-xl bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 sm:col-span-2 dark:bg-white dark:text-neutral-900"
            >
              添加
            </button>
          </form>
        </section>

        {/* Future Extension Card */}
        <section className="rounded-2xl border border-dashed bg-white/70 p-5 lg:col-span-5 dark:bg-[#18191C]/70">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Puzzle className="h-4 w-4 text-emerald-600" />
            <span>预留扩展方向</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            这个工作台采用模块化结构设计。你以后随时可以继续往这里加新功能，比如：
          </p>
          <ul className="mt-3 space-y-2 text-xs text-neutral-600 dark:text-neutral-400">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              AI 每日新闻总结（自动把几十条新闻提炼成 3 分钟早报）
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              天气 / 汇率 / 股票行情 / 倒计时卡片
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              定时监控脚本（把商品降价、服务器告警推到收件箱）
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              简单密码保护或个人登录页（适合公开域名部署）
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
