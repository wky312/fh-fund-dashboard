import { Suspense } from "react";
import DcaCalc, { type CalcFund } from "@/components/DcaCalc";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "定期定額試算" };

export default function DcaPage() {
  const { rows, latestAsof } = loadAll();
  const funds: CalcFund[] = rows.map((r) => ({ id: r.id, short: r.short, section: r.section, ccy: r.ccy }));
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
