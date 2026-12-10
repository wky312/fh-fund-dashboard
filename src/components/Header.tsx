"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE } from "@/config/site";
import { useContact } from "./SiteContext";
import ThemeToggle from "./ThemeToggle";
import { ymd } from "@/lib/format";

export const NAV = [
  { href: "/", label: "推薦基金" },
  { href: "/portfolios", label: "推薦組合" },
  { href: "/methods", label: "投資方法" },
  { href: "/funds", label: "基金總覽" },
  { href: "/returns", label: "區間報酬" },
  { href: "/calc", label: "試算" },
  { href: "/contact", label: "聯絡我" },
];

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
const SHORT_NAME = SITE.name.replace("共同", "");

export default function Header({ latestAsof, updatedAt }: { latestAsof: string; updatedAt: string }) {
  const path = usePathname();
  const home = path === "/";
  const detail = /^\/funds\/[^/]+/.test(path);
  const { lineUrl } = useContact();
  const contactHref = lineUrl || "/contact";
  const contactExternal = !!lineUrl;
  return (
    <header className="mx-auto w-full max-w-[1200px] px-[clamp(20px,4vw,40px)]">
      {/* ── 桌機 ── */}
      {home ? (
        <div className="hidden pt-[18px] md:block">
          <div className="num flex items-center justify-between text-[11px] tracking-[.04em] text-t3">
            <span>最新淨值日 {ymd(latestAsof)}</span>
            <span className="flex items-center gap-3">每日更新 · 資料更新 {updatedAt}<ThemeToggle className="!h-6 !w-6" /></span>
          </div>
          <Link href="/" className="serif block py-[22px] text-center text-[40px] font-black tracking-[.08em]">{SITE.name}</Link>
          <nav className="flex justify-center gap-9 border-b border-t1 border-t-2 border-t-t1 py-[11px] text-sm font-medium">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={isActive(path, n.href) ? "text-t1" : "text-t2 hover:text-t1"}>{n.label}</Link>
            ))}
          </nav>
        </div>
      ) : (
        <div className="hidden items-center justify-between gap-6 border-b-2 border-t1 pb-3 pt-[18px] md:flex">
          <Link href="/" className="serif text-[22px] font-black tracking-[.06em]">{SITE.name}</Link>
          <nav className="flex items-center gap-[26px] text-sm">
            {NAV.map((n) => {
              const on = isActive(path, n.href);
              return (
                <Link key={n.href} href={n.href}
                  className={`border-b-2 pb-0.5 ${on ? "border-accent text-t1" : "border-transparent text-t2 hover:text-t1"}`}>{n.label}</Link>
              );
            })}
            <ThemeToggle />
          </nav>
        </div>
      )}

      {/* ── 手機 ── */}
      <div className="flex items-end justify-between gap-3 border-b-2 border-t1 pb-3 pt-4 md:hidden">
        {detail ? (
          <Link href="/funds" className="flex min-h-[44px] items-center text-sm font-medium text-t1">← 基金總覽</Link>
        ) : (
          <div className="flex flex-col gap-1">
            <Link href="/" className="serif text-[21px] font-black tracking-[.04em]">{SHORT_NAME}</Link>
            <span className="num text-[11px] text-t3">淨值日 {ymd(latestAsof)}</span>
          </div>
        )}
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {contactExternal
            ? <a href={contactHref} target="_blank" rel="noopener noreferrer" className="bg-t1 px-3.5 py-[9px] text-[13px] font-medium text-background">聯絡我</a>
            : <Link href={contactHref} className="bg-t1 px-3.5 py-[9px] text-[13px] font-medium text-background">聯絡我</Link>}
        </div>
      </div>
    </header>
  );
}
