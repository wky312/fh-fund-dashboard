/** 歷史事件回測（純函式；相對路徑 import，vitest 無 `@/` alias）。
 *  對每個事件：把組合內所有合約改為同一天（事件高點）起算，用真實淨值逐日模擬，算最深帳面虧損、回本時間等。
 *  只用基金真實歷史：事件當時尚未成立的基金 → 該事件「無資料」，並建議有資料的同類型基金。 */
import { entryById, HORIZONS, type EntryOption, type MarketEvent } from "../../config/events";
import type { Market } from "../engine/market";
import { simulate, type SimResult } from "../engine/simulate";
import type { ContractSpec } from "../engine/specs";
import { maxDrawdown, xirr } from "../engine/stats";
import { validate } from "../engine/validate";
import { defaultFirstPay, MM_FUND } from "../monthly";
import { buildPools, fundsOf, type Pools, type PoolFund } from "../portfolioPools";

/** 事件分析需要的基金欄位 */
export type FundLite = PoolFund & { short: string; group?: string; navStart?: string; last?: string };

const DAY = 86400000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const ms = (s: string) => Date.parse(`${s}T00:00:00Z`);
export const addDays = (s: string, n: number) => iso(ms(s) + n * DAY);
export function addMonths(s: string, n: number): string {
  const d = new Date(`${s}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + (Number(b.slice(5, 7)) - Number(a.slice(5, 7)));

export type EventWindow = { start: string; end: string; searchEnd: string; ongoing: boolean };

/** 進場日：事件高點（可由 ev.start 覆寫）往前推 N 個月；事後對照（hindsight）則為低點日 */
export function entryDate(ev: MarketEvent, entry: EntryOption = entryById("peak")): string {
  if (entry.hindsight) return ev.trough;
  return addMonths(ev.start ?? ev.peak, -entry.monthsBefore);
}

/** 投入日＝進場日；「期末」＝低點後 24 個月；回本與各期間報酬一路找到最新淨值日（searchEnd＝latest）。進行中的事件觀察到 latest。 */
export function eventWindow(ev: MarketEvent, latest: string, entry: EntryOption = entryById("peak")): EventWindow {
  const clamp = (d: string) => (d > latest ? latest : d);
  const ongoing = ev.status === "ongoing";
  const start = entryDate(ev, entry);
  if (ongoing) return { start, end: latest, searchEnd: latest, ongoing };
  return { start, end: clamp(ev.end ?? addMonths(ev.trough, 24)), searchEnd: latest, ongoing };
}

/** 所有合約改在同一天開始；月月領保持「開始日到首次領回」的間隔，若不足 30 天則用預設首次領回月 */
export function shiftSpecs(contracts: ContractSpec[], start: string): ContractSpec[] {
  return contracts.map((c) => {
    if (c.type !== "monthly") return { ...c, start };
    const gap = Math.max(0, monthsBetween(c.start.slice(0, 7), c.firstPay));
    let fp = addMonths(`${start.slice(0, 7)}-01`, gap).slice(0, 7);
    if (`${fp}-${String(c.payDay).padStart(2, "0")}` < addDays(start, 30)) fp = defaultFirstPay(start, c.payDay);
    return { ...c, start, firstPay: fp };
  });
}

// ---------------- 資料涵蓋與替代基金 ----------------
export type Role = "single" | "dca" | "stop" | "origin" | "stock" | "mm";
export type MissingFund = { id: string; short: string; navStart: string; role: Role };

function rolesOf(contracts: ContractSpec[]): Map<string, Role> {
  const m = new Map<string, Role>();
  const put = (id: string, r: Role) => { if (!m.has(id)) m.set(id, r); };
  for (const c of contracts) {
    if (c.type === "lump") put(c.fund, "single");
    else if (c.type === "dca") { put(c.fund, "dca"); if (c.stop) put(c.stop.to, "stop"); }
    else { put(c.origin, "origin"); c.targets.forEach((t) => put(t.fund, "stock")); if (c.type === "monthly") put(MM_FUND, "mm"); }
  }
  return m;
}

/** 事件起點時尚無淨值的基金（以首筆淨值日 navStart 判斷，不是成立日）；navStart 未知視為有資料 */
export function coverage(start: string, contracts: ContractSpec[], funds: Record<string, FundLite>): { ok: boolean; missing: MissingFund[] } {
  const missing: MissingFund[] = [];
  for (const [id, role] of rolesOf(contracts)) {
    const f = funds[id];
    if (f?.navStart && f.navStart > start) missing.push({ id, short: f.short, navStart: f.navStart, role });
  }
  return { ok: missing.length === 0, missing };
}

const poolOf = (p: Pools<FundLite>, role: Role): FundLite[] => ({ single: p.all, dca: p.dca, stop: p.stop, origin: p.origins, stock: p.stocks, mm: [] }[role]);

/** 缺資料基金的替代建議：同角色資格池、事件起點已有淨值、同群組優先再同類型，最多 3 檔（僅供比較，非推薦） */
export function replacements(missing: MissingFund, start: string, funds: Record<string, FundLite>, used: string[] = []): FundLite[] {
  const me = funds[missing.id];
  if (!me) return [];
  const pools = buildPools(Object.values(funds));
  return poolOf(pools, missing.role)
    .filter((f) => f.id !== missing.id && !used.includes(f.id) && f.navStart != null && f.navStart <= start)
    .sort((a, b) => {
      const sa = (a.group === me.group ? 0 : 1) + (a.kind === me.kind ? 0 : 2);
      const sb = (b.group === me.group ? 0 : 1) + (b.kind === me.kind ? 0 : 2);
      return sa - sb || a.short.localeCompare(b.short, "zh-Hant");
    })
    .slice(0, 3);
}

/** 此事件起點已有淨值的基金（新臺幣、可試算者），依類型分組 */
export function coverageByKind(start: string, funds: Record<string, FundLite>): Record<string, FundLite[]> {
  const out: Record<string, FundLite[]> = {};
  for (const f of buildPools(Object.values(funds)).all) {
    if (f.navStart != null && f.navStart <= start && f.settle_days != null) (out[f.kind] ??= []).push(f);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (a.navStart! < b.navStart! ? -1 : 1));
  return out;
}

// ---------------- 事件指標 ----------------
export type EventMetrics = {
  invested: number;
  worst: number; // 最深帳面報酬（%，負數＝虧損）
  worstDate: string;
  worstGain: number; // 最深點當天的帳面損益（元，負數＝虧損金額）
  investedAtWorst: number; // 最深點當天的累積投入（元）；定期定額／複合投資法會隨扣款逐月增加
  atTrough: number | null; // 低點日的帳面報酬（%）
  endRet: number | null; // 觀察期末帳面報酬（%）；進行中事件為 null
  nowRet: number | null; // 進行中事件：截至最新的帳面報酬（%）
  mdd: number; // 事件期間（投入日到低點後 6 個月）的最大回檔（%，正數；含已領回）
  recovered: boolean;
  recoverMonths: number | null; // 自投入日起幾個月回到本金
  recoverDate: string | null;
  recoverFromTroughMonths: number | null; // 自最深點起幾個月回到本金
  peakRecoverDate: string | null; // 回到「事件前高點當天的帳面報酬」的日期（早進場者已有獲利，與回到本金不同）；進場晚於高點則為 null
  peakRecoverMonths: number | null; // 自投入日起
  peakToTroughMonths: number; // 事件高點到低點幾個月
  horizons: Horizon[];
  sinceEntry: SinceEntry | null; // 進場後至今
};
export type Horizon = { months: number; label: string; ret: number | null; gain: number | null; invested: number | null; date: string | null; irr?: number | null };
/** 進場後「至今」（模擬到最新淨值日）：報酬、年化 IRR、已過幾個月 */
export type SinceEntry = { months: number; date: string; ret: number; irr: number | null };

/** 從進場日 k0 到 k 的年化 IRR（%）；投入依累積投入的增減推出現金流，期末價值＝市值＋已領回。不滿 1 年的年化沒意義 → null */
export function irrBetween(x: string[], line: number[], inv: number[], k0: number, k: number): number | null {
  if (monthsBetween(x[k0], x[k]) < 12) return null;
  const cfs: { date: string; v: number }[] = [];
  let prev = 0;
  for (let i = k0; i <= k; i++) {
    const d = inv[i] - prev;
    if (Math.abs(d) > 1e-9) cfs.push({ date: x[i], v: -d });
    prev = inv[i];
  }
  cfs.push({ date: x[k], v: line[k] });
  const r = xirr(cfs);
  return r == null ? null : r * 100;
}

/** 進場後固定期間的帳面報酬；超過資料最後一日者為 null */
export function horizonReturns(x: string[], line: number[], inv: number[], k0: number): Horizon[] {
  const last = x[x.length - 1];
  return HORIZONS.map((h) => {
    const t = addMonths(x[k0], h.months);
    if (t > last) return { months: h.months, label: h.label, ret: null, gain: null, invested: null, date: null };
    let k = k0;
    for (let i = k0; i < x.length && x[i] <= t; i++) k = i;
    return { months: h.months, label: h.label, ret: (line[k] / inv[k] - 1) * 100, gain: line[k] - inv[k], invested: inv[k], date: x[k], irr: irrBetween(x, line, inv, k0, k) };
  });
}

type Line = { x: string[]; line: number[]; inv: number[] };

/** 以 total+received 對 invested 算指標；series 為觀察期內的簡化走勢（供小圖） */
export function eventMetrics(res: Line, ev: MarketEvent, win: EventWindow): { metrics: EventMetrics | null; series: { x: string[]; line: number[]; inv: number[] } | null } {
  const { x, line, inv } = res;
  const k0 = x.findIndex((d, i) => d >= win.start && inv[i] > 0);
  if (k0 < 0) return { metrics: null, series: null };
  let kEnd = -1;
  for (let i = x.length - 1; i >= k0; i--) if (x[i] <= win.end) { kEnd = i; break; }
  if (kEnd < k0) return { metrics: null, series: null };
  const ret = (i: number) => (line[i] / inv[i] - 1) * 100;
  // 「最深虧損／最大回檔」只看事件自己的期間（投入日到低點後 6 個月），避免把之後另一次下跌（例如 2018 事件之後的 2020 疫情）算成這個事件；
  // 回本與期末則往後看完整觀察期。
  const pEnd = addMonths(ev.trough, 6);
  let kP = k0;
  for (let i = k0; i <= kEnd; i++) if (x[i] <= pEnd) kP = i;
  let kWorst = k0;
  for (let i = k0; i <= kP; i++) if (ret(i) < ret(kWorst)) kWorst = i;
  let kT = k0;
  for (let i = k0; i <= kP; i++) if (x[i] <= ev.trough) kT = i;
  let kRec = -1;
  for (let i = kWorst + 1; i < x.length; i++) if (line[i] >= inv[i]) { kRec = i; break; }
  // 回到事件前高點（高點當天的帳面報酬）：只在進場早於高點時有意義
  let kPeak = -1;
  for (let i = k0; i < x.length && x[i] <= ev.peak; i++) kPeak = i;
  let peakRecoverDate: string | null = null;
  let peakRecoverMonths: number | null = null;
  if (kPeak >= 0 && x[k0] < ev.peak) {
    let kLow = kPeak;
    for (let i = kPeak; i <= kP; i++) if (ret(i) < ret(kLow)) kLow = i;
    if (kLow === kPeak) {
      peakRecoverDate = x[kPeak]; peakRecoverMonths = monthsBetween(x[k0], x[kPeak]);
    } else {
      for (let i = kLow + 1; i < x.length; i++) {
        if (ret(i) >= ret(kPeak)) { peakRecoverDate = x[i]; peakRecoverMonths = monthsBetween(x[k0], x[i]); break; }
      }
    }
  }
  const worstNeg = ret(kWorst) < 0;
  const metrics: EventMetrics = {
    invested: inv[kEnd], worst: ret(kWorst), worstDate: x[kWorst], worstGain: line[kWorst] - inv[kWorst], investedAtWorst: inv[kWorst],
    atTrough: ev.trough >= x[k0] ? ret(kT) : null,
    endRet: win.ongoing ? null : ret(kEnd), nowRet: win.ongoing ? ret(kEnd) : null,
    mdd: maxDrawdown(line.slice(k0, kP + 1)),
    recovered: worstNeg ? kRec >= 0 : true,
    recoverMonths: !worstNeg ? 0 : kRec >= 0 ? monthsBetween(x[k0], x[kRec]) : null,
    recoverDate: !worstNeg ? x[k0] : kRec >= 0 ? x[kRec] : null,
    recoverFromTroughMonths: !worstNeg ? 0 : kRec >= 0 ? monthsBetween(x[kWorst], x[kRec]) : null,
    peakRecoverDate, peakRecoverMonths,
    peakToTroughMonths: monthsBetween(ev.peak, ev.trough),
    horizons: horizonReturns(x, line, inv, k0),
    sinceEntry: x.length - 1 > k0 && inv[x.length - 1] > 0
      ? { months: monthsBetween(x[k0], x[x.length - 1]), date: x[x.length - 1], ret: ret(x.length - 1), irr: irrBetween(x, line, inv, k0, x.length - 1) }
      : null,
  };
  const step = Math.max(1, Math.ceil((kEnd - k0 + 1) / 120));
  const ks: number[] = [];
  for (let i = k0; i <= kEnd; i += step) ks.push(i);
  if (ks[ks.length - 1] !== kEnd) ks.push(kEnd);
  return { metrics, series: { x: ks.map((i) => x[i]), line: ks.map((i) => line[i]), inv: ks.map((i) => inv[i]) } };
}

// ---------------- 單一事件 ----------------
export type EventResult = {
  ev: MarketEvent;
  win: EventWindow;
  entry: EntryOption;
  status: "ok" | "nodata" | "invalid";
  reasons: string[];
  missing: MissingFund[];
  suggest: Record<string, FundLite[]>; // 缺資料基金 id → 替代基金
  metrics: EventMetrics | null;
  series: { x: string[]; line: number[]; inv: number[] } | null;
  sim?: { res: SimResult; specs: ContractSpec[] }; // 只有 keep:true 才保留完整試算結果（詳細頁用）
};

/** 先檢查資料涵蓋與 validate，通過才 simulate（無效 spec 進 simulate 會算出 NaN） */
export function runEvent(a: {
  market: Market; contracts: ContractSpec[]; ev: MarketEvent; latest: string; funds: Record<string, FundLite>; entry?: EntryOption; keep?: boolean;
}): EventResult {
  const entry = a.entry ?? entryById("peak");
  const win = eventWindow(a.ev, a.latest, entry);
  const base = { ev: a.ev, win, entry, reasons: [] as string[], missing: [] as MissingFund[], suggest: {} as Record<string, FundLite[]>, metrics: null, series: null };
  const used = [...new Set(a.contracts.flatMap(fundsOf))];
  const lastDate = used.map((id) => a.funds[id]?.last ?? a.latest).reduce((p, q) => (p < q ? p : q), a.latest);
  const end = win.searchEnd > lastDate ? lastDate : win.searchEnd;
  if (win.start > lastDate) return { ...base, status: "nodata", reasons: ["事件發生時間晚於淨值資料"] };
  const cov = coverage(win.start, a.contracts, a.funds);
  if (!cov.ok) {
    const suggest = Object.fromEntries(cov.missing.map((m) => [m.id, replacements(m, win.start, a.funds, used)]));
    return { ...base, status: "nodata", missing: cov.missing, suggest };
  }
  const specs = shiftSpecs(a.contracts, win.start);
  const errs = [...new Set(specs.flatMap((c) => validate(c, a.market, end)))];
  if (errs.length) return { ...base, status: "invalid", reasons: errs };
  let res;
  try { res = simulate(specs, end, a.market); } catch { return { ...base, status: "invalid", reasons: ["試算失敗"] }; }
  const line = res.total.map((v, i) => v + res.received[i]);
  const { metrics, series } = eventMetrics({ x: res.x, line, inv: res.invested }, a.ev, { ...win, end: win.end > end ? end : win.end });
  if (!metrics) return { ...base, status: "invalid", reasons: ["此區間沒有可模擬的交易日"] };
  return { ...base, status: "ok", metrics, series, ...(a.keep ? { sim: { res, specs } } : {}) };
}

/** 對一組事件跑完（只含 show 的事件） */
export function runEvents(a: { market: Market; contracts: ContractSpec[]; events: MarketEvent[]; latest: string; funds: Record<string, FundLite>; entry?: EntryOption }): EventResult[] {
  return a.events.filter((e) => e.show).map((ev) => runEvent({ market: a.market, contracts: a.contracts, ev, latest: a.latest, funds: a.funds, entry: a.entry }));
}
