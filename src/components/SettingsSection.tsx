"use client";

import React, { useRef } from "react";
import {
  Cloud,
  Database,
  Download,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Upload,
} from "lucide-react";
import type { StorageMode } from "@/lib/types";

interface SettingsSectionProps {
  darkMode: boolean;
  autoRefreshMinutes: number;
  storageMode: StorageMode;
  webhookSecretEnabled: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  onChangeAutoRefresh: (minutes: number) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDefaults: () => void;
}

export function SettingsSection({
  darkMode,
  autoRefreshMinutes,
  storageMode,
  webhookSecretEnabled,
  onToggleDarkMode,
  onChangeAutoRefresh,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
}: SettingsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">设置与云端部署</h1>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          个性化外观、自动刷新频率、本地数据备份以及 Vercel 免费部署步骤
        </p>
      </div>

      {/* Preferences */}
      <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
        <h2 className="text-base font-semibold">基础偏好</h2>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">界面主题</div>
            <div className="text-xs text-neutral-500">
              选择适合白天或夜间阅读的配色
            </div>
          </div>
          <div className="inline-flex rounded-xl border p-1">
            <button
              onClick={() => onToggleDarkMode(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                !darkMode
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-white"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              浅色纸张
            </button>
            <button
              onClick={() => onToggleDarkMode(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                darkMode
                  ? "bg-white text-neutral-900"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              深色护眼
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">新闻自动刷新间隔</div>
            <div className="text-xs text-neutral-500">
              页面打开时按间隔自动拉取最新新闻与收件箱消息
            </div>
          </div>
          <select
            value={autoRefreshMinutes}
            onChange={(e) => onChangeAutoRefresh(Number(e.target.value))}
            className="rounded-xl border bg-[#FAF9F6] px-3 py-2 text-sm outline-none dark:bg-[#202227]"
          >
            <option value={0}>关闭自动刷新（仅手动）</option>
            <option value={15}>每 15 分钟</option>
            <option value={30}>每 30 分钟</option>
            <option value={60}>每 60 分钟</option>
          </select>
        </div>

        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">个人数据备份与恢复</div>
            <div className="text-xs text-neutral-500">
              导出或恢复你的新闻源订阅、收藏文章、待办、便签与快捷网址
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              <Download className="h-3.5 w-3.5" />
              导出 JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium hover:bg-neutral-50 dark:hover:bg-neutral-800"
            >
              <Upload className="h-3.5 w-3.5" />
              导入恢复
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportBackup(file);
                  e.target.value = "";
                }
              }}
            />
            <button
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:hover:bg-red-500/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认
            </button>
          </div>
        </div>
      </section>

      {/* Dual-AI Cloud Publishing Info */}
      <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
        <div className="flex items-center gap-2">
          <Database className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold">
            双 AI 每日研报接口（供悉尼云端定时任务推送）
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
          云端 AWS 悉尼服务器的 T3 Code 定时任务（使用你的 Gemini 与 GPT 订阅，0 API 费用）每天抓取一手数据并完成背靠背分析后，直接向{" "}
          <code className="rounded bg-neutral-100 px-1.5 py-0.5 dark:bg-neutral-800">
            POST /api/briefings
          </code>{" "}
          投递结构化 JSON 研报，系统会自动落盘并向收件箱发一条发布通知。
        </p>
      </section>

      {/* Free Cloud Deployment Guide */}
      <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-xs dark:bg-[#18191C]">
        <div className="flex items-center gap-2">
          <Cloud className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h2 className="text-base font-semibold">
            免费部署到 Vercel（公网随时访问）
          </h2>
        </div>

        <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
          <li>
            把本项目代码上传到你的免费 <strong>GitHub</strong> 仓库（新建一个私有或公开仓库均可）。
          </li>
          <li>
            打开{" "}
            <a
              href="https://vercel.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-blue-600 underline dark:text-blue-400"
            >
              vercel.com
            </a>
            ，用 GitHub 账号免费登录，点击 <strong>Add New → Project</strong>，选择你刚才的仓库。
          </li>
          <li>
            保持默认设置直接点击 <strong>Deploy</strong>，等待约 1 分钟，Vercel 会自动分配一个免费的{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs dark:bg-neutral-800">
              https://xxx.vercel.app
            </code>{" "}
            公网网址（手机和电脑随时可访问）。
          </li>
        </ol>

        <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
          <div className="rounded-xl border bg-[#FAF9F6] p-4 dark:bg-[#202227]">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Database className="h-4 w-4 text-emerald-600" />
              <span>当前收件箱存储模式：{storageMode}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              本地运行时消息会自动保存在项目内的{" "}
              <code>.data/inbox.json</code>。部署到 Vercel 后，如果需要跨设备永久保存 Webhook 推送的消息，可以免费注册{" "}
              <a
                href="https://upstash.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline dark:text-blue-400"
              >
                Upstash Redis
              </a>
              ，并在 Vercel 环境变量中填入{" "}
              <code>UPSTASH_REDIS_REST_URL</code> 和{" "}
              <code>UPSTASH_REDIS_REST_TOKEN</code>。
            </p>
          </div>

          <div className="rounded-xl border bg-[#FAF9F6] p-4 dark:bg-[#202227]">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <Shield className="h-4 w-4 text-amber-500" />
              <span>
                Webhook 密钥保护：{webhookSecretEnabled ? "已开启" : "未开启（体验模式）"}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              上线到公网后，建议在 Vercel 项目的 Environment Variables 中添加一个{" "}
              <code>WEBHOOK_SECRET</code>（任意随机字符串），防止陌生人向你的收件箱发测试消息。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
