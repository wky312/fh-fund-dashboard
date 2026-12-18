"use client";

import { useEffect, useRef, useState } from "react";

export type LSeries = { key: string; name: string; color: string; y: (number | null)[]; width?: number; dash?: string; fillColor?: string; opacity?: number };

const AXIS = "var(--t3)";

/**
 * 輕量 SVG 折線圖：共用 x 軸（日期字串陣列）、多條線、十字線 tooltip。
 * - fill：第一條線與基準（預設圖底，可用 areaBase 指定數值）之間的面積（fillColor 預設 --wash）
 * - stacked：各條線為「層」，依序疊加成堆疊面積（每層可有 fillColor），tooltip 顯示各層原值
 * - refLine：水平虛線（例如走勢比較的 100）
 */
export type LMarker = { at: string; label?: string; color?: string };
export type LBand = { from: string; to: string; color?: string };
/** 兩條線之間的帶狀面積（例如未來情境的 P5–P95 扇形） */
export type LRibbon = { key: string; lo: (number | null)[]; hi: (number | null)[]; color: string; opacity?: number };

/** 對數軸的刻度：在 [exp(lo), exp(hi)] 內取 1、2、5（必要時 1.5、3、7…）的倍數，回傳 ln 座標 */
function logTicks(lo: number, hi: number): number[] {
  const a = Math.exp(lo), b = Math.exp(hi);
  const ladders = [[1, 2, 5], [1, 2, 3, 5, 7], [1, 1.5, 2, 3, 4, 5, 6, 8], [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9]];
  let best: number[] = [];
  for (const ladder of ladders) {
    const out: number[] = [];
    for (let e = Math.floor(Math.log10(a)) - 1; e <= Math.ceil(Math.log10(b)); e++) {
      for (const m of ladder) { const v = m * 10 ** e; if (v >= a && v <= b) out.push(v); }
    }
    if (out.length >= 3) { best = out; if (out.length <= 7) break; }
  }
  return (best.length ? best : [a, b]).map((v) => Math.log(v));
}

