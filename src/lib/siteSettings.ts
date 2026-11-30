/** 後台可編輯的站台設定：型別、預設值（來自 src/config）、驗證與清理。純函式，server / client 皆可用。
 *  資料存在 Supabase 的 site_settings(key, value jsonb)；沒設定或讀不到時用 src/config 的預設值，網站照常運作。 */
import featuredDefault from "../config/featured.json";
import portfoliosDefault from "../config/portfolios.json";
import { SITE } from "../config/site";
import type { Target } from "./engine/specs";
import type { Portfolio } from "./portfolios";

export type FeaturedItem = { id: string; tag: string; reason: string };
export type Featured = { theme: string; items: FeaturedItem[] };
export type Contact = { lineUrl: string; openAccountUrl: string; phone: string; email: string };
export type PortfolioList = { items: Portfolio[] };

export type SettingsMap = { featured: Featured; contact: Contact; portfolios: PortfolioList };
export type SettingKey = keyof SettingsMap;
export const SETTING_KEYS: SettingKey[] = ["featured", "contact", "portfolios"];

export const DEFAULT_SETTINGS: SettingsMap = {
  featured: { theme: featuredDefault.theme, items: featuredDefault.items as FeaturedItem[] },
  contact: { ...SITE.contact },
  portfolios: { items: portfoliosDefault.items as Portfolio[] },
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
type Ctx = { fundIds?: Set<string> }; // 有給時會檢查基金代號存在

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

/** 只允許 http(s) 連結（擋 javascript: 之類）；空字串代表「未設定」 */
export function cleanUrl(v: unknown): Result<string> {
  const s = str(v, 1000);
  if (!s) return { ok: true, value: "" };
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
  } catch { return { ok: false, error: `網址格式不正確：${s.slice(0, 40)}（需以 https:// 開頭）` }; }
  return { ok: true, value: s };
}

