export default function Sparkline({ y, color, w = 120, h = 36 }: { y: number[]; color: string; w?: number; h?: number }) {
  if (y.length < 2) return null;
  const lo = Math.min(...y), hi = Math.max(...y), r = hi - lo || 1;
  const pts = y.map((v, i) => `${((i / (y.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - lo) / r) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="overflow-visible" aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
