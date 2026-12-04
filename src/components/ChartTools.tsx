"use client";

import { useState, useSyncExternalStore, type RefObject } from "react";
import { chartToPng, downloadBlob, toHex, type ExportLegend, type ExportTable } from "@/lib/exportChart";

const noopSub = () => () => {};
const supportsShare = () => {
  try { return typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] }); } catch { return false; }
};

/** 圖例上的色塊：點一下用系統色盤改這條線的顏色 */
export function ColorPick({ color, onChange, label }: { color: string; onChange: (hex: string) => void; label: string }) {
  // color 可能是 var(--x)；色盤需要 hex，轉換只在瀏覽器做（伺服器端給預設值）
  const hex = useSyncExternalStore(noopSub, () => toHex(color), () => "#000000");
  return (
    <label className="relative inline-flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center border border-t1" style={{ background: color }} title={`改「${label}」的顏色`}>
      <input type="color" value={hex} aria-label={`${label}的顏色`} onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </label>
  );
}

/** 下載 PNG / 分享（瀏覽器支援分享檔案時才出現「分享」） */
export function ExportButtons({ chartRef, title, subtitle, legend, filename, table }: {
  chartRef: RefObject<HTMLElement | null>; title: string; subtitle?: string; legend: () => ExportLegend[]; filename: string;
  /** 圖例改成表格（名稱靠左、數值靠右） */
  table?: ExportTable;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const canShare = useSyncExternalStore(noopSub, supportsShare, () => false);
  const run = async (kind: "download" | "share") => {
    setBusy(true); setErr("");
    try {
      const svg = chartRef.current?.querySelector("svg");
      if (!svg) throw new Error("沒有可輸出的圖");
      const blob = await chartToPng(svg as SVGSVGElement, { title, subtitle, legend: legend(), table });
      if (kind === "share") await navigator.share({ files: [new File([blob], filename, { type: "image/png" })], title });
      else downloadBlob(blob, filename);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr((e as Error).message || "輸出失敗");
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="chip" disabled={busy} onClick={() => run("download")}>{busy ? "輸出中…" : "下載圖片"}</button>
      {canShare && <button type="button" className="chip" disabled={busy} onClick={() => run("share")}>分享</button>}
      {err && <span className="text-[11px] text-accent">{err}</span>}
    </div>
  );
}
