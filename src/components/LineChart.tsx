"use client";

import { useEffect, useRef, useState } from "react";

export type LSeries = { key: string; name: string; color: string; y: (number | null)[] };

/** 輕量 SVG 折線圖：共用 x 軸（日期字串陣列）、多條線、十字線 tooltip。 */
export default function LineChart({ x, series, height = 300, fmtY = (v) => v.toFixed(2), zeroLine = false, fill = false, capTop, capBottom }: {
  x: string[]; series: LSeries[]; height?: number; fmtY?: (v: number) => string; zeroLine?: boolean; fill?: boolean; capTop?: number; capBottom?: number;
}) {
  const R = 10, T = 10, B = 24;
  const ref = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900); // 依實際寬度繪製，避免窄螢幕上文字被整張縮小
  const [hi, setHi] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = x.length;
  const vals = series.flatMap((s) => s.y.filter((v): v is number => v != null));
  if (n < 2 || !vals.length) return <div className="py-10 text-center text-xs text-t3">資料不足</div>;
  let lo = Math.min(...vals), hiV = Math.max(...vals);
  if (zeroLine) { lo = Math.min(lo, 0); hiV = Math.max(hiV, 0); }
  const pad = (hiV - lo || 1) * 0.06; lo = capBottom != null ? capBottom : lo - pad; hiV = capTop != null ? capTop : hiV + pad;
  const yt = Array.from({ length: 5 }, (_, k) => lo + ((hiV - lo) * k) / 4);
  const ylabels = yt.map((v) => fmtY(v));
  const L = Math.max(46, Math.max(...ylabels.map((t) => t.length)) * 6.8 + 12); // 左側留白依 Y 軸標籤長度調整，避免被截掉
  const sx = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const sy = (v: number) => T + (1 - (v - lo) / (hiV - lo)) * (height - T - B);
  const path = (y: (number | null)[]) => {
    let d = "", pen = false;
    y.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`; pen = true; });
    return d;
  };
  const nx = W < 520 ? 3 : 5;
  const xt = Array.from({ length: nx }, (_, k) => Math.round(((n - 1) * k) / (nx - 1)));
  const onMove = (e: React.MouseEvent | React.TouchEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const cx = "touches" in e ? e.touches[0].clientX : e.clientX;
    const px = ((cx - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  return (
    <div ref={box} className="relative w-full select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ height }}
        onMouseMove={onMove} onTouchMove={onMove} onMouseLeave={() => setHi(null)} onTouchEnd={() => setHi(null)}>
        {yt.map((v, k) => (
          <g key={k}>
            <line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke="#1d2026" strokeWidth="1" />
            <text x={L - 6} y={sy(v) + 3.5} textAnchor="end" fontSize="11" fill="#6e747e" fontFamily="var(--font-mono)">{ylabels[k]}</text>
          </g>
        ))}
        {zeroLine && <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke="#2a2e35" strokeDasharray="3 3" />}
        {xt.map((i) => (
          <text key={i} x={sx(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11" fill="#6e747e" fontFamily="var(--font-mono)">{x[i].slice(0, 7).replace("-", "/")}</text>
        ))}
        {fill && series[0] && <path d={`${path(series[0].y)}L${sx(n - 1)},${height - B}L${L},${height - B}Z`} fill={series[0].color} opacity="0.08" />}
        {series.map((s) => <path key={s.key} d={path(s.y)} fill="none" stroke={s.color} strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
        {hi != null && <line x1={sx(hi)} x2={sx(hi)} y1={T} y2={height - B} stroke="#a3a9b3" strokeWidth="1" strokeDasharray="3 3" />}
      </svg>
      {hi != null && (
        <div className="pointer-events-none absolute top-1 z-10 min-w-[120px] rounded-md border border-line2 bg-inset/95 px-2.5 py-1.5 font-mono text-[11px] shadow-lg"
          style={{ left: `${(sx(hi) / W) * 100}%`, transform: `translateX(${hi > n * 0.6 ? "-105%" : "8px"})` }}>
          <div className="mb-0.5 text-t3">{x[hi].replaceAll("-", "/")}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-t2"><i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}</span>
              <span className="text-t1">{s.y[hi] == null ? "—" : fmtY(s.y[hi]!)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
