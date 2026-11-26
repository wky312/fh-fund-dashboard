"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Bars, { type BarItem } from "./Bars";
import Card from "./Card";
import LineChart from "./LineChart";
import type { NavSeries } from "@/lib/types";
import { fmt } from "@/lib/format";

export type RR = { id: string; short: string; section: string; group: string; asof: string; ytd: number | null; w1: number | null; m1: number | null; m3: number | null; y1: number | null; y2: number | null; peer: Partial<Record<Period, number | null>> };
type Period = "w1" | "m1" | "m3" | "ytd" | "y1" | "y2";
type PK = Period | "custom";
const PERIODS: { k: PK; label: string }[] = [
  { k: "w1", label: "一週" }, { k: "m1", label: "一個月" }, { k: "m3", label: "三個月" },
  { k: "ytd", label: "YTD" }, { k: "y1", label: "一年" }, { k: "y2", label: "兩年" }, { k: "custom", label: "自訂區間" },
];
const COLORS = ["#5B8DEF", "#E0A33A", "#9B7BEA", "#4FC3D9", "#E57B45", "#EF5350"];
const r2 = (x: number) => Math.round(x * 100) / 100;

function shiftMonths(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 10);
}
function periodStart(last: string, k: Period) {
  if (k === "w1") { const d = new Date(`${last}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); }
  if (k === "ytd") return `${Number(last.slice(0, 4)) - 1}-12-31`;
  return shiftMonths(last, { m1: 1, m3: 3, y1: 12, y2: 24 }[k]);
}
const onOrBefore = (d: string[], t: string) => { let lo = 0, hi = d.length - 1, ans = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; } return ans; };

export default function RangeReturns({ rows, sections, latestAsof }: { rows: RR[]; sections: string[]; latestAsof: string }) {
  const [period, setPeriod] = useState<PK>("ytd");
  const [section, setSection] = useState("all");
  const [sel, setSel] = useState<string[]>([]);
  const [start, setStart] = useState(`${Number(latestAsof.slice(0, 4))}-01-01`);
  const [end, setEnd] = useState(latestAsof);
  const [navs, setNavs] = useState<Record<string, NavSeries>>({});
  const [loading, setLoading] = useState(false);
  const inflight = useRef<Set<string>>(new Set());

  const load = useCallback(async (ids: string[]) => {
    const need = ids.filter((i) => !navs[i] && !inflight.current.has(i));
    if (!need.length) return;
    need.forEach((i) => inflight.current.add(i));
    setLoading(true);
    const got = await Promise.all(need.map((i) => fetch(`/data/nav/${i}.json`).then((r) => r.json() as Promise<NavSeries>).then((n) => [i, n] as const).catch(() => null)));
    setNavs((p) => ({ ...p, ...Object.fromEntries(got.filter((x): x is readonly [string, NavSeries] => !!x)) }));
    setLoading(false);
  }, [navs]);

  const toggle = (id: string) => {
    setSel((s) => { const n = s.includes(id) ? s.filter((x) => x !== id) : s.length >= 6 ? s : [...s, id]; return n; });
    load([id]);
  };
  const pickPeriod = (k: PK) => { setPeriod(k); if (k === "custom") load(rows.map((r) => r.id)); };

  // 自訂區間：用還原指數、兩端先進位（同 fhactiveetf 口徑）
  const customRet = useCallback((id: string) => {
    const n = navs[id]; if (!n) return null;
    const a = onOrBefore(n.d, start), b = onOrBefore(n.d, end);
    if (a < 0 || b <= a) return null;
    return ((r2(n.i[b]) - r2(n.i[a])) / r2(n.i[a])) * 100;
  }, [navs, start, end]);

  const items: BarItem[] = useMemo(() => {
    const list = rows.filter((r) => section === "all" || r.section === section).map((r) => ({
      r, v: period === "custom" ? customRet(r.id) : (r[period] as number | null),
    }));
    list.sort((a, b) => (b.v ?? -1e9) - (a.v ?? -1e9));
    return list.map(({ r, v }) => ({
      id: r.id, label: r.short, sub: r.group, v, peer: period === "custom" ? null : r.peer[period] ?? null,
      checked: sel.includes(r.id), color: COLORS[sel.indexOf(r.id) % COLORS.length],
    }));
  }, [rows, section, period, sel, customRet]);

  // 疊圖：共同日期軸（聯集、向前補值），起點 = 100
  const overlay = useMemo(() => {
    const ready = sel.filter((i) => navs[i]);
    if (!ready.length) return null;
    const s0 = period === "custom" ? start : periodStart(latestAsof, period);
    const e0 = period === "custom" ? end : latestAsof;
    const set = new Set<string>();
    for (const i of ready) for (const d of navs[i].d) if (d >= s0 && d <= e0) set.add(d);
    const x = [...set].sort();
    if (x.length < 2) return null;
    const series = ready.map((id) => {
      const n = navs[id]; const a = onOrBefore(n.d, s0);
      const base = a >= 0 ? n.i[a] : n.i[onOrBefore(n.d, x[0]) >= 0 ? onOrBefore(n.d, x[0]) : 0];
      let p = a >= 0 ? a : 0;
      return { key: id, name: rows.find((r) => r.id === id)!.short, color: COLORS[sel.indexOf(id) % COLORS.length],
        y: x.map((d) => { const idx = onOrBefore(n.d, d); if (idx < 0) return null; p = idx; return (n.i[p] / base) * 100; }) };
    });
    return { x, series };
  }, [sel, navs, period, start, end, latestAsof, rows]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap rounded-md border border-line p-0.5 text-xs">
          {PERIODS.map((p) => (
            <button key={p.k} type="button" onClick={() => pickPeriod(p.k)}
              className={`rounded px-3 py-1 ${period === p.k ? "bg-row text-t1" : "text-t3 hover:text-t2"}`}>{p.label}</button>
          ))}
        </div>
        {period === "custom" && (
          <div className="flex items-center gap-1.5 text-xs text-t2">
            <input type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} className="rounded-md border border-line bg-inset px-2 py-1 text-t1" />
            <span>→</span>
            <input type="date" value={end} min={start} max={latestAsof} onChange={(e) => setEnd(e.target.value)} className="rounded-md border border-line bg-inset px-2 py-1 text-t1" />
            {loading && <span className="text-t3">載入淨值中…</span>}
          </div>
        )}
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {["all", ...sections].map((s) => (
          <button key={s} type="button" onClick={() => setSection(s)}
            className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs ${section === s ? "border-line2 bg-row text-t1" : "border-line text-t3 hover:text-t2"}`}>{s === "all" ? "全部" : s}</button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="報酬排行" sub={period === "custom" ? `${start} → ${end}` : "虛線 = 同類型平均（內部快照）· 點基金名稱加入比較（最多 6 檔）"}>
          <Bars items={items} labelW={150} onToggle={toggle} />
        </Card>
        <Card title="走勢比較" sub="區間起點 = 100（還原淨值）" className="h-fit xl:sticky xl:top-16">
          {overlay ? (
            <>
              <LineChart x={overlay.x} series={overlay.series} fmtY={(v) => fmt(v, 1)} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-t2">
                {overlay.series.map((s) => (
                  <button key={s.key} type="button" onClick={() => toggle(s.key)} className="flex items-center gap-1.5 hover:text-t1">
                    <i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name} <span className="text-t3">×</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-xs text-t3">{sel.length ? "載入中…" : "點左側基金名稱，加入走勢比較"}</div>
          )}
        </Card>
      </div>
    </div>
  );
}
