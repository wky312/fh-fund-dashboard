import { Suspense } from "react";
import MonthlyCalc from "@/components/MonthlyCalc";
import type { CalcFund } from "@/components/DcaCalc";
import { PageHead } from "@/components/Card";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";
import { MM_FUND } from "@/lib/monthly";

export const metadata = { title: "月月領試算" };

export default function MonthlyPage() {
  const { rows, latestAsof, funds: metas } = loadAll();
  // 與複合投資法相同的資格；另需貨幣市場基金（專戶）有淨值
  const ok = rows.filter((r) => !r.isEtf && r.m && r.ccy === "新臺幣" && metas[r.id].settle_days != null);
  const toFund = (r: (typeof rows)[number]): CalcFund => {
    const m = metas[r.id];
    return { id: m.id, name: m.name, short: m.short, kind: m.kind, ccy: m.ccy, inception: m.inception, settle_days: m.settle_days,
      domestic: m.domestic, tw_eq_bal: m.tw_eq_bal, distributing: m.distributing, asof: r.m.asof };
  };
  const origins = ok.filter((r) => r.kind === "balanced" || r.kind === "combo" || r.kind === "bond").map(toFund);
  const stocks = ok.filter((r) => r.kind === "stock").map(toFund);
  const mmRow = ok.find((r) => r.id === MM_FUND);
  return (
    <>
      <PageHead eyebrow="MONTHLY PAYOUT · 月月領試算" title="月月領試算"
        desc={`原始基金單筆投入、每月轉申購股票型標的，並自動提撥到貨幣市場基金專戶，每月固定領回。依「金複合月月領」約定規則回測，看能領多久、資產怎麼變化。 · 淨值資料至 ${ymd(latestAsof)}`} />
      {mmRow ? (
        <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
          <MonthlyCalc origins={origins} stocks={stocks} mm={toFund(mmRow)} latestAsof={latestAsof} />
        </Suspense>
      ) : <div className="py-16 text-center text-xs text-t3">貨幣市場基金資料暫缺，無法試算。</div>}
    </>
  );
}
