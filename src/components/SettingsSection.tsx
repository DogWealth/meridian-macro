"use client";

import React, { useRef } from "react";
import {
  Download,
  Moon,
  RotateCcw,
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
    <div className="space-y-12">
      <header className="border-b border-rule pb-6">
        <div className="text-[13px] text-muted">
          阅读外观 · 个人学习备份 · 双 AI 研报接口与云端部署说明
        </div>
        <h1 className="font-editorial mt-2 text-[28px] font-bold leading-[1.25] text-ink sm:text-[34px]">
          设置与部署
        </h1>
      </header>

      {/* Preferences */}
      <section className="divide-y divide-rule">
        <div className="flex flex-col gap-3 py-5 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[16px] font-medium text-ink">阅读纸张配色</div>
            <div className="mt-0.5 text-[14px] text-muted">
              浅色暖纸适合白天深读，暖灰墨底适合夜间长读
            </div>
          </div>
          <div className="inline-flex rounded-[6px] border border-control bg-surface p-1">
            <button
              type="button"
              onClick={() => onToggleDarkMode(false)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] px-3.5 text-[13px] font-medium transition ${
                !darkMode
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              暖纸浅色
            </button>
            <button
              type="button"
              onClick={() => onToggleDarkMode(true)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[4px] px-3.5 text-[13px] font-medium transition ${
                darkMode
                  ? "bg-brand text-on-brand"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              墨灰深色
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[16px] font-medium text-ink">
              自动同步研报与新闻
            </div>
            <div className="mt-0.5 text-[14px] text-muted">
              页面保持打开时按设定周期拉取最新数据
            </div>
          </div>
          <select
            value={autoRefreshMinutes}
            onChange={(e) => onChangeAutoRefresh(Number(e.target.value))}
            className="min-h-[42px] rounded-[6px] border border-control bg-surface px-3 text-[14px] text-ink"
          >
            <option value={0}>仅手动刷新</option>
            <option value={15}>每 15 分钟</option>
            <option value={30}>每 30 分钟</option>
            <option value={60}>每 60 分钟</option>
          </select>
        </div>

        <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[16px] font-medium text-ink">
              个人数据备份与恢复
            </div>
            <div className="mt-0.5 text-[14px] text-muted">
              包含财经信源、思考题答题记录、观察备忘、复盘笔记与收藏
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-inset"
            >
              <Download className="h-3.5 w-3.5" />
              导出 JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-control bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-inset"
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
              type="button"
              onClick={onResetDefaults}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[6px] border border-danger/40 px-3.5 text-[13px] font-medium text-danger hover:bg-danger-wash"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认
            </button>
          </div>
        </div>
      </section>

      {/* Dual-AI Cloud Publishing & Storage Architecture */}
      <section className="rounded-[10px] border-t-2 border-brand bg-inset p-6 sm:p-7">
        <div className="reading-measure space-y-4">
          <h2 className="font-editorial text-[22px] font-semibold text-ink">
            双 AI 云端定时出刊与存储状态
          </h2>
          <p className="text-[16px] leading-[1.8] text-muted">
            AWS 悉尼云端 T3 Code 定时任务利用你的 Gemini 与 GPT 订阅完成背靠背分析后，直接向{" "}
            <code className="font-numeric rounded bg-surface px-1.5 py-0.5 text-[14px] text-ink">
              POST /api/briefings
            </code>{" "}
            投递结构化研报 JSON，同时自动向收件箱写入发布提醒。
          </p>

          <div className="grid grid-cols-1 gap-4 border-t border-rule pt-4 text-[14px] sm:grid-cols-2">
            <div>
              <div className="text-muted">当前持久存储模式</div>
              <div className="font-numeric mt-1 font-medium text-ink">
                {storageMode}
              </div>
            </div>
            <div>
              <div className="text-muted">写入密钥保护</div>
              <div className="mt-1 font-medium text-ink">
                {webhookSecretEnabled ? "已开启（校验请求头）" : "未开启（本地体验模式）"}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
