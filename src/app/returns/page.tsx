import RangeReturns, { type RR } from "@/components/RangeReturns";
import { loadAll } from "@/lib/data";
import { ymd } from "@/lib/format";

export const metadata = { title: "區間報酬" };

export default function ReturnsPage() {
  const { rows, groups, latestAsof } = loadAll();
  const data: RR[] = rows.map((r) => ({
    id: r.id, short: r.short, section: r.section, group: r.group, asof: r.m.asof,
    ytd: r.m.ytd, w1: r.m.w1, m1: r.m.m1, m3: r.m.m3, y1: r.m.y1, y2: r.m.y2,
    peer: groups[r.groupIdx].peer?.avg ?? {},
  }));
  const sections = [...new Set(groups.map((g) => g.section))];
  return (
    <>
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-t1">區間報酬</h1>
        <p className="mt-1 text-xs text-t3">最新淨值日 {ymd(latestAsof)} · 還原（含息）報酬 · 海外基金淨值為 T+2，區間終點為各基金自己的最新淨值日</p>
      </div>
      <RangeReturns rows={data} sections={sections} latestAsof={latestAsof} />
    </>
  );
}
