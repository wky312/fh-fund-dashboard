import { Suspense } from "react";
import MotherChildCalc from "@/components/MotherChildCalc";
import { PageHead } from "@/components/Card";
import { loadCalcFunds } from "@/lib/calcFunds";
import { ymd } from "@/lib/format";
import { mcPresets } from "@/lib/portfolios";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "複合投資法（母子基金）試算" };

export default async function MotherChildPage() {
  const { rows, latestAsof, funds: metas, toFund } = loadCalcFunds();
  // 原始基金＝平衡／組合／債券型；標的＝股票型；皆限新臺幣計價、非主動式 ETF、有交割天數
  const ok = rows.filter((r) => !r.isEtf && r.m && r.ccy === "新臺幣" && metas[r.id].settle_days != null);
  const origins = ok.filter((r) => r.kind === "balanced" || r.kind === "combo" || r.kind === "bond").map(toFund);
  const stocks = ok.filter((r) => r.kind === "stock").map(toFund);
  const presets = mcPresets((await getSettings()).portfolios.items, new Set(origins.map((f) => f.id)), new Set(stocks.map((f) => f.id)));
  return (
    <>
      <PageHead eyebrow="COMPOSITE · 複合投資法試算" title="複合投資法（母子基金）試算"
        desc={`先把資金單筆放進較穩健的原始基金（母基金），依約定日轉申購 1–5 檔股票型標的（子基金），標的獲利達停利點就回流原始基金。用基金真實的歷史淨值回測 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <MotherChildCalc origins={origins} stocks={stocks} latestAsof={latestAsof} presets={presets} />
      </Suspense>
    </>
  );
}
