import Link from "next/link";
import { SITE } from "@/config/site";

const NAV = [
  { href: "/", label: "推薦基金" },
  { href: "/portfolios", label: "推薦組合" },
  { href: "/funds", label: "基金總覽" },
  { href: "/returns", label: "區間報酬" },
  { href: "/calc", label: "試算" },
  { href: "/contact", label: "聯絡我" },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold text-t1">{SITE.name}</span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto text-[13px] [scrollbar-width:none]">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-1.5 text-t2 hover:bg-row hover:text-t1">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
