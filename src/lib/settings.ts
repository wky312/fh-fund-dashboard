import { cacheLife, cacheTag } from "next/cache";
import { cleanSetting, DEFAULT_SETTINGS, SETTING_KEYS, type SettingKey, type SettingsMap } from "./siteSettings";

/** Supabase REST（只用 publishable/anon key）：讀取靠 RLS 的公開 select；寫入走 RPC save_site_setting，需帶只存在於伺服器端的 ADMIN_RPC_SECRET。 */
const base = () => process.env.SUPABASE_URL?.replace(/\/$/, "") ?? "";
const anon = () => process.env.SUPABASE_ANON_KEY ?? "";
export const supabaseConfigured = () => !!base() && !!anon();
const headers = () => ({ apikey: anon(), Authorization: `Bearer ${anon()}`, "Content-Type": "application/json" });

export const SETTINGS_TAG = "site-settings";

/** 讀全部設定；沒設定 Supabase、讀取失敗、或某項資料不合格式時，該項用 src/config 的預設值。結果快取，後台存檔後以 updateTag 立即失效。 */
export async function getSettings(): Promise<SettingsMap> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });
  return fetchSettings();
}

/** 不經快取直接讀（後台編輯頁用，確保看到最新存檔） */
export async function fetchSettings(): Promise<SettingsMap> {
  const out: SettingsMap = structuredClone(DEFAULT_SETTINGS);
  if (!supabaseConfigured()) return out;
  try {
    const r = await fetch(`${base()}/rest/v1/site_settings?select=key,value`, { headers: headers(), cache: "no-store" });
    if (!r.ok) return out;
    const rows = (await r.json()) as { key: string; value: unknown }[];
    for (const row of rows) {
      if (!SETTING_KEYS.includes(row.key as SettingKey)) continue;
      const c = cleanSetting(row.key, row.value);
      if (c.ok) (out as Record<string, unknown>)[row.key] = c.value;
    }
  } catch { /* 讀不到就用預設值 */ }
  return out;
}

/** 寫入一項設定（呼叫前需已通過管理員驗證與 cleanSetting 清理）。 */
export async function writeSetting(key: SettingKey, value: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.ADMIN_RPC_SECRET;
  if (!supabaseConfigured() || !secret) return { ok: false, error: "尚未設定 Supabase 連線（SUPABASE_URL / SUPABASE_ANON_KEY / ADMIN_RPC_SECRET）" };
  try {
    const r = await fetch(`${base()}/rest/v1/rpc/save_site_setting`, {
      method: "POST", headers: headers(), cache: "no-store",
      body: JSON.stringify({ p_secret: secret, p_key: key, p_value: value }),
    });
    if (!r.ok) {
      const t = await r.text();
      return { ok: false, error: `資料庫寫入失敗（${r.status}）${t.slice(0, 120)}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `資料庫連線失敗：${(e as Error).message}` };
  }
}
