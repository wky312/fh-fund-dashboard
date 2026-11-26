import { Suspense } from "react";
import DcaCalc, { type CalcFund } from "@/components/DcaCalc";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "定期定額試算" };

export default function DcaPage() {
  const { rows, latestAsof } = loadAll();
  // 試算只開放股票型與平衡型「基金」（組合型、債券型、貨幣型與主動式 ETF 不列入）
  const funds: CalcFund[] = rows
    .filter((r) => (r.kind === "stock" || r.kind === "balanced") && !r.isEtf)
    .map((r) => ({ id: r.id, short: r.short, section: r.section, kind: r.kind, ccy: r.ccy }));
  return (
    <>
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-t1">定期定額試算</h1>
        <p className="mt-1 text-xs text-t3">用基金真實的歷史淨值回測：每月固定日期投入，看累積成果 · 淨值資料至 {ymd(latestAsof)}</p>
      </div>
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <DcaCalc funds={funds} latestAsof={latestAsof} />
      </Suspense>
    </>
  );
}
