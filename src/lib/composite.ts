/** 複合投資法（F5）共用：網址參數 ⇄ 設定、設定 → 引擎 spec、對照線、停利紀錄。
 *  /calc/mother-child 與 /portfolios 都用這裡，數字才會一致。純函式，server / client 皆可用。 */
import type { Txn } from "./engine/ledger";
import type { Market } from "./engine/market";
import { simulate, type SimResult } from "./engine/simulate";
import type { CompositeSpec, LumpSpec, Target } from "./engine/specs";

/** 停利轉申購手續費率預設值（%）：複合投資法、定期定額的停利轉申購共用 */
export const DEFAULT_STOP_FEE = 0.6;

export type CompositeCfg = {
  origin: string; initial: number; days: number[]; mode: CompositeSpec["mode"]; r?: number;
  feePct: number; switchFeePct: number; stopFeePct: number; targets: Target[];
};

export const MODES: { id: CompositeSpec["mode"]; label: string; desc: string }[] = [
  { id: "std", label: "標準型", desc: "每次固定金額轉入" },
  { id: "enh", label: "加強型", desc: "標的淨值低於平均成本時轉入 2 倍（手續費 8 折）" },
  { id: "agg", label: "積極型", desc: "低於平均成本 2 倍（8 折）、低於 8 成 3 倍（6 折）" },
  { id: "custom", label: "自訂型", desc: "淨值較平均成本跌幅達自訂門檻時轉入 2 倍（8 折）" },
];

export function specFromCfg(cfg: CompositeCfg, start: string, id = "composite"): CompositeSpec {
  return {
    type: "composite", id, start, origin: cfg.origin, initial: cfg.initial, feePct: cfg.feePct, days: cfg.days,
    mode: cfg.mode, ...(cfg.mode === "custom" ? { r: cfg.r } : {}),
    switchFeePct: cfg.switchFeePct, stopFeePct: cfg.stopFeePct, targets: cfg.targets,
  };
}

/** 所有涉及基金「都有淨值且已成立」的最早日期（試算起日不得早於此） */
export function startFloor(market: Market, ids: string[]): string {
  let f = "";
  for (const id of ids) {
    const info = market.fund(id);
    const k = market.firstIdx(id);
    const d = k >= 0 ? market.cal.d[k] : info.inception;
    f = [f, info.inception, d].reduce((a, b) => (a > b ? a : b));
  }
  return f;
}

export const addYears = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
};

export type Comparison = { key: "noStop" | "origin" | "first"; label: string; res: SimResult; stat: SimResult["stats"][string] };

export type CompositeRun = { spec: CompositeSpec; res: SimResult; comps: Comparison[] };

/** 主合約＋三條對照線（同一引擎）：不停利、原始基金單筆、第一檔標的單筆 */
export function runComposite(market: Market, cfg: CompositeCfg, start: string, end: string): CompositeRun {
  const spec = specFromCfg(cfg, start);
  const res = simulate([spec], end, market);
  const comps: Comparison[] = [];
  const push = (key: Comparison["key"], label: string, r: SimResult, sid: string) => comps.push({ key, label, res: r, stat: r.stats[sid] });
  if (cfg.targets.some((t) => t.tp !== null)) {
    const ns = { ...spec, id: "nostop", targets: cfg.targets.map((t) => ({ ...t, tp: null })) };
    push("noStop", "同樣轉入、不停利", simulate([ns], end, market), "nostop");
  }
  const lump = (id: string, fund: string): LumpSpec => ({ type: "lump", id, start, fund, amount: cfg.initial, feePct: cfg.feePct });
  push("origin", "原始基金單筆持有", simulate([lump("origin", cfg.origin)], end, market), "origin");
  push("first", "第一檔標的單筆持有", simulate([lump("first", cfg.targets[0].fund)], end, market), "first");
  return { spec, res, comps };
}

/** 對照線對齊主合約的日期軸 */
export function alignLine(x: string[], c: Comparison): (number | null)[] {
  const m = new Map(c.res.x.map((d, i) => [d, c.res.total[i]]));
  return x.map((d) => m.get(d) ?? null);
}

export type StopRecord = { date: string; fund: string; cost: number; proceeds: number; gainPct: number; held: number };
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

