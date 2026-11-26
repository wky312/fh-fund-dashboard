import { Suspense } from "react";
import MotherChildCalc, { type McFund } from "@/components/MotherChildCalc";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "複合投資法（母子基金）試算" };

export default function MotherChildPage() {
  const { rows, latestAsof } = loadAll();
  // 兩檔需同幣別才能直接相加：目前限新臺幣計價基金；主動式 ETF 不列入
  const ok = rows.filter((r) => !r.isEtf && r.ccy === "新臺幣");
  const toFund = (r: (typeof rows)[number]): McFund => ({ id: r.id, short: r.short, kind: r.kind });
  const mothers = ok.filter((r) => r.kind === "balanced" || r.kind === "combo" || r.kind === "bond").map(toFund);
  const childFunds = ok.filter((r) => r.kind === "stock").map(toFund);
  return (
    <>
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-t1">複合投資法（母子基金）試算</h1>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-t3">
          先把資金單筆放進較穩健的母基金，每月固定轉一筆進股票型子基金，累積獲利達停利點就回流母基金。用歷史淨值回測整段過程 · 淨值資料至 {ymd(latestAsof)}
        </p>
      </div>
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <MotherChildCalc mothers={mothers} childFunds={childFunds} latestAsof={latestAsof} />
      </Suspense>
    </>
  );
}
