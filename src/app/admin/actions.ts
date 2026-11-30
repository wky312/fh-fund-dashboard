"use server";

import { cookies, headers } from "next/headers";
import { updateTag } from "next/cache";
import { ADMIN_COOKIE, SESSION_SECONDS, adminConfigured, checkPassword, clearFails, failDelayMs, makeToken, recordFail, tooManyFails, verifyToken } from "@/lib/adminAuth";
import { loadAll } from "@/lib/data";
import { SETTINGS_TAG, writeSetting } from "@/lib/settings";
import { SETTING_KEYS, cleanSetting, type SettingKey, type SettingsMap } from "@/lib/siteSettings";

export type LoginState = { error?: string };
export type SaveResult = { ok: true; value: SettingsMap[SettingKey] } | { ok: false; error: string };

const cookieOpts = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/admin" };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!adminConfigured()) return { error: "後台尚未啟用：請先在環境變數設定 ADMIN_PASSWORD" };
  // 依來源 IP 限流（Vercel 會把真實 IP 放在 x-forwarded-for 第一段）；不是全站共用，攻擊者無法藉此把管理者鎖在外面
  const h = await headers();
  // 優先用 Vercel 專用、客戶端無法偽造的標頭；其餘環境才退而求其次（此時 IP 可被偽造，全站減速機制仍有效）
  const who = (h.get("x-vercel-forwarded-for") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop() ?? "unknown").trim().slice(0, 64);
  if (tooManyFails(who)) return { error: "這個網路位置嘗試次數過多，請 10 分鐘後再試" };
  const pw = String(formData.get("password") ?? "");
  if (!checkPassword(pw)) {
    recordFail(who);
    await new Promise((r) => setTimeout(r, failDelayMs(who))); // 失敗越多次等越久，拖慢連續猜測
    return { error: "密碼錯誤" };
  }
  clearFails(who);
  (await cookies()).set(ADMIN_COOKIE, makeToken(), { ...cookieOpts, maxAge: SESSION_SECONDS });
  return {};
}

export async function logout(): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, "", { ...cookieOpts, maxAge: 0 });
}

/** 儲存一項設定：驗證登入 → 清理驗證內容（含基金代號是否存在）→ 寫入 Supabase → 讓前台快取立即失效 */
export async function saveSetting(key: string, value: unknown): Promise<SaveResult> {
  if (!verifyToken((await cookies()).get(ADMIN_COOKIE)?.value)) return { ok: false, error: "登入已過期，請重新整理頁面再登入" };
  if (!SETTING_KEYS.includes(key as SettingKey)) return { ok: false, error: "未知的設定項目" };
  const fundIds = new Set(loadAll().rows.map((r) => r.id));
  const c = cleanSetting(key, value, { fundIds });
  if (!c.ok) return { ok: false, error: c.error };
  const w = await writeSetting(key as SettingKey, c.value);
  if (!w.ok) return w;
  updateTag(SETTINGS_TAG);
  return { ok: true, value: c.value };
}
