"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/admin/actions";

export default function LoginForm({ configured }: { configured: boolean }) {
  // 登入成功時 server action 會設定 cookie，Next 會自動重新渲染本頁並切到管理畫面
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5 border-t-2 border-t1 pt-5">
      <span className="text-xs font-bold tracking-[.2em] text-accent">ADMIN · 後台管理</span>
      <h1 className="serif text-[28px] font-black leading-tight">登入</h1>
      {!configured ? (
        <p className="border-l-2 border-accent bg-wash px-3 py-2.5 text-sm text-t2">後台尚未啟用：請先在環境變數設定 <code className="num">ADMIN_PASSWORD</code>（見 docs/ADMIN.md）。</p>
      ) : (
        <form action={action} className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 text-xs text-t3">管理密碼
            <input name="password" type="password" autoComplete="current-password" required autoFocus className="inp" />
          </label>
          {state?.error && <p role="alert" className="text-xs text-accent">{state.error}</p>}
          <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "登入中…" : "登入"}</button>
        </form>
      )}
    </div>
  );
}
