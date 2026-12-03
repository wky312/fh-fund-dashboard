/** 合成未來日曆與合成市場（純函式）。
 *  日曆：把過去 H 年的真實營業日整段平移 H 年（保留真實交易日密度與月底分布），第 0 天＝最新淨值日。
 *  市場：期初價格＝最新實際淨值，之後依抽樣報酬逐日複利；不另發配息（報酬用還原淨值＝含息總報酬）。 */
import { makeCalendar, type Calendar } from "../engine/calendar";
import type { FundInfo, Market } from "../engine/market";

export function addYearsIso(iso: string, n: number): string {
  const y = Number(iso.slice(0, 4)) + n;
  const md = iso.slice(5);
  if (md === "02-29") {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return `${y}-02-${leap ? "29" : "28"}`;
  }
  return `${y}-${md}`;
}

/** 未來日曆：[latest, 平移後的過去 H 年營業日…]（升冪、去重） */
export function synthCalendar(realCal: string[], latest: string, years: number): string[] {
  const from = addYearsIso(latest, -years);
  const out = [latest];
  for (const d of realCal) {
    if (d <= from || d > latest) continue;
    const f = addYearsIso(d, years);
    if (f > out[out.length - 1]) out.push(f);
  }
  return out;
}

/** 由每檔基金的日報酬（長度 N−1）建出合成市場；prices 可重用以減少配置 */
export function synthMarket(cal: Calendar, ids: string[], infos: Record<string, FundInfo>, lastN: number[], rets: Float64Array[]): Market {
  const N = cal.d.length;
  const prices: Record<string, Float64Array> = {};
  const fundsById: Record<string, FundInfo> = {};
  ids.forEach((id, f) => {
    const p = new Float64Array(N);
    let v = lastN[f];
    p[0] = v;
    const r = rets[f];
    for (let k = 1; k < N; k++) {
      v *= Math.exp(r[k - 1]);
      p[k] = v;
    }
    prices[id] = p;
    fundsById[id] = { ...infos[id], inception: cal.d[0] };
  });
  return {
    cal,
    fund(id) {
      const f = fundsById[id];
      if (!f) throw new Error(`unknown fund ${id}`);
      return f;
    },
    P(id, k) {
      const a = prices[id];
      if (!a || k < 0) return NaN;
      return k < N ? a[k] : a[N - 1];
    },
    L(id, k) {
      const f = fundsById[id];
      if (!f) throw new Error(`unknown fund ${id}`);
      return this.P(id, f.domestic ? k : Math.max(k - 1, 0));
    },
    div() {
      return 0;
    },
    firstIdx(id) {
      return prices[id] ? 0 : -1;
    },
  };
}

export const synthCal = (d: string[]): Calendar => makeCalendar(d);

/** 月底取樣點（每個月最後一個營業日的索引，含第 0 天與最後一天） */
export function monthEnds(d: string[]): number[] {
  const out = [0];
  for (let k = 1; k < d.length; k++) {
    if (k === d.length - 1 || d[k + 1].slice(0, 7) !== d[k].slice(0, 7)) out.push(k);
  }
  return out;
}
