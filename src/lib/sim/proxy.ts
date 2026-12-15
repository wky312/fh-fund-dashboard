/** 指數推估歷史（`public/data/proxy/`，由 scripts/build_proxy.py 產生）接到實際淨值之前。
 *  只給未來情境模擬抽樣用：提供漲跌型態，平均報酬仍只看實際淨值（見 buildReturns 的 actualStart）。 */
import type { NavSeries } from "../types";

/** d：推估期間日期，末筆＝首筆實際淨值日；r[k]＝d[k] → d[k+1] 的日對數報酬 */
export type ProxySeries = { d: string[]; r: number[] };
export type ProxyIndex = Record<string, { from: string; until: string }>;

export function withProxy(navs: Record<string, NavSeries>, proxies: Record<string, ProxySeries>): { navs: Record<string, NavSeries>; actualStart: Record<string, string> } {
  const out = { ...navs };
  const actualStart: Record<string, string> = {};
  for (const [id, p] of Object.entries(proxies)) {
    const s = navs[id];
    // 推估資料須剛好接在首筆淨值日，否則（資料改版未重產）不使用
    if (!s || p.d.length < 2 || p.r.length !== p.d.length - 1 || p.d[p.d.length - 1] !== s.d[0]) continue;
    const n = p.d.length - 1;
    const i = new Array<number>(n);
    let v = s.i[0];
    for (let k = n - 1; k >= 0; k--) {
      v /= Math.exp(p.r[k]);
      i[k] = v;
    }
    // 推估段的 n 只是佔位（模擬期初價格取最新實際淨值）
    out[id] = { ...s, d: [...p.d.slice(0, n), ...s.d], i: [...i, ...s.i], n: [...i, ...s.n] };
    actualStart[id] = s.d[0];
  }
  return { navs: out, actualStart };
}
