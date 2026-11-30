"use client";

import { useRef, useState, type ReactNode } from "react";
import { ColorPick, ExportButtons } from "../ChartTools";
import LineChart from "../LineChart";
import { resolveColor } from "@/lib/exportChart";
import { chgColor, fmt, fmtPct } from "@/lib/format";

const money = (v: number) => `NT$${fmt(v, 0)}`;
const signed = (v: number) => `${v > 0 ? "+" : ""}${money(v)}`;
const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(2)}億` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e4).toLocaleString("en-US")}萬` : Math.round(v).toLocaleString("en-US"));

/** 「總資產」概況：把領回的錢加回來看整體成果（合約現值 ＋ 累計已領回 ＝ 總資產），和投入本金比較。 */
export function WealthSummary({ invested, value, received, profit, ret }: { invested: number; value: number; received: number; profit: number; ret: number }) {
  const total = value + received;
  return (
    <div className="flex flex-col gap-4 border-t-2 border-t1 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-t3">期末總資產（合約現值 ＋ 累計已領回）</span>
          <span className="serif text-[38px] font-bold leading-none md:text-[48px]">{money(total)}</span>
        </div>
        <div className="flex flex-col gap-1 sm:text-right">
          <span className="text-xs text-t3">相較投入本金 {money(invested)}</span>
          <span className="num text-[22px] leading-none md:text-[28px]" style={{ color: chgColor(profit) }}>{signed(Math.round(profit))}（{fmtPct(ret)}）</span>
        </div>
      </div>
      <div className="grid grid-cols-3 border-t border-line text-center">
        {([["合約現值", value], ["累計已領回", received], ["總資產", total]] as const).map(([k, v], i) => (
          <div key={k} className={`py-2.5 ${i === 2 ? "bg-wash font-bold" : ""}`}>
            <div className="text-[11px] font-normal text-t3">{k}{i === 0 ? "（含專戶、在途）" : ""}</div>
            <div className="num mt-0.5 text-[14px] sm:text-[16px]">{money(v)}</div>
          </div>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-t3">每月領回的錢是你已經拿到手的報酬與本金，所以「合約現值」會隨領回下降；把它加回來的「總資產」才是整體的投資成果。總資產高於投入本金的部分即為累積賺到的金額。</p>
    </div>
  );
}

type Props = { x: string[]; value: number[]; transit: number[]; received: number[]; invested: number[] };

/**
 * 總資產成長圖：堆疊面積＝持有基金市值（含專戶）＋在途資金＋累計已領回，頂端即「總資產」；
 * 虛線＝投入本金，虛線以上的面積就是累積賺到的金額。下方另有「累積損益」走勢（含已領回）。圖例色塊可改顏色，也能下載 / 分享。
 */
export default function WealthChart({ x, value, transit, received, invested }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [ov, setOv] = useState<Record<string, string>>({});
  const layers = [
    { key: "hold", name: "持有基金市值（含專戶）", color: ov.hold ?? "var(--t3)", fill: ov.hold ? `color-mix(in srgb, ${ov.hold} 45%, transparent)` : "color-mix(in srgb, var(--t3) 35%, transparent)", y: value.map((v, i) => v - transit[i]) },
    { key: "tr", name: "在途資金", color: ov.tr ?? "var(--accent)", fill: ov.tr ? `color-mix(in srgb, ${ov.tr} 70%, transparent)` : "color-mix(in srgb, var(--accent) 70%, transparent)", y: transit },
    { key: "rec", name: "累計已領回", color: ov.rec ?? "#5F7BB5", fill: ov.rec ? `color-mix(in srgb, ${ov.rec} 70%, transparent)` : "color-mix(in srgb, #5F7BB5 70%, transparent)", y: received },
  ];
  const inv = { key: "inv", name: "投入本金", color: ov.inv ?? "var(--t1)", y: invested, dash: "5 3", width: 1.8 };
  const pnl = value.map((v, i) => v + received[i] - invested[i]);
  const up = (pnl[pnl.length - 1] ?? 0) >= 0;
  const pnlColor = ov.pnl ?? (up ? "var(--up)" : "var(--down)");
  const title = "月月領：總資產成長";
  const sub = `${x[0]} → ${x[x.length - 1]}　復華共同基金觀測站`;

  return (
    <div className="flex flex-col gap-6">
      <div ref={box}>
        <LineChart x={x} height={300} stacked capBottom={0} fmtY={wan} totalLabel="總資產" overlay={[inv]}
          series={layers.map((l) => ({ key: l.key, name: l.name, color: l.color, fillColor: l.fill, y: l.y, width: 1.2 }))} />
      </div>
      <Legend items={[...layers.map((l) => ({ k: l.key, name: l.name, color: l.color, swatch: "area" as const })), { k: "inv", name: "投入本金（虛線以上＝累積賺到的金額）", color: inv.color, swatch: "dash" as const }]}
        onColor={(k, hex) => setOv((p) => ({ ...p, [k]: hex }))} />
      <ExportButtons chartRef={box} filename={`monthly-wealth-${x[x.length - 1] ?? "chart"}.png`} title={title} subtitle={sub}
        legend={() => [...layers.map((l) => ({ name: l.name, color: resolveColor(l.color) })), { name: "投入本金", color: resolveColor(inv.color), dash: true }]} />

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="serif text-[17px] font-bold">累積損益（含已領回）</h3>
          <span className="num text-sm" style={{ color: chgColor(pnl[pnl.length - 1]) }}>{signed(Math.round(pnl[pnl.length - 1] ?? 0))}</span>
        </div>
        <LineChart x={x} height={170} zeroLine fill areaBase={0} fmtY={wan}
          series={[{ key: "pnl", name: "累積損益", color: pnlColor, fillColor: `color-mix(in srgb, ${pnlColor} 14%, transparent)`, y: pnl, width: 1.8 }]} />
        <Legend items={[{ k: "pnl", name: "累積損益 ＝ 合約現值 ＋ 累計已領回 － 投入本金", color: pnlColor, swatch: "line" }]} onColor={(k, hex) => setOv((p) => ({ ...p, [k]: hex }))} />
      </div>
    </div>
  );
}

function Legend({ items, onColor }: { items: { k: string; name: ReactNode; color: string; swatch: "area" | "line" | "dash" }[]; onColor: (k: string, hex: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-t2">
      {items.map((l) => (
        <span key={l.k} className="flex items-center gap-1.5">
          <ColorPick color={l.color} label={String(l.name)} onChange={(hex) => onColor(l.k, hex)} />{l.name}
        </span>
      ))}
      <span className="text-t3">（點色塊可改顏色）</span>
    </div>
  );
}
