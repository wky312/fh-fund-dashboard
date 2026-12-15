import { Suspense } from "react";
import DcaCalc, { type CalcFund } from "@/components/DcaCalc";
import { PageHead } from "@/components/Card";
import { loadCalcFunds } from "@/lib/calcFunds";
import { ymd } from "@/lib/format";
import { dcaPresets } from "@/lib/portfolios";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "定期定額試算" };

export default async function DcaPage() {
  const { rows, latestAsof, funds: metas, toFund } = loadCalcFunds();
  // 試算只開放股票型與平衡型「基金」（組合型、債券型、貨幣型與主動式 ETF 不列入）
  // 另外附上「停利轉申購」可選的基金（非股票型、非可分配收益型、新臺幣、非 ETF）；只送引擎需要的欄位
  const funds: CalcFund[] = rows
    .filter((r) => !r.isEtf && r.m && metas[r.id].settle_days != null)
    .filter((r) => r.kind === "stock" || r.kind === "balanced" || (!metas[r.id].distributing && (!r.ccy || r.ccy === "新臺幣")))
    .map(toFund);
  const presets = dcaPresets((await getSettings()).portfolios.items,
    new Set(funds.filter((f) => (f.kind === "stock" || f.kind === "balanced") && (!f.ccy || f.ccy === "新臺幣")).map((f) => f.id)));
  return (
    <>
      <PageHead eyebrow="DCA · 定期定額試算" title="定期定額試算"
        desc={`用基金真實的歷史淨值回測：每月固定日期投入，看累積成果 · 淨值資料至 ${ymd(latestAsof)}`} />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}>
        <DcaCalc funds={funds} latestAsof={latestAsof} presets={presets} />
      </Suspense>
    </>
  );
}