export function cleanContact(v: unknown): Result<Contact> {
  if (!isObj(v)) return { ok: false, error: "聯絡資訊格式錯誤" };
  const line = cleanUrl(v.lineUrl), open = cleanUrl(v.openAccountUrl);
  if (!line.ok) return line;
  if (!open.ok) return open;
  const phone = str(v.phone, 40), email = str(v.email, 120);
  if (phone && !/^[0-9+\-#*()\s]{5,40}$/.test(phone)) return { ok: false, error: "電話格式不正確" };
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return { ok: false, error: "Email 格式不正確" };
  return { ok: true, value: { lineUrl: line.value, openAccountUrl: open.value, phone, email } };
}

export function cleanFeatured(v: unknown, ctx: Ctx = {}): Result<Featured> {
  if (!isObj(v) || !Array.isArray(v.items)) return { ok: false, error: "推薦基金格式錯誤" };
  const seen = new Set<string>();
  const items: FeaturedItem[] = [];
  for (const it of v.items) {
    if (!isObj(it)) return { ok: false, error: "推薦基金格式錯誤" };
    const id = str(it.id, 20);
    if (!id) return { ok: false, error: "有一筆推薦尚未選擇基金" };
    if (ctx.fundIds && !ctx.fundIds.has(id)) return { ok: false, error: `找不到基金代號 ${id}` };
    if (seen.has(id)) return { ok: false, error: "同一檔基金不能重複推薦" };
    seen.add(id);
    items.push({ id, tag: str(it.tag, 20), reason: str(it.reason, 600) });
  }
  if (items.length > 12) return { ok: false, error: "推薦基金最多 12 檔" };
  return { ok: true, value: { theme: str(v.theme, 40), items } };
}

const cleanDays = (v: unknown): number[] | null => {
  if (!Array.isArray(v) || !v.length || v.length > 31 || !v.every((d) => isInt(d, 1, 31))) return null;
  return [...new Set(v as number[])].sort((a, b) => a - b);
};
const cleanTargets = (v: unknown, ctx: Ctx): Target[] | string => {
  if (!Array.isArray(v) || v.length < 1 || v.length > 5) return "標的需為 1–5 檔";
  const out: Target[] = [];
  for (const t of v) {
    if (!isObj(t)) return "標的格式錯誤";
    const fund = str(t.fund, 20);
    if (!fund || (ctx.fundIds && !ctx.fundIds.has(fund))) return `找不到標的基金 ${fund}`;
    if (!isInt(t.amount, 3000, 100_000_000)) return "標的每次金額需為不低於 3,000 的整數";
    if (t.tp !== null && !isInt(t.tp, 1, 1000)) return "停利點需為不低於 1 的整數（或不停利）";
    out.push({ fund, amount: t.amount as number, tp: (t.tp as number | null) ?? null });
  }
  if (new Set(out.map((t) => t.fund)).size !== out.length) return "標的基金不可重複";
  return out;
};

export function cleanPortfolios(v: unknown, ctx: Ctx = {}): Result<PortfolioList> {
  if (!isObj(v) || !Array.isArray(v.items)) return { ok: false, error: "推薦組合格式錯誤" };
  if (v.items.length > 20) return { ok: false, error: "推薦組合最多 20 組" };
  const ids = new Set<string>();
  const items: Portfolio[] = [];
  for (const [n, p] of v.items.entries()) {
    const at = `第 ${n + 1} 組`;
    if (!isObj(p)) return { ok: false, error: `${at}格式錯誤` };
    const id = str(p.id, 30) || `p${Date.now().toString(36)}${n}`;
    if (ids.has(id)) return { ok: false, error: `${at}代號重複` };
    ids.add(id);
    const base = { id, tag: str(p.tag, 20), name: str(p.name, 60), reason: str(p.reason, 800) };
    if (!base.name) return { ok: false, error: `${at}請填寫名稱` };
    if (!isInt(p.years, 1, 20)) return { ok: false, error: `${at}回測年數需為 1–20 的整數` };
    const days = cleanDays(p.days);
    if (!days) return { ok: false, error: `${at}請至少選一個扣款日（1–31）` };
    if (p.type === "dca") {
      const fund = str(p.fund, 20);
      if (!fund || (ctx.fundIds && !ctx.fundIds.has(fund))) return { ok: false, error: `${at}找不到基金 ${fund}` };
      if (!isInt(p.amount, 3000, 100_000_000) || (p.amount as number) % 1000 !== 0) return { ok: false, error: `${at}每次扣款需為不低於 3,000 的千元整數` };
      items.push({ ...base, type: "dca", fund, amount: p.amount as number, days, years: p.years as number });
    } else if (p.type === "mother-child") {
      const origin = str(p.origin, 20);
      if (!origin || (ctx.fundIds && !ctx.fundIds.has(origin))) return { ok: false, error: `${at}找不到原始基金 ${origin}` };
      if (!isInt(p.initial, 240_000, 1_000_000_000)) return { ok: false, error: `${at}原始基金金額不得低於 240,000` };
      const mode = (["std", "enh", "agg", "custom"] as const).find((m) => m === p.mode);
      if (!mode) return { ok: false, error: `${at}扣款型態錯誤` };
      if (mode === "custom" && !(isInt(p.r, -99, -5))) return { ok: false, error: `${at}自訂型跌幅門檻需為 -5 以下的整數` };
      const targets = cleanTargets(p.targets, ctx);
      if (typeof targets === "string") return { ok: false, error: `${at}：${targets}` };
      if (targets.some((t) => t.fund === origin)) return { ok: false, error: `${at}標的不可與原始基金相同` };
      items.push({ ...base, type: "mother-child", origin, initial: p.initial as number, days, mode, ...(mode === "custom" ? { r: p.r as number } : {}), targets, years: p.years as number });
    } else return { ok: false, error: `${at}類型錯誤` };
  }
  return { ok: true, value: { items } };
}

export function cleanSetting(key: string, v: unknown, ctx: Ctx = {}): Result<SettingsMap[SettingKey]> {
  switch (key) {
    case "featured": return cleanFeatured(v, ctx);
    case "contact": return cleanContact(v);
    case "portfolios": return cleanPortfolios(v, ctx);
    default: return { ok: false, error: "未知的設定項目" };
  }
}
