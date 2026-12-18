import fs from "node:fs";
import path from "node:path";
import { makeCalendar } from "./engine/calendar";
import { makeMarket, toFundInfo, type FundInfo, type Market } from "./engine/market";
import type { FundsFile, Group, Holdings, Metrics, NavSeries, Row, Scale } from "./types";

const PUB = path.join(process.cwd(), "public/data");
const readJson = <T,>(p: string): T => JSON.parse(fs.readFileSync(p, "utf-8")) as T;

export function loadAll() {
  const f = readJson<FundsFile>(path.join(PUB, "funds.json"));
  let scale: Record<string, Scale> = {};
  try { scale = readJson<{ funds: Record<string, Scale> }>(path.join(PUB, "scale_sitca.json")).funds; } catch {}
  const rows: Row[] = [];
  f.universe.groups.forEach((g: Group, gi: number) => {
    for (const id of g.funds) {
      const meta = f.universe.funds[id]; const m = f.metrics[id];
      if (!meta || !m) continue;
      rows.push({ id, name: meta.name, short: meta.short, code: meta.code, rr: meta.rr, ccy: meta.ccy,
        kind: meta.kind, isEtf: meta.url_kind === "etf",
        section: g.section, group: g.label, groupIdx: gi, m, scale: scale[id] ?? null });
    }
  });
  return { generatedAt: f.generated_at, groups: f.universe.groups, funds: f.universe.funds, metrics: f.metrics, rows,
    latestAsof: rows.map((r) => r.m.asof).sort().at(-1) ?? "" };
}

/** 基準指數（scripts/fetch_benchmarks.py 產生）；檔案不存在時回空物件 */
export type BenchItem = { id: string; name: string; m: Metrics };
export function loadBenchmarks(): Record<string, BenchItem> {
  try { return readJson<{ items: Record<string, BenchItem> }>(path.join(PUB, "benchmarks.json")).items; } catch { return {}; }
}

/** 各基金首筆／最後一筆淨值日（scripts/update_funds.py 產生）；檔案不存在時回空物件 */
export type NavIndex = Record<string, { first: string; last: string }>;
export function loadNavIndex(): NavIndex {
  try { return readJson<NavIndex>(path.join(PUB, "nav_index.json")); } catch { return {}; }
}

/** 基準指數日線（scripts/fetch_benchmarks.py 產生，格式同 NavSeries；檔案不存在回 null） */
export function loadBenchSeries(id: string): NavSeries | null {
  try { return readJson<NavSeries>(path.join(PUB, "bench", `${id}.json`)); } catch { return null; }
}

/** 前十大持股與區域／產業配置；貨幣型或尚未抓到時回 null */
export function loadHoldings(id: string): Holdings | null {
  try { return readJson<Holdings>(path.join(PUB, "holdings", `${id}.json`)); } catch { return null; }
}

export function loadNav(id: string): NavSeries {
  return readJson<NavSeries>(path.join(PUB, "nav", `${id}.json`));
}

let calCache: ReturnType<typeof makeCalendar> | null = null;
let infoCache: Record<string, FundInfo> | null = null;

/** server 端：用磁碟上的日曆與淨值建立引擎 Market（僅載入 ids 的淨值）。 */
export function marketFromDisk(ids: string[]): Market {
  calCache ??= makeCalendar(readJson<{ d: string[] }>(path.join(PUB, "calendar.json")).d);
  if (!infoCache) {
    const f = readJson<FundsFile>(path.join(PUB, "funds.json"));
    infoCache = {};
    for (const meta of Object.values(f.universe.funds)) {
      const i = toFundInfo(meta);
      if (i) infoCache[meta.id] = i;
    }
  }
  const navs: Record<string, NavSeries> = {};
  for (const id of new Set(ids)) navs[id] = loadNav(id);
  return makeMarket(calCache, infoCache, navs);
}