/** 由交易明細推出停利紀錄：成本＝該標的本輪「轉申購入帳」金額合計（不含手續費），價金＝買回價款 R */
export function stopRecords(txns: Txn[], origin: string): StopRecord[] {
  const round = new Map<string, { cost: number; first: string }>();
  const out: StopRecord[] = [];
  for (const t of txns) {
    if (t.tag === "settle" && t.fund !== origin) {
      const r = round.get(t.fund) ?? { cost: 0, first: t.date };
      r.cost += t.amount;
      round.set(t.fund, r);
    } else if (t.tag === "stop") {
      const r = round.get(t.fund);
      if (!r) continue;
      out.push({ date: t.date, fund: t.fund, cost: r.cost, proceeds: t.amount, gainPct: r.cost > 0 ? (t.amount / r.cost - 1) * 100 : 0, held: dayDiff(r.first, t.date) });
      round.delete(t.fund);
    }
  }
  return out;
}

// ---------------- 網址參數 ----------------
const num = (v: string | null, d: number) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d);

export function parseTargets(t: string | null): Target[] | null {
  if (!t) return null;
  const out: Target[] = [];
  for (const part of t.split("|")) {
    const [fund, amount, tp] = part.split(":");
    if (!fund) continue;
    const a = Number(amount);
    out.push({ fund, amount: Number.isFinite(a) && a > 0 ? a : 10000, tp: tp === "none" || tp == null || tp === "" ? null : Number.isFinite(Number(tp)) ? Number(tp) : null });
  }
  return out.length ? out.slice(0, 5) : null;
}

export type ParsedParams = { cfg: Omit<CompositeCfg, "origin"> & { origin: string | null }; years: number | null };

/** 解析網址（新舊並存）。fund id 是否存在由頁面再驗；舊參數 child/per/tp 視為第一檔標的 */
export function parseCompositeParams(get: (k: string) => string | null, parseDays: (v: string | null) => number[] | null): ParsedParams {
  const tpRaw = get("tp");
  const legacyTp = tpRaw === "none" ? null : Number(tpRaw) > 0 ? Number(tpRaw) : 15;
  const targets = parseTargets(get("t")) ?? [{ fund: get("child") ?? "03", amount: num(get("per"), 10000), tp: legacyTp }];
  const mode = (["std", "enh", "agg", "custom"] as const).find((m) => m === get("mode")) ?? "std";
  return {
    cfg: {
      origin: get("origin") ?? get("mother"), initial: num(get("initial"), 1_000_000), days: parseDays(get("days")) ?? [6],
      mode, r: mode === "custom" ? num(get("r"), -10) : undefined,
      feePct: num(get("fee"), 0), switchFeePct: num(get("sfee"), 0), stopFeePct: num(get("tfee"), DEFAULT_STOP_FEE), targets,
    },
    years: Number(get("years")) > 0 ? Number(get("years")) : null,
  };
}

export function toQuery(cfg: CompositeCfg, years: number): URLSearchParams {
  const q = new URLSearchParams({
    origin: cfg.origin, initial: String(cfg.initial), days: cfg.days.join(","),
    t: cfg.targets.map((t) => `${t.fund}:${t.amount}:${t.tp == null ? "none" : t.tp}`).join("|"), mode: cfg.mode, years: String(years),
  });
  if (cfg.mode === "custom" && cfg.r != null) q.set("r", String(cfg.r));
  if (cfg.feePct) q.set("fee", String(cfg.feePct));
  if (cfg.switchFeePct) q.set("sfee", String(cfg.switchFeePct));
  if (cfg.stopFeePct !== DEFAULT_STOP_FEE) q.set("tfee", String(cfg.stopFeePct)); // 與預設不同（含 0）才寫進網址
  return q;
}

/** 試算區間：起日夾到所有基金資料起點、迄日夾到最早的最新淨值日（試算頁與推薦組合共用） */
export function resolveWindow(market: Market, ids: string[], start: string, end: string, lastDate: string): { startEff: string; endEff: string } {
  const floor = startFloor(market, ids);
  return { startEff: start < floor ? floor : start, endEff: end > lastDate ? lastDate : end };
}

/** 推薦組合摘要：回看 years 年到最新淨值日，與試算頁以同樣流程產生 spec 並模擬；驗證不過回 null */
export function portfolioRun(
  market: Market, cfg: CompositeCfg, years: number, latestAsof: string, asofOf: (id: string) => string,
  validateFn: (spec: CompositeSpec, m: Market, end: string) => string[],
): CompositeRun | null {
  const ids = [cfg.origin, ...cfg.targets.map((t) => t.fund)];
  const lastDate = ids.map(asofOf).reduce((a, b) => (a < b ? a : b));
  const { startEff, endEff } = resolveWindow(market, ids, addYears(latestAsof, -years), latestAsof, lastDate);
  if (validateFn(specFromCfg(cfg, startEff), market, endEff).length) return null;
  return runComposite(market, cfg, startEff, endEff);
}
