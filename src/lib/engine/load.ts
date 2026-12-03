"use client";

import { useEffect, useState } from "react";
import type { NavSeries } from "../types";
import { makeCalendar, type Calendar } from "./calendar";
import { makeMarket, toFundInfo, type FundInfo, type FundMetaLite, type Market } from "./market";

// module 層快取：同一個 session 內每個檔案只抓一次
let calP: Promise<Calendar> | null = null;
const navP = new Map<string, Promise<NavSeries>>();

function getJson<T>(url: string): Promise<T> {
  return fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.json() as Promise<T>;
  });
}
const loadCal = () => (calP ??= getJson<{ d: string[] }>("/data/calendar.json").then((j) => makeCalendar(j.d)));
function loadNavCached(id: string): Promise<NavSeries> {
  let p = navP.get(id);
  if (!p) {
    p = getJson<NavSeries>(`/data/nav/${id}.json`);
    p.catch(() => navP.delete(id)); // 失敗不快取，下次可重試
    navP.set(id, p);
  }
  return p;
}

/** client 端：載入日曆與指定基金淨值，組成引擎 Market。funds 來自 server props。 */
export function useMarket(
  fundIds: string[],
  funds: Record<string, FundMetaLite>,
): { market: Market | null; error: string | null } {
  const key = [...new Set(fundIds)].sort().join(",");
  const [state, setState] = useState<{ key: string; market: Market | null; error: string | null }>({ key: "", market: null, error: null });
  useEffect(() => {
    let live = true;
    const ids = key ? key.split(",") : [];
    Promise.all([loadCal(), ...ids.map(loadNavCached)])
      .then(([cal, ...series]) => {
        const infos: Record<string, FundInfo> = {};
        for (const m of Object.values(funds)) {
          const i = toFundInfo(m);
          if (i) infos[m.id] = i;
        }
        const navs: Record<string, NavSeries> = {};
        ids.forEach((id, j) => { navs[id] = series[j] as NavSeries; });
        if (live) setState({ key, market: makeMarket(cal as Calendar, infos, navs), error: null });
      })
      .catch(() => { if (live) setState({ key, market: null, error: "淨值資料載入失敗，請重新整理。" }); });
    return () => { live = false; };
  }, [key, funds]);
  return state.key === key ? { market: state.market, error: state.error } : { market: null, error: null };
}

/** client 端：原始日曆與淨值序列（未來情境模擬要用還原淨值 `i`），與 useMarket 共用快取 */
export async function loadRaw(ids: string[]): Promise<{ cal: string[]; navs: Record<string, NavSeries> }> {
  const uniq = [...new Set(ids)];
  const [cal, ...series] = await Promise.all([loadCal(), ...uniq.map(loadNavCached)]);
  const navs: Record<string, NavSeries> = {};
  uniq.forEach((id, j) => { navs[id] = series[j] as NavSeries; });
  return { cal: (cal as Calendar).d, navs };
}
