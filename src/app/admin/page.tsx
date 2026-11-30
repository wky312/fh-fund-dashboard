import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import AdminApp, { type AdminFund } from "@/components/admin/AdminApp";
import LoginForm from "@/components/admin/LoginForm";
import { ADMIN_COOKIE, adminConfigured, verifyToken } from "@/lib/adminAuth";
import { loadAll } from "@/lib/data";
import { fetchSettings, supabaseConfigured } from "@/lib/settings";

export const metadata = { title: "後台管理", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  await connection(); // 登入狀態依每次請求的 cookie 與時間判斷，明確標示為請求時才執行
  const authed = verifyToken((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!authed) return <LoginForm configured={adminConfigured()} />;
  const { rows, funds: metas } = loadAll();
  const funds: AdminFund[] = rows.map((r) => ({
    id: r.id, short: r.short, kind: r.kind, section: r.section, group: r.group, ccy: r.ccy, isEtf: r.isEtf, hasSettle: metas[r.id].settle_days != null,
  }));
  return <AdminApp funds={funds} initial={await fetchSettings()} dbReady={supabaseConfigured() && !!process.env.ADMIN_RPC_SECRET} />;
}
