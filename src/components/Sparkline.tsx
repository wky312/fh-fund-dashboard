export default function Sparkline({ y, color = "var(--t1)", w = 120, h = 36 }: { y: number[]; color?: string; w?: number; h?: number }) {
  if (y.length < 2) return null;
  const lo = Math.min(...y), hi = Math.max(...y), r = hi - lo || 1;
  const pts = y.map((v, i) => `${((i / (y.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - lo) / r) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="shrink-0 overflow-visible" aria-hidden>
      <polyline points={pts} fill="none" style={{ stroke: color }} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** 滿版面積走勢（首頁主推）：寬度自適應、高度固定 */
export function AreaSpark({ y, height = 150 }: { y: number[]; height?: number }) {
  if (y.length < 2) return null;
  const lo = Math.min(...y), hi = Math.max(...y), r = hi - lo || 1;
  const pt = (v: number, i: number) => `${((i / (y.length - 1)) * 100).toFixed(2)},${(30 - ((v - lo) / r) * 28).toFixed(2)}`;
  const line = y.map((v, i) => `${i ? "L" : "M"}${pt(v, i)}`).join("");
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden>
      <path d={`${line}L100,32L0,32Z`} style={{ fill: "var(--wash)" }} />
      <path d={line} fill="none" style={{ stroke: "var(--t1)" }} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
