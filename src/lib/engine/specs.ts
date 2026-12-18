export type LumpSpec = { type: "lump"; id: string; label?: string; start: string; fund: string; amount: number; feePct: number };
export type DcaSpec = { type: "dca"; id: string; label?: string; start: string; fund: string; amount: number; days: number[]; feePct: number;
  double: { r: number } | null; stop: { tp: number; to: string; feePct: number } | null };
export type Target = { fund: string; amount: number; tp: number | null };
export type CompositeSpec = { type: "composite"; id: string; label?: string; start: string; origin: string; initial: number; feePct: number;
  days: number[]; mode: "std" | "enh" | "agg" | "custom"; r?: number; switchFeePct: number; stopFeePct: number; targets: Target[] };
export type MonthlySpec = Omit<CompositeSpec, "type"> & { type: "monthly"; payDay: 1 | 15; firstPay: string /* YYYY-MM */; payAmount: number; multiple: number };
export type ContractSpec = LumpSpec | DcaSpec | CompositeSpec | MonthlySpec;

// ---------------- 組合試算網址編解碼 ----------------
/** sim：未來情境模擬的設定（y＝年數 5/10/20、a＝報酬假設 hist/cons/zero）；有值代表使用者曾執行過，重新整理時自動重跑 */
export type SimParam = { y: 5 | 10 | 20; a: "hist" | "cons" | "zero" };
export type PortfolioState = { end?: string; contracts: ContractSpec[]; sim?: SimParam };
const isSim = (v: unknown): v is SimParam => {
  const s = v as SimParam;
  return !!s && typeof s === "object" && [5, 10, 20].includes(s.y) && ["hist", "cons", "zero"].includes(s.a);
};

const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isDays = (v: unknown): v is number[] => Array.isArray(v) && v.length > 0 && v.every((d) => isNum(d));
const isTarget = (v: unknown): v is Target => {
  const t = v as Target;
  return !!t && isStr(t.fund) && isNum(t.amount) && (t.tp === null || isNum(t.tp));
};

/** 結構檢查：網址是外部輸入，只收欄位型別完全正確的合約（數值是否合規交給 validate） */
function isContract(v: unknown): v is ContractSpec {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  if (!isStr(c.id) || !isStr(c.start) || !isNum(c.feePct)) return false;
  if (c.label !== undefined && !isStr(c.label)) return false;
  switch (c.type) {
    case "lump":
      return isStr(c.fund) && isNum(c.amount);
    case "dca": {
      const d = c.double as { r: unknown } | null, s = c.stop as { tp: unknown; to: unknown; feePct: unknown } | null;
      return isStr(c.fund) && isNum(c.amount) && isDays(c.days)
        && (d === null || (!!d && isNum(d.r))) && (s === null || (!!s && isNum(s.tp) && isStr(s.to) && isNum(s.feePct)));
    }
    case "composite":
    case "monthly": {
      const ok = isStr(c.origin) && isNum(c.initial) && isDays(c.days) && ["std", "enh", "agg", "custom"].includes(c.mode as string)
        && (c.r === undefined || isNum(c.r)) && isNum(c.switchFeePct) && isNum(c.stopFeePct)
        && Array.isArray(c.targets) && c.targets.length <= 5 && c.targets.every(isTarget);
      if (!ok) return false;
      return c.type === "composite" || ((c.payDay === 1 || c.payDay === 15) && isStr(c.firstPay) && isNum(c.payAmount) && isNum(c.multiple));
    }
    default:
      return false;
  }
}

const b64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64 = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

