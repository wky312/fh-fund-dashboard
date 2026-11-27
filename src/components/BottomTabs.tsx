"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ContactCta from "./ContactCta";

// 24×24 線條圖示（stroke 1.6）
const TABS = [
  { href: "/", label: "推薦", d: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" },
  { href: "/portfolios", label: "組合", d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/funds", label: "總覽", d: "M4 6h16M4 12h16M4 18h16" },
  { href: "/returns", label: "報酬", d: "M4 19V5M4 19h16M8 15l4-4 3 3 5-6" },
  { href: "/calc", label: "試算", d: "M6 3h12v18H6zM9 7h6M9 11h1M14 11h1M9 15h1M14 15h1" },
];
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

/** 手機底部分頁列（桌機隱藏）；單檔基金頁改成兩顆固定按鈕 */
export default function BottomTabs() {
  const path = usePathname();
  const fund = path.match(/^\/funds\/([^/]+)/);
  if (fund) {
    return (
      <div className="sticky bottom-0 z-30 grid grid-cols-2 gap-2.5 border-t border-t1 bg-background px-5 pb-[18px] pt-2.5 md:hidden">
        <Link href={`/calc/dca?fund=${fund[1]}`} className="btn btn-ghost">定期定額試算</Link>
        <ContactCta label="我想了解" className="btn btn-primary" />
      </div>
    );
  }
  return (
    <nav className="sticky bottom-0 z-30 grid grid-cols-5 border-t border-t1 bg-background pb-[18px] md:hidden" aria-label="主要分頁">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 pt-2 text-[11px] ${isActive(path, t.href) ? "text-accent" : "text-t3"}`}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={t.d} /></svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
