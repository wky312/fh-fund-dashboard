"use client";

import { useRef, useState } from "react";
import { ColorPick, ExportButtons } from "../ChartTools";
import LineChart from "../LineChart";
import type { SimResult } from "@/lib/engine/simulate";
import { resolveColor } from "@/lib/exportChart";

const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(2)}億` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e4).toLocaleString("en-US")}萬` : Math.round(v).toLocaleString("en-US"));
const COLORS = ["var(--accent)", "var(--up)", "var(--down)"];

/** 總值（含在途）、累積投入、可疊對照線；有在途資金時另畫「持有／在途」堆疊區塊。圖例色塊可點開改顏色，並可下載 / 分享主圖。 */
export default function ResultChart({ r, compare = [] }: { r: SimResult; compare?: { label: string; line: (number | null)[]; color?: string }[] }) {
  const hasTransit = r.inTransit.some((v) => v > 0);
  const box = useRef<HTMLDivElement>(null);
  const [ov, setOv] = useState<Record<string, string>>({});
  const lines = [
    { key: "total", name: "總值（含在途）", color: ov.total ?? "var(--t1)", y: r.total, width: 1.8, dash: undefined as string | undefined },
    { key: "inv", name: "累積投入", color: ov.inv ?? "var(--t3)", y: r.invested, width: 1.4, dash: "4 3" },
    ...compare.map((c, i) => ({ key: `cmp${i}`, name: c.label, color: ov[`cmp${i}`] ?? c.color ?? COLORS[i % COLORS.length], y: c.line, width: 1.4, dash: undefined })),
  ];
  return (
    <div className="flex flex-col gap-5">
      <div ref={box}>
        <LineChart x={r.x} fmtY={wan} fill capBottom={0} height={260} series={lines} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-t2">
        {lines.map((l) => (
          <span key={l.key} className="flex items-center gap-1.5">
            <ColorPick color={l.color} label={l.name} onChange={(hex) => setOv((p) => ({ ...p, [l.key]: hex }))} />{l.name}
          </span>
        ))}
        <span className="text-t3">（點色塊可改顏色）</span>
      </div>
      <ExportButtons chartRef={box} filename={`calc-result-${r.x[r.x.length - 1] ?? "chart"}.png`} title="試算結果：資產走勢" subtitle={`${r.x[0]} → ${r.x[r.x.length - 1]}　復華共同基金觀測站`}
        legend={() => lines.map((l) => ({ name: l.name, color: resolveColor(l.color), dash: !!l.dash }))} />
      {hasTransit && (
        <>
          <LineChart x={r.x} fmtY={wan} stacked capBottom={0} height={160}
            series={[
              { key: "hold", name: "持有基金市值", color: "var(--t3)", fillColor: "color-mix(in srgb, var(--t3) 35%, transparent)", y: r.total.map((v, i) => v - r.inTransit[i]) },
              { key: "tr", name: "在途資金", color: "var(--accent)", fillColor: "color-mix(in srgb, var(--accent) 85%, transparent)", y: r.inTransit },
            ]} />
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-t2">
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3.5 bg-t3 opacity-60" />持有基金市值</span>
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3.5 bg-accent" />在途資金（贖回後等待轉申購入帳）</span>
          </div>
        </>
      )}
    </div>
  );
}
