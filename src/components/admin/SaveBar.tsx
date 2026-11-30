"use client";

import { useState, useTransition } from "react";
import { saveSetting } from "@/app/admin/actions";
import type { SettingKey } from "@/lib/siteSettings";

/** 儲存列：按下後驗證＋寫入資料庫＋讓前台更新；顯示結果。dirty＝有未儲存的修改。 */
export default function SaveBar<T>({ settingKey, value, dirty, dbReady, onSaved }: {
  settingKey: SettingKey; value: T; dirty: boolean; dbReady: boolean; onSaved: (cleaned: T) => void;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = () => start(async () => {
    setMsg(null);
    const r = await saveSetting(settingKey, value);
    if (r.ok) { onSaved(r.value as T); setMsg({ ok: true, text: "已儲存，前台已更新" }); }
    else setMsg({ ok: false, text: r.error });
  });
  return (
    <div className="sticky bottom-[72px] z-20 flex flex-wrap items-center gap-3 border-t border-t1 bg-background py-3 md:bottom-0">
      <button type="button" className="btn btn-primary disabled:opacity-50" disabled={pending || !dbReady || !dirty} onClick={save}>
        {pending ? "儲存中…" : "儲存並發布到前台"}
      </button>
      {!dbReady && <span className="text-xs text-accent">資料庫尚未連線（缺 SUPABASE_URL / SUPABASE_ANON_KEY / ADMIN_RPC_SECRET），目前無法儲存</span>}
      {dbReady && dirty && !msg && <span className="text-xs text-t3">有尚未儲存的修改</span>}
      {msg && <span role="status" className={`text-xs ${msg.ok ? "text-down" : "text-accent"}`}>{msg.text}</span>}
    </div>
  );
}