// ---------------- 精簡編碼（縮短分享網址）----------------
// 欄位名縮成一個字母、省略預設值（feePct=0、double/stop/tp=null、依序編號的 id）、日期去掉橫線。
// 解碼時還原成完整結構再走同一套驗證；舊版（欄位全名）網址仍可解。
const KEY: Record<string, string> = {
  type: "t", id: "i", label: "l", start: "s", fund: "f", amount: "a", feePct: "e", days: "d", double: "x", stop: "o",
  origin: "g", initial: "n", mode: "m", switchFeePct: "w", stopFeePct: "q", targets: "T", tp: "p", to: "u",
  payDay: "D", firstPay: "F", payAmount: "y", multiple: "M",
};
const UNKEY = Object.fromEntries(Object.entries(KEY).map(([k, v]) => [v, k]));
const TYPE: Record<string, string> = { lump: "l", dca: "d", composite: "c", monthly: "m" };
const UNTYPE = Object.fromEntries(Object.entries(TYPE).map(([k, v]) => [v, k]));
const ymdShort = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.replaceAll("-", "") : v);
const ymdLong = (v: unknown) => (typeof v === "string" && /^\d{8}$/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}` : v);

/** 物件的欄位名縮寫；預設值（0、null）省略 */
function shrink(o: unknown, idx?: number): unknown {
  if (Array.isArray(o)) return o.map((x) => shrink(x));
  if (!o || typeof o !== "object") return o;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (v === null || ((k === "feePct" || k === "switchFeePct" || k === "stopFeePct") && v === 0)) continue;
    if (k === "id" && idx !== undefined && v === `c${idx + 1}`) continue;
    out[KEY[k] ?? k] = k === "type" ? (TYPE[v as string] ?? v) : k === "start" ? ymdShort(v) : shrink(v);
  }
  return out;
}
function grow(o: unknown, idx?: number): unknown {
  if (Array.isArray(o)) return o.map((x) => grow(x));
  if (!o || typeof o !== "object") return o;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    const key = UNKEY[k] ?? k;
    out[key] = key === "type" ? (UNTYPE[v as string] ?? v) : key === "start" ? ymdLong(v) : grow(v);
  }
  if (idx !== undefined) {
    if (out.id === undefined) out.id = `c${idx + 1}`;
    if (out.feePct === undefined) out.feePct = 0;
    if (out.type === "dca") { if (out.double === undefined) out.double = null; if (out.stop === undefined) out.stop = null; }
    if (out.type === "composite" || out.type === "monthly") {
      if (out.switchFeePct === undefined) out.switchFeePct = 0;
      if (out.stopFeePct === undefined) out.stopFeePct = 0;
      if (Array.isArray(out.targets)) out.targets = out.targets.map((t) => (t && typeof t === "object" && (t as Target).tp === undefined ? { ...(t as object), tp: null } : t));
    }
  }
  return out;
}

/** JSON → base64url，用於網址 `?p=`（精簡欄位名） */
export function encodePortfolio(p: PortfolioState): string {
  const o: Record<string, unknown> = { c: p.contracts.map((c, i) => shrink(c, i)) };
  if (p.end !== undefined) o.E = ymdShort(p.end);
  if (p.sim) o.S = p.sim;
  return b64(JSON.stringify(o));
}

/** 壞字串或結構不符一律回 null，不丟例外 */
export function decodePortfolio(s: string): PortfolioState | null {
  try {
    let j = JSON.parse(unb64(s)) as { end?: unknown; contracts?: unknown; c?: unknown; E?: unknown; S?: unknown; sim?: unknown };
    if (j && typeof j === "object" && j.contracts === undefined && Array.isArray(j.c)) {
      const c = j.c; // 精簡格式 → 還原成完整欄位名，其餘驗證與舊版相同
      j = { contracts: c.map((x, i) => grow(x, i)), end: j.E === undefined ? undefined : ymdLong(j.E), sim: j.S };
    }
    if (!j || typeof j !== "object" || !Array.isArray(j.contracts) || !j.contracts.every(isContract)) return null;
    if (j.end !== undefined && !isStr(j.end)) return null;
    const ids = j.contracts.map((c) => c.id);
    if (new Set(ids).size !== ids.length) return null;
    const out: PortfolioState = j.end === undefined ? { contracts: j.contracts } : { end: j.end, contracts: j.contracts };
    // sim 欄位格式不符時只略過該欄位，不讓整個組合失效（舊網址沒有這個欄位）
    const sim = (j as { sim?: unknown }).sim;
    if (isSim(sim)) out.sim = { y: sim.y, a: sim.a };
    return out;
  } catch {
    return null;
  }
}