export default function LineChart({ x, series, height = 300, fmtY = (v) => v.toFixed(2), zeroLine = false, refLine, fill = false, areaBase, stacked = false, capTop, capBottom, overlay = [], totalLabel, markers = [], bands = [], ribbons = [], logY = false, onPick, onUnpick }: {
  x: string[]; series: LSeries[]; height?: number; fmtY?: (v: number) => string; zeroLine?: boolean; refLine?: number;
  fill?: boolean; areaBase?: number; stacked?: boolean; capTop?: number; capBottom?: number;
  /** 疊在堆疊面積上的獨立線（不參與堆疊，例如「投入本金」），納入 Y 軸範圍 */
  overlay?: LSeries[];
  /** stacked 時 tooltip 多顯示一列「合計」 */
  totalLabel?: string;
  /** 垂直標記線（例如事件的進場／高點／低點／回本日；日期不在 x 內時取之後第一個交易日，超出範圍者略過） */
  markers?: LMarker[];
  /** x 軸上的底色區段（例如事件期間） */
  bands?: LBand[];
  /** 兩條線之間的帶狀面積，畫在折線之下，納入 Y 軸範圍 */
  ribbons?: LRibbon[];
  /** 縱軸取對數（等距＝等比例漲跌；數值須為正，非正值不畫）。不可與 zeroLine、stacked 並用 */
  logY?: boolean;
  /** 點圖（滑鼠點擊或手機輕觸）時回傳最近的 x 索引，例如走勢比較「點兩點算區間報酬」 */
  onPick?: (i: number) => void;
  /** 右鍵（contextmenu）點圖時回傳最近的 x 索引，例如刪掉點錯的 A/B 點；有傳才會攔截瀏覽器右鍵選單 */
  onUnpick?: (i: number) => void;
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
  // 堆疊：繪圖用累計值，tooltip 仍用原值
  const plot: (number | null)[][] = stacked
    ? series.map((_, k) => x.map((__, i) => {
        let s = 0;
        for (let j = 0; j <= k; j++) { const v = series[j].y[i]; if (v == null) return null; s += v; }
        return s;
      }))
    : series.map((s) => s.y);
  const f = (v: number) => (logY ? Math.log(v) : v); // 繪圖座標（對數時為 ln）
  const finv = (t: number) => (logY ? Math.exp(t) : t);
  const ok = (v: number | null): v is number => v != null && (!logY || v > 0);
  const vals = [...plot, ...overlay.map((o) => o.y), ...ribbons.flatMap((r) => [r.lo, r.hi])].flatMap((y) => y.filter(ok).map(f));
  if (n < 2 || !vals.length) return <div className="py-10 text-center text-xs text-t3">資料不足</div>;
  let lo = Math.min(...vals), hiV = Math.max(...vals);
  if (zeroLine && !logY) { lo = Math.min(lo, 0); hiV = Math.max(hiV, 0); }
  if (refLine != null && ok(refLine)) { lo = Math.min(lo, f(refLine)); hiV = Math.max(hiV, f(refLine)); }
  const pad = (hiV - lo || 1) * 0.06; lo = capBottom != null ? capBottom : lo - pad; hiV = capTop != null ? capTop : hiV + pad;
  const yt = logY ? logTicks(lo, hiV) : Array.from({ length: 5 }, (_, k) => lo + ((hiV - lo) * k) / 4);
  const ylabels = yt.map((t) => fmtY(finv(t)));
  const L = Math.max(46, Math.max(...ylabels.map((t) => t.length)) * 6.6 + 12); // 左側留白依 Y 軸標籤長度調整
  const sx = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const syT = (t: number) => T + (1 - (t - lo) / (hiV - lo)) * (height - T - B);
  const sy = (v: number) => syT(f(v));
  const path = (y: (number | null)[]) => {
    let d = "", pen = false;
    y.forEach((v, i) => { if (!ok(v)) { pen = false; return; } d += `${pen ? "L" : "M"}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`; pen = true; });
    return d;
  };
  const base = height - B;
  const idxOf = (d: string) => { const i = x.findIndex((v) => v >= d); return i; }; // x 已依日期排序
  const mk = markers.map((m) => ({ ...m, i: idxOf(m.at) })).filter((m) => m.i >= 0 && m.at <= x[n - 1] && m.at >= x[0]);
  const bd = bands.map((b) => ({ ...b, i0: Math.max(0, idxOf(b.from) < 0 ? n : idxOf(b.from)), i1: idxOf(b.to) < 0 ? n - 1 : idxOf(b.to) })).filter((b) => b.i0 < n && b.i1 > b.i0);
  const areaY = areaBase != null ? sy(areaBase) : base; // 面積的基準線（預設圖底）
  const areaTo = (top: (number | null)[], bottom: (number | null)[] | null) => {
    const idx = top.map((v, i) => (v == null || (bottom && bottom[i] == null) ? -1 : i)).filter((i) => i >= 0);
    if (idx.length < 2) return "";
    const up = idx.map((i, k) => `${k ? "L" : "M"}${sx(i).toFixed(1)},${sy(top[i]!).toFixed(1)}`).join("");
    const down = [...idx].reverse().map((i) => `L${sx(i).toFixed(1)},${(bottom ? sy(bottom[i]!) : areaY).toFixed(1)}`).join("");
    return `${up}${down}Z`;
  };
  const nx = W < 520 ? 3 : 4;
  const xt = Array.from({ length: nx }, (_, k) => Math.round(((n - 1) * k) / (nx - 1)));
  const idxAt = (cx: number) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((cx - r.left) / r.width) * W;
    return Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))));
  };
  const onMove = (e: React.MouseEvent | React.TouchEvent) => setHi(idxAt("touches" in e ? e.touches[0].clientX : e.clientX));
  return (
    <div ref={box} className="relative w-full select-none">
      <svg ref={ref} viewBox={`0 0 ${W} ${height}`} className="w-full" style={{ height, cursor: onPick ? "crosshair" : undefined }}
        onMouseMove={onMove} onTouchMove={onMove} onMouseLeave={() => setHi(null)} onTouchEnd={() => setHi(null)}
        onClick={onPick ? (e) => onPick(idxAt(e.clientX)) : undefined}
        onContextMenu={onUnpick ? (e) => { e.preventDefault(); onUnpick(idxAt(e.clientX)); } : undefined}>
        {yt.map((v, k) => (
          <g key={k}>
            {/* 最下方實線為框，其餘為點線 */}
            <line x1={L} x2={W - R} y1={syT(v)} y2={syT(v)} style={{ stroke: k === 0 && !logY ? AXIS : "var(--line)" }} strokeWidth="1" strokeDasharray={k === 0 && !logY ? undefined : "1 3"} />
            <text x={L - 6} y={syT(v) + 3.5} textAnchor="end" fontSize="10.5" style={{ fill: AXIS }} fontFamily="var(--font-mono)">{ylabels[k]}</text>
          </g>
        ))}
        {logY && <line x1={L} x2={W - R} y1={base} y2={base} style={{ stroke: AXIS }} strokeWidth="1" />}
        {bd.map((b, k) => <rect key={`b${k}`} x={sx(b.i0)} y={T} width={sx(b.i1) - sx(b.i0)} height={base - T} style={{ fill: b.color ?? "var(--wash)" }} opacity="0.55" />)}
        {zeroLine && !logY && <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} style={{ stroke: AXIS }} strokeDasharray="3 3" />}
        {refLine != null && ok(refLine) && <line x1={L} x2={W - R} y1={sy(refLine)} y2={sy(refLine)} style={{ stroke: AXIS }} strokeDasharray="3 3" />}
        {xt.map((i) => (
          <text key={i} x={sx(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="10.5" style={{ fill: AXIS }} fontFamily="var(--font-mono)">{x[i].slice(0, 7).replace("-", "/")}</text>
        ))}
        {ribbons.map((r) => <path key={`r${r.key}`} d={areaTo(r.hi, r.lo)} style={{ fill: r.color }} opacity={r.opacity ?? 0.18} />)}
        {stacked
          ? series.map((s, k) => <path key={`a${s.key}`} d={areaTo(plot[k], k ? plot[k - 1] : null)} style={{ fill: s.fillColor ?? s.color }} />)
          : fill && series[0] && <path d={areaTo(plot[0], null)} style={{ fill: series[0].fillColor ?? "var(--wash)" }} />}
        {series.map((s, k) => (
          <path key={s.key} d={path(plot[k])} fill="none" style={{ stroke: s.color }} strokeWidth={s.width ?? 1.6} strokeOpacity={s.opacity} strokeDasharray={s.dash} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
        {overlay.map((o) => (
          <path key={o.key} d={path(o.y)} fill="none" style={{ stroke: o.color }} strokeWidth={o.width ?? 1.6} strokeOpacity={o.opacity} strokeDasharray={o.dash} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
        {mk.map((m, k) => (
          <g key={`m${k}`}>
            <line x1={sx(m.i)} x2={sx(m.i)} y1={T} y2={base} style={{ stroke: m.color ?? "var(--t2)" }} strokeWidth="1" strokeDasharray="4 3" />
            {m.label && <text x={sx(m.i) + (m.i > n * 0.8 ? -4 : 4)} y={T + 10 + (k % 3) * 12} textAnchor={m.i > n * 0.8 ? "end" : "start"} fontSize="10.5" fontWeight="700" style={{ fill: m.color ?? "var(--t2)" }}>{m.label}</text>}
          </g>
        ))}
        {hi != null && <line x1={sx(hi)} x2={sx(hi)} y1={T} y2={base} style={{ stroke: "var(--t2)" }} strokeWidth="1" strokeDasharray="3 3" />}
      </svg>
      {hi != null && (
        <div className="pointer-events-none absolute top-1 z-10 min-w-[120px] border border-t1 bg-background px-2.5 py-1.5 text-[11px]"
          style={{ left: `${(sx(hi) / W) * 100}%`, transform: `translateX(${hi > n * 0.6 ? "-105%" : "8px"})` }}>
          <div className="num mb-0.5 text-t3">{x[hi].replaceAll("-", "/")}</div>
          {stacked && totalLabel && (
            <div className="mb-0.5 flex items-center justify-between gap-3 border-b border-line pb-0.5 font-bold">
              <span className="text-t1">{totalLabel}</span>
              <span className="num text-t1">{plot[plot.length - 1][hi] == null ? "—" : fmtY(plot[plot.length - 1][hi]!)}</span>
            </div>
          )}
          {[...series, ...overlay].map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-t2"><i className="inline-block h-0.5 w-3" style={{ background: s.color }} />{s.name}</span>
              <span className="num text-t1">{s.y[hi] == null ? "—" : fmtY(s.y[hi]!)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
