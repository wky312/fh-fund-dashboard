import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** 後台登入：單一管理密碼（環境變數 ADMIN_PASSWORD）＋簽章 cookie。只能在 server 端使用。 */
export const ADMIN_COOKIE = "fh_admin";
export const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 天

const secret = () => process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
export const adminConfigured = () => !!process.env.ADMIN_PASSWORD;

const sha = (s: string) => createHash("sha256").update(s).digest();
const safeEq = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** 常數時間比對密碼（先各自雜湊成等長，避免長度與逐字比較洩漏資訊） */
export function checkPassword(input: string): boolean {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || !input) return false;
  return safeEq(sha(input), sha(real));
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function makeToken(now = Date.now()): string {
  const exp = Math.floor(now / 1000) + SESSION_SECONDS;
  const payload = `v1.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string | undefined, now = Date.now()): boolean {
  if (!token || !secret()) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const payload = `${parts[0]}.${parts[1]}`;
  if (!safeEq(Buffer.from(parts[2]), Buffer.from(sign(payload)))) return false;
  const exp = Number(parts[1]);
  return Number.isFinite(exp) && exp * 1000 > now;
}

// 登入失敗限流（三層，皆為輔助；真正的防線是夠長的管理密碼）：
//  1) 依「來源」（IP）分開計算：同一來源 10 分鐘內失敗 8 次暫時拒絕——攻擊者只會鎖到自己，不會把管理者鎖在外面。
//  2) 失敗越多次延遲越久（0.8s → 1.6s → … 最多 8s），只拖慢「輸錯」的人，輸對密碼不受影響。
//  3) 全站失敗總量只用來「減速」、不封鎖：短時間內全站失敗過多（例如輪換 IP 猜密碼）時，每次失敗的延遲再加長，輸對密碼的管理者仍可登入。
// 計數存在單一 server instance 的記憶體內；Serverless 多 instance 下無法共享。
const WINDOW_MS = 10 * 60_000;
const MAX_FAILS = 8;
const MAX_KEYS = 5000; // 硬上限：滿了就丟掉最舊的來源，記憶體不會被灌爆
const GLOBAL_SOFT = 20; // 全站 10 分鐘內失敗超過這個數開始額外減速
const MAX_DELAY = 8000;
const fails = new Map<string, number[]>();
let globalFails: number[] = [];

const recent = (key: string, now: number) => {
  const arr = (fails.get(key) ?? []).filter((t) => now - t <= WINDOW_MS);
  if (arr.length) fails.set(key, arr); else fails.delete(key);
  return arr;
};
const recentGlobal = (now: number) => (globalFails = globalFails.filter((t) => now - t <= WINDOW_MS));

export const tooManyFails = (key: string, now = Date.now()): boolean => recent(key, now).length >= MAX_FAILS;
export function recordFail(key: string, now = Date.now()): void {
  const arr = [...recent(key, now), now];
  fails.delete(key); // 先刪再放，讓這個來源排到「最新」
  while (fails.size >= MAX_KEYS) fails.delete(fails.keys().next().value as string);
  fails.set(key, arr);
  recentGlobal(now).push(now);
  if (globalFails.length > 5000) globalFails = globalFails.slice(-5000);
}
export const clearFails = (key: string): void => { fails.delete(key); };
/** 輸錯之後該等多久（毫秒）：來源自己的失敗次數越多越久，再疊加全站失敗過多時的額外減速 */
export function failDelayMs(key: string, now = Date.now()): number {
  const own = 800 * 2 ** Math.max(0, recent(key, now).length - 1);
  const extra = Math.max(0, recentGlobal(now).length - GLOBAL_SOFT) * 200;
  return Math.min(own + extra, MAX_DELAY);
}