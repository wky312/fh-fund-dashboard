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

// 登入失敗限流（單一 server instance 內；搭配每次失敗延遲，足以擋住暴力猜測）
const fails: number[] = [];
export function tooManyFails(now = Date.now()): boolean {
  while (fails.length && now - fails[0] > 10 * 60_000) fails.shift();
  return fails.length >= 8;
}
export const recordFail = (now = Date.now()) => { fails.push(now); };
