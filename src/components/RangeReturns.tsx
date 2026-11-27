"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Bars, { PeerLegend, type BarItem } from "./Bars";
import Card from "./Card";
import LineChart from "./LineChart";
import type { NavSeries } from "@/lib/types";
import { chgColor, fmt, fmtPct } from "@/lib/format";

export type RR = { id: string; short: string; section: string; group: string; asof: string; ytd: number | null; w1: number | null; m1: number | null; m3: number | null; y1: number | null; y2: number | null; peer: Partial<Record<Period, number | null>> };
type Period = "w1" | "m1" | "m3" | "ytd" | "y1" | "y2";
type PK = Period | "custom";
const PERIODS: { k: PK; label: string }[] = [
  { k: "w1", label: "一週" }, { k: "m1", label: "一個月" }, { k: "m3", label: "三個月" },
  { k: "ytd", label: "YTD" }, { k: "y1", label: "一年" }, { k: "y2", label: "兩年" }, { k: "custom", label: "自訂區間" },
];
const COLORS = ["var(--t1)", "var(--accent)", "#7D8FB5", "#B47C9E", "#6EA59A", "#A88F62"];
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
  const [start, setStart] = useState(periodStart(latestAsof, "ytd")); // 上一年度最後一日，與 YTD 同口徑；非交易日時 onOrBefore 會取前一個交易日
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
      <div className="flex flex-col gap-3">
        <div className="chip-row scroll">
          {PERIODS.map((p) => (
            <button key={p.k} type="button" aria-pressed={period === p.k} onClick={() => pickPeriod(p.k)} className="chip">{p.label}</button>
          ))}
        </div>
        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-t2">
            <input type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} className="inp inp-line !w-auto !px-2 !text-[13px]" />
            <span>→</span>
            <input type="date" value={end} min={start} max={latestAsof} onChange={(e) => setEnd(e.target.value)} className="inp inp-line !w-auto !px-2 !text-[13px]" />
            {loading && <span className="text-t3">載入淨值中…</span>}
          </div>
        )}
        <div className="chip-row scroll">
          {["all", ...sections].map((s) => (
            <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)} className="chip">{s === "all" ? "全部" : s}</button>
          ))}
        </div>
      </div>

      <div className="mt-2 grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr))]">
        <Card title="走勢比較" sub="區間起點 = 100（還原淨值）· 最多 6 檔" className="h-fit md:sticky md:top-4">
          {overlay ? (
            <>
              <LineChart height={240} x={overlay.x} series={overlay.series} refLine={100} fmtY={(v) => fmt(v, 1)} />
              <div className="grid grid-cols-1 border-t border-line sm:grid-cols-2 sm:gap-x-6">
                {overlay.series.map((s) => {
                  const last = s.y.filter((v): v is number => v != null).at(-1);
                  return (
                    <button key={s.key} type="button" onClick={() => toggle(s.key)} title="移除" className="flex min-h-[40px] items-center gap-2.5 border-b border-line text-left text-[13px] hover:opacity-80">
                      <i className="inline-block h-0.5 w-4 shrink-0" style={{ background: s.color }} />
                      <span className="min-w-0 flex-1 truncate">{s.name}</span>
                      <span className="num text-xs" style={{ color: chgColor(last == null ? null : last - 100) }}>{last == null ? "—" : fmtPct(last - 100)}</span>
                      <span className="text-t3">×</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="border-b border-line py-16 text-center text-xs text-t3">{sel.length ? "載入中…" : "勾選下方基金，加入走勢比較"}</div>
          )}
        </Card>
        <Card title="報酬排行" sub={period === "custom" ? `${start} → ${end}` : "點基金名稱加入比較（最多 6 檔）"}>
          {period !== "custom" && <PeerLegend />}
          <Bars items={items} labelW={136} onToggle={toggle} />
        </Card>
      </div>
    </div>
  );
}
