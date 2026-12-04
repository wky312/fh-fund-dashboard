import RangeReturns, { type RR } from "@/components/RangeReturns";
import { IDX_PREFIX, IDX_SECTION } from "@/lib/rangeIds";
import { PageHead } from "@/components/Card";
import { loadAll, loadBenchmarks } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "區間報酬" };

export default function ReturnsPage() {
  const { rows, groups, latestAsof } = loadAll();
  const data: RR[] = rows.map((r) => ({
    id: r.id, short: r.short, code: r.code, section: r.section, group: r.group, asof: r.m.asof,
    ytd: r.m.ytd, w1: r.m.w1, m1: r.m.m1, m3: r.m.m3, y1: r.m.y1, y2: r.m.y2,
    peer: groups[r.groupIdx].peer?.avg ?? {},
  }));
  // 基準指數（價格指數、不含息）：id 加前綴 idx-，日線在 public/data/bench/<id>.json
  for (const b of Object.values(loadBenchmarks())) {
    data.push({ id: `${IDX_PREFIX}${b.id}`, short: b.name, code: null, section: IDX_SECTION, group: "指數·不含息", asof: b.m.asof,
      ytd: b.m.ytd, w1: b.m.w1, m1: b.m.m1, m3: b.m.m3, y1: b.m.y1, y2: b.m.y2, peer: {} });
  }
  const sections = [...new Set(groups.map((g) => g.section)), IDX_SECTION];
  return (
    <>
      <PageHead eyebrow="RETURNS · 區間報酬" title="區間報酬"
        desc={`最新淨值日 ${ymd(latestAsof)} · 基金為還原（含息）報酬、指數為價格指數（不含息） · 海外基金淨值為 T+2，區間終點為各基金自己的最新淨值日`} />
      <RangeReturns rows={data} sections={sections} latestAsof={latestAsof} />
    </>
  );
}
