import { Suspense } from "react";
import MotherChildCalc from "@/components/MotherChildCalc";
import type { CalcFund } from "@/components/DcaCalc";
import { PageHead } from "@/components/Card";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "複合投資法（母子基金）試算" };

export default function MotherChildPage() {
  const { rows, latestAsof, funds: metas } = loadAll();
  // 原始基金＝平衡／組合／債券型；標的＝股票型；皆限新臺幣計價、非主動式 ETF、有交割天數
  const ok = rows.filter((r) => !r.isEtf && r.m && r.ccy === "新臺幣" && metas[r.id].settle_days != null);
  const toFund = (r: (typeof rows)[number]): CalcFund => {
    const m = metas[r.id];
    return { id: m.id, name: m.name, short: m.short, kind: m.kind, ccy: m.ccy, inception: m.inception, settle_days: m.settle_days,
      domestic: m.domestic, tw_eq_bal: m.tw_eq_bal, distributing: m.distributing, asof: r.m.asof };
  };
  const origins = ok.filter((r) => r.kind === "balanced" || r.kind === "combo" || r.kind === "bond").map(toFund);
  const stocks = ok.filter((r) => r.kind === "stock").map(toFund);
  return (
    <>
      <PageHead eyebrow="COMPOSITE · 複合投資法試算" title="複合投資法（母子基金）試算"
        desc={`先把資金單筆放進較穩健的原始基金（母基金），依約定日轉申購 1–5 檔股票型標的（子基金），標的獲利達停利點就回流原始基金。用基金真實的歷史淨值回測 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <MotherChildCalc origins={origins} stocks={stocks} latestAsof={latestAsof} />
      </Suspense>
    </>
  );
}
