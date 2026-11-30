"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import ContactEditor from "./ContactEditor";
import FeaturedEditor from "./FeaturedEditor";
import PortfolioEditor from "./PortfolioEditor";
import { logout } from "@/app/admin/actions";
import { PageHead } from "../Card";
import type { SettingsMap } from "@/lib/siteSettings";
import type { Kind } from "@/lib/types";

export type AdminFund = { id: string; short: string; kind: Kind; section: string; group: string; ccy: string | null; isEtf: boolean; hasSettle: boolean };
type Tab = "featured" | "portfolios" | "contact";
const TABS: { k: Tab; label: string; href: string }[] = [
  { k: "featured", label: "推薦基金", href: "/" },
  { k: "portfolios", label: "推薦組合", href: "/portfolios" },
  { k: "contact", label: "聯絡資訊", href: "/contact" },
];

export default function AdminApp({ funds, initial, dbReady }: { funds: AdminFund[]; initial: SettingsMap; dbReady: boolean }) {
  const [tab, setTab] = useState<Tab>("featured");
  const [pending, start] = useTransition();
  const cur = TABS.find((t) => t.k === tab)!;
  return (
    <>
      <PageHead eyebrow="ADMIN · 後台管理" title="後台管理" desc="修改後按「儲存並發布到前台」，網站會立即更新，不需要重新部署。" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-t1 pt-3.5">
        <div className="chip-row">
          {TABS.map((t) => <button key={t.k} type="button" aria-pressed={tab === t.k} className="chip" onClick={() => setTab(t.k)}>{t.label}</button>)}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Link href={cur.href} target="_blank" className="text-accent">看前台「{cur.label}」↗</Link>
          <button type="button" className="text-t3 hover:text-t1" disabled={pending} onClick={() => start(async () => { await logout(); window.location.reload(); })}>登出</button>
        </div>
      </div>
      {!dbReady && (
        <p className="mb-6 border-l-2 border-accent bg-wash px-3 py-2.5 text-sm text-t2">資料庫尚未連線，目前顯示的是內建預設值，無法儲存。請設定環境變數後重新部署（見 docs/ADMIN.md）。</p>
      )}
      <div className="max-w-3xl">
        {tab === "featured" && <FeaturedEditor initial={initial.featured} funds={funds} dbReady={dbReady} />}
        {tab === "portfolios" && <PortfolioEditor initial={initial.portfolios} funds={funds} dbReady={dbReady} />}
        {tab === "contact" && <ContactEditor initial={initial.contact} dbReady={dbReady} />}
      </div>
    </>
  );
}
