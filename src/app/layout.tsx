import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "每日工作台 · DailyDesk",
  description: "集每日新闻聚合、Webhook 消息收件箱与个人效率模块于一体的轻量工作台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF9F6] text-[#1C1B18] antialiased selection:bg-blue-600/15 selection:text-blue-700 dark:bg-[#111214] dark:text-[#EDEDEB] dark:selection:bg-blue-500/25 dark:selection:text-blue-200">
        {children}
      </body>
    </html>
  );
}
