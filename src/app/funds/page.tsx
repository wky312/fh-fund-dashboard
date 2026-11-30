import fs from "node:fs";
import path from "node:path";
import FundTable from "@/components/FundTable";
import { PageHead } from "@/components/Card";
import { loadAll, loadBenchmarks } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "基金總覽" };

export default function FundsPage() {
  const { rows, groups, latestAsof, generatedAt } = loadAll();
  let scaleYm: string | null = null;
  try {
    scaleYm = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/scale_sitca.json"), "utf-8")).ym;
  } catch {}
  return (
    <>
      <PageHead eyebrow="FUNDS · 基金總覽" title="基金總覽"
        desc={`復華投信共同基金與主動式 ETF · 最新淨值日 ${ymd(latestAsof)} · 更新 ${generatedAt.slice(0, 16).replace("T", " ")}`} />
      <FundTable rows={rows} groups={groups} latestAsof={latestAsof} scaleYm={scaleYm} benchmarks={loadBenchmarks()} />
    </>
  );
}
