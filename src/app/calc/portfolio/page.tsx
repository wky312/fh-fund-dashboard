import { Suspense } from "react";
import PortfolioCalc from "@/components/PortfolioCalc";
import { PageHead } from "@/components/Card";
import { loadCalcFunds } from "@/lib/calcFunds";
import { ymd } from "@/lib/format";

export const metadata = { title: "組合試算" };

export default function PortfolioPage() {
  const { rows, latestAsof, funds: metas, toFund } = loadCalcFunds();
  // 各類型資格（單筆／定時定額／複合／月月領）在客戶端依基金欄位再細分；這裡只排除 ETF 與無交割天數、無淨值者。
  // 月月領的貨幣市場基金專戶（02）同在此列
  const funds = rows
    .filter((r) => !r.isEtf && r.m && metas[r.id].settle_days != null)
    .map(toFund);
  return (
    <>
      <PageHead eyebrow="PORTFOLIO · 組合試算" title="組合試算"
        desc={`自由組合多筆單筆、定時定額、複合投資法與月月領合約，每筆各自設定開始日，合併看整體資產、在途資金與每筆合約的表現，更貼近實際的帳戶狀況。 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <PortfolioCalc funds={funds} latestAsof={latestAsof} />
      </Suspense>
    </>
  );
}
