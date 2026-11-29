import type { FundInfo, Market } from "./market";
import type { CompositeSpec, ContractSpec, DcaSpec, MonthlySpec } from "./specs";

function info(m: Market, id: string): FundInfo | null {
  try {
    return m.fund(id);
  } catch {
    return null;
  }
}

const isInt = (x: number) => Number.isInteger(x);
const badFee = (x: number) => !Number.isFinite(x) || x < 0 || x > 5;
const FEE_MSG = "手續費率需介於 0% 至 5%";

/** 各類型涉及的基金（用於成立日檢查）。 */
function relatedFunds(spec: ContractSpec): string[] {
  switch (spec.type) {
    case "lump":
      return [spec.fund];
    case "dca":
      return spec.stop ? [spec.fund, spec.stop.to] : [spec.fund];
    default:
      return [spec.origin, ...spec.targets.map((t) => t.fund)];
  }
}

/** 共用：開始日 ≤ 結束日；開始日不早於各基金成立日／首個淨值日。 */
function checkDates(spec: ContractSpec, m: Market, end: string, out: string[]): void {
  if (spec.start > end) out.push("開始日不可晚於結束日");
  const startIdx = m.cal.onOrAfter(spec.start);
  const seen = new Set<string>();
  for (const id of relatedFunds(spec)) {
    if (seen.has(id)) continue;
    seen.add(id);
    const f = info(m, id);
    if (!f) continue;
    if (spec.start < f.inception || startIdx < 0 || m.firstIdx(id) > startIdx || m.firstIdx(id) < 0) {
      out.push(`${f.name} 成立於 ${f.inception}，開始日不可早於此日`);
    }
  }
}

function checkDca(spec: DcaSpec, m: Market, out: string[]): void {
  const f = info(m, spec.fund);
  if (!f || (f.kind !== "stock" && f.kind !== "balanced") || f.ccy !== "新臺幣") out.push("此基金不提供定時定額試算");
  if (badFee(spec.feePct)) out.push(FEE_MSG);
  if (!Number.isFinite(spec.amount) || spec.amount < 3000) out.push("每次扣款金額不得低於新臺幣 3,000 元");
  else if (spec.amount % 1000 !== 0) out.push("每次扣款金額須為新臺幣千元的整數倍");
  if (!spec.days.length) out.push("請至少選擇一個每月扣款日");
  else if (spec.days.some((d) => !isInt(d) || d < 1 || d > 31)) out.push("每月扣款日須為 1 至 31 的整數");
  if (spec.double && (!isInt(spec.double.r) || spec.double.r > -5)) {
    out.push("加倍扣款的跌幅門檻須為整數且不高於 -5%");
  }
  if (spec.stop) {
    const { tp, to } = spec.stop;
    if (!isInt(tp) || tp < 5) out.push("停利點須為不低於 5% 的整數");
    if (badFee(spec.stop.feePct)) out.push(FEE_MSG);
    if (to === spec.fund) out.push("停利轉申購基金不得與扣款基金相同");
    const t = info(m, to);
    if (!t) out.push("停利轉申購基金不存在");
    else {
      if (t.kind === "stock") out.push("停利轉申購基金不得為股票型");
      if (t.distributing) out.push("停利轉申購基金不得為可分配收益型");
      if (t.ccy !== "新臺幣") out.push("停利轉申購基金須為新臺幣計價");
    }
  }
}

function checkComposite(spec: CompositeSpec | MonthlySpec, m: Market, out: string[]): void {
  const o = info(m, spec.origin);
  if (!o || !["balanced", "combo", "bond"].includes(o.kind) || o.ccy !== "新臺幣") out.push("此基金不提供複合投資法試算");
  if (!Number.isFinite(spec.initial) || spec.initial < 240000) out.push("原始基金首次申購金額不得低於新臺幣 240,000 元");
  if (!spec.days.length) out.push("請至少選擇一個每月轉申購日");
  else if (spec.days.some((d) => !isInt(d) || d < 1 || d > 31)) out.push("每月轉申購日須為 1 至 31 的整數");
  if (badFee(spec.feePct) || badFee(spec.switchFeePct) || badFee(spec.stopFeePct)) out.push(FEE_MSG);
  const ts = spec.targets;
  if (ts.length < 1 || ts.length > 5) out.push("轉申購標的須為一至五檔");
  if (new Set(ts.map((t) => t.fund)).size !== ts.length) out.push("轉申購標的不得重複");
  for (const t of ts) {
    if (t.fund === spec.origin) out.push("轉申購標的不得與原始基金重複");
    const f = info(m, t.fund);
    if (!f || f.kind !== "stock" || f.ccy !== "新臺幣") out.push("此基金不提供複合投資法試算");
    if (!Number.isFinite(t.amount) || t.amount < 3000) out.push("每檔每次轉申購金額不得低於新臺幣 3,000 元");
    if (t.tp !== null && (!isInt(t.tp) || t.tp < 1)) out.push("停利點需至少為 1%，且須為整數");
  }
  if (spec.mode === "custom" && (spec.r === undefined || !isInt(spec.r) || spec.r > -5)) {
    out.push("自訂型態的跌幅門檻須為整數且不高於 -5%");
  }
}

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function checkMonthly(spec: MonthlySpec, m: Market, out: string[]): void {
  if (spec.payDay !== 1 && spec.payDay !== 15) out.push("每月領回日須為 1 日或 15 日");
  const firstPayDate = `${spec.firstPay}-${String(spec.payDay).padStart(2, "0")}`;
  if (firstPayDate < addDays(spec.start, 30)) out.push("首次領回日須為授權生效日起滿三十日後");
  const { payAmount: a } = spec;
  if (!Number.isFinite(a) || a < 1000 || a % 1000 !== 0) out.push("每月領回金額須為新臺幣千元的整數倍，且不得低於 1,000 元");
  else if (a > spec.initial * 0.02) out.push("每月領回金額不得超過首次申購金額的 2%");
  if (!isInt(spec.multiple) || spec.multiple < 2 || spec.multiple > 24) out.push("提撥倍數須為 2 倍至 24 倍的整數");
  const startIdx = m.cal.onOrAfter(spec.start);
  if (!info(m, "02") || startIdx < 0 || m.firstIdx("02") < 0 || m.firstIdx("02") > startIdx) {
    out.push("貨幣市場基金於開始日尚無淨值，無法試算月月領");
  }
}

/** 回傳錯誤訊息（空陣列＝通過）；訊息為繁體中文，可直接顯示。 */
export function validate(spec: ContractSpec, m: Market, end: string): string[] {
  const out: string[] = [];
  checkDates(spec, m, end, out);
  if (spec.type === "dca") checkDca(spec, m, out);
  if (spec.type === "composite" || spec.type === "monthly") checkComposite(spec, m, out);
  if (spec.type === "monthly") checkMonthly(spec, m, out);
  return out;
}
