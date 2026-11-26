"use client";

import { useMemo, useState } from "react";
import Card from "./Card";
import LineChart from "./LineChart";
import { fmt } from "@/lib/format";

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
    return { x, nav, adjNav: idx.map((v) => v * scale), dd };
  }, [d, n, i, range]);

  const ranges = (
    <div className="flex flex-wrap items-center gap-1 text-xs">
      {RANGES.map((r) => (
        <button key={r.k} type="button" onClick={() => setRange(r.k)}
          className={`rounded px-2 py-1 ${range === r.k ? "bg-row text-t1" : "text-t3 hover:text-t2"}`}>{r.k}</button>
      ))}
    </div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="淨值走勢" sub={adj ? "還原淨值（配息再投入）" : "單位淨值"}
        right={<div className="flex flex-col items-end gap-1">{ranges}
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-t3">
            <input type="checkbox" checked={adj} onChange={(e) => setAdj(e.target.checked)} /> 還原淨值
          </label></div>}>
        <LineChart x={view.x} series={[{ key: "nav", name: adj ? "還原淨值" : "淨值", color: "#5B8DEF", y: adj ? view.adjNav : view.nav }]} fill />
      </Card>
      <Card title="回檔幅度" sub="自區間內高點起算（還原）" right={<span className="text-[11px] text-t3">同左側區間</span>}>
        <LineChart x={view.x} series={[{ key: "dd", name: "回檔", color: "#26B37F", y: view.dd }]} fmtY={(v) => `${fmt(v, 1)}%`} zeroLine fill capTop={0} />
      </Card>
    </div>
  );
}
