import fs from "node:fs";
import path from "node:path";
import FundTable from "@/components/FundTable";
import { loadAll } from "@/lib/data";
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
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-t1">基金總覽</h1>
        <p className="mt-1 text-xs text-t3">
          復華投信共同基金與主動式 ETF · 最新淨值日 {ymd(latestAsof)} · 更新 {generatedAt.slice(0, 16).replace("T", " ")}
        </p>
      </div>
      <FundTable rows={rows} groups={groups} latestAsof={latestAsof} scaleYm={scaleYm} />
    </>
  );
}
