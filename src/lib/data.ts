import fs from "node:fs";
import path from "node:path";
import type { FundsFile, Group, NavSeries, Row, Scale } from "./types";

const PUB = path.join(process.cwd(), "public/data");
const readJson = <T,>(p: string): T => JSON.parse(fs.readFileSync(p, "utf-8")) as T;

export function loadAll() {
  const f = readJson<FundsFile>(path.join(PUB, "funds.json"));
  let scale: Record<string, Scale> = {};
  try { scale = readJson<{ funds: Record<string, Scale> }>(path.join(PUB, "scale_sitca.json")).funds; } catch {}
  const rows: Row[] = [];
  f.universe.groups.forEach((g: Group, gi: number) => {
    for (const id of g.funds) {
      const meta = f.universe.funds[id]; const m = f.metrics[id];
      if (!meta || !m) continue;
      rows.push({ id, name: meta.name, short: meta.short, code: meta.code, rr: meta.rr, ccy: meta.ccy,
        kind: meta.kind, isEtf: meta.url_kind === "etf",
        section: g.section, group: g.label, groupIdx: gi, m, scale: scale[id] ?? null });
    }
  });
  return { generatedAt: f.generated_at, groups: f.universe.groups, funds: f.universe.funds, metrics: f.metrics, rows,
    latestAsof: rows.map((r) => r.m.asof).sort().at(-1) ?? "" };
}

export function loadNav(id: string): NavSeries {
  return readJson<NavSeries>(path.join(PUB, "nav", `${id}.json`));
}
