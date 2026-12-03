/** 回測縮圖：實線＝市值、虛線＝累積投入（高度 56，無座標軸） */
export default function Thumb({ a, b, bDash }: { a: (number | null)[]; b: (number | null)[]; bDash?: boolean }) {
  const w = 300, h = 56;
  const all = [...a, ...b].filter((v): v is number => v != null);
  if (a.length < 2 || !all.length) return null;
  const lo = Math.min(...all), hi = Math.max(...all), r = hi - lo || 1;
  const d = (y: (number | null)[]) => y.map((v, i) => (v == null ? "" : `${i ? "L" : "M"}${((i / (y.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - lo) / r) * (h - 6)).toFixed(1)}`)).join("");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block w-full" style={{ height: h }} aria-hidden>
      <path d={d(b)} fill="none" style={{ stroke: "var(--t3)" }} strokeWidth="1.2" strokeDasharray={bDash ? "4 3" : undefined} vectorEffect="non-scaling-stroke" />
      <path d={d(a)} fill="none" style={{ stroke: "var(--t1)" }} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
