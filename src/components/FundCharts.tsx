"use client";

import { useMemo, useState } from "react";
import Card from "./Card";
import LineChart from "./LineChart";
import { chgColor, fmt, fmtPct } from "@/lib/format";

const RANGES = [
  { k: "3M", m: 3 }, { k: "6M", m: 6 }, { k: "YTD", m: 0 }, { k: "1Y", m: 12 }, { k: "3Y", m: 36 }, { k: "5Y", m: 60 }, { k: "全部", m: -1 },
] as const;

function cutoff(last: string, key: (typeof RANGES)[number]) {
  if (key.m === -1) return "0000";
  const d = new Date(`${last}T00:00:00Z`);
  if (key.m === 0) return `${d.getUTCFullYear() - 1}-12-31`;
  d.setUTCMonth(d.getUTCMonth() - key.m);
  return d.toISOString().slice(0, 10);
}

export default function FundCharts({ d, n, i }: { d: string[]; n: number[]; i: number[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["k"]>("1Y");
  const [adj, setAdj] = useState(false);
  const view = useMemo(() => {
    const r = RANGES.find((x) => x.k === range)!;
    const c = cutoff(d[d.length - 1], r);
    let s = d.findIndex((x) => x >= c);
    if (s < 0) s = 0;
    const x = d.slice(s), nav = n.slice(s), idx = i.slice(s);
    const dd: number[] = [];
    for (let k = 0, peak = -Infinity; k < idx.length; k++) {
      peak = Math.max(peak, idx[k]);
      dd.push((idx[k] / peak - 1) * 100);
    }
    // 還原淨值以區間起點的原始淨值為基準，讓兩條線起點一致
    const scale = nav[0] / idx[0];
    return { x, nav, adjNav: idx.map((v) => v * scale), dd, ret: (idx[idx.length - 1] / idx[0] - 1) * 100 };
  }, [d, n, i, range]);

  const ranges = (
    <div className="chip-row scroll">
      {RANGES.map((r) => (
        <button key={r.k} type="button" aria-pressed={range === r.k} onClick={() => setRange(r.k)} className="chip !min-h-[34px] !px-3">{r.k}</button>
      ))}
    </div>
  );
  return (
    <div className="grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr))]">
      <Card title="淨值走勢" sub={`${adj ? "還原淨值（配息再投入）" : "單位淨值"} · 縱軸為對數座標，等距代表相同的漲跌幅`}
        right={<span className="num text-sm" style={{ color: chgColor(view.ret) }}>區間 {fmtPct(view.ret)}</span>}>
        {ranges}
        <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-t2">
          <input type="checkbox" className="sq" checked={adj} onChange={(e) => setAdj(e.target.checked)} /> 還原淨值
        </label>
        <LineChart height={220} x={view.x} fill logY fmtY={(v) => fmt(v, v >= 100 ? 0 : v >= 10 ? 1 : 2)} series={[{ key: "nav", name: adj ? "還原淨值" : "淨值", color: "var(--t1)", y: adj ? view.adjNav : view.nav }]} />
      </Card>
      <Card title="回檔幅度" sub="自區間內高點起算（還原）· 與左側同區間"
        right={<span className="num text-sm text-t2">目前 {fmt(view.dd.at(-1), 1)}% · 最深 {fmt(Math.min(...view.dd), 1)}%</span>}>
        <LineChart height={150} x={view.x} zeroLine capTop={0} fill areaBase={0} fmtY={(v) => `${fmt(v, 1)}%`}
          series={[{ key: "dd", name: "回檔", color: "var(--down)", fillColor: "color-mix(in srgb, var(--down) 14%, transparent)", y: view.dd }]} />
      </Card>
    </div>
  );
}
