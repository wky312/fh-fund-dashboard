"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

// 讀目前實際生效的主題（data-theme 優先，否則看系統偏好）
function current(): Theme {
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", cb);
  return () => { listeners.delete(cb); mq.removeEventListener("change", cb); };
};

/** 淺色 / 深色切換：選擇存 localStorage（預設跟隨系統） */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as Theme);
  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    listeners.forEach((l) => l());
  };
  return (
    <button type="button" onClick={toggle} aria-label={theme === "dark" ? "切換為淺色模式" : "切換為深色模式"}
      title={theme === "dark" ? "淺色模式" : "深色模式"}
      className={`inline-flex h-9 w-9 items-center justify-center text-t2 hover:text-t1 ${className}`} suppressHydrationWarning>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {theme === "dark"
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>
          : <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />}
      </svg>
    </button>
  );
}
