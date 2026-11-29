"use client";

import { useMemo, useState } from "react";
import type { Calendar } from "@/lib/engine/calendar";
import type { Txn, TxnTag } from "@/lib/engine/ledger";
import { fmt, ymd } from "@/lib/format";
import type { FundMeta } from "@/lib/types";

const TAG: Record<TxnTag, string> = {
  buy: "申購", debit: "定期扣款", debit2x: "加倍扣款", switch: "轉換", switch2x: "加倍轉換", switch3x: "三倍轉換",
  stop: "停利贖回", provision: "提撥專戶", payout: "領回", dividend: "配息", settle: "轉申購入帳",
};

const CAP = 300;

type FundLite = Pick<FundMeta, "id" | "short">;

/** 交易明細。priceDate ≠ date 時於「計價日」欄標示 T+N（需傳 cal 才算得出營業日差）。 */
export default function TxnTable({ txns, funds, contracts, cal }: {
  txns: Txn[]; funds: Record<string, FundLite>; contracts?: Record<string, string>; cal?: Calendar;
}) {
  const [selRaw, setSel] = useState("");
  const [all, setAll] = useState(false);
  const sel = contracts && selRaw in contracts ? selRaw : ""; // 所選合約已不存在時回到「全部」
  const filtered = useMemo(() => (sel ? txns.filter((t) => t.contract === sel) : txns), [txns, sel]);
  const rows = all ? filtered : filtered.slice(0, CAP);
  const tn = (t: Txn) => {
    if (t.priceDate === t.date) return "";
    if (!cal) return "（在途）";
    const a = cal.onOrAfter(t.date), b = cal.onOrAfter(t.priceDate);
    return a >= 0 && b >= 0 ? `（T+${b - a}）` : "（在途）";
  };
  return (
    <div className="flex flex-col gap-2">
      {contracts && (
        <select value={sel} onChange={(e) => setSel(e.target.value)} className="inp w-auto self-start" aria-label="依合約篩選">
          <option value="">全部合約</option>
          {Object.entries(contracts).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      )}
      <div className="max-h-96 overflow-auto">
        <table className="num w-full min-w-[640px] text-[11.5px]">
          <thead><tr className="sticky top-0 bg-background text-[11px] text-t3">
            <th className="py-1 text-left font-normal">日期</th>
            {contracts && <th className="py-1 text-left font-normal">合約</th>}
            <th className="py-1 text-left font-normal">類型</th><th className="py-1 text-left font-normal">基金</th>
            <th className="py-1 text-right font-normal">金額</th><th className="py-1 text-right font-normal">手續費</th>
            <th className="py-1 text-right font-normal">單位數</th><th className="py-1 text-right font-normal">淨值</th>
            <th className="py-1 text-right font-normal">計價日</th>
          </tr></thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={i} className="border-t border-line" title={t.note}>
                <td className="py-1 text-t1">{ymd(t.date)}</td>
                {contracts && <td className="py-1 text-t2">{contracts[t.contract] ?? t.contract}</td>}
                <td className="py-1 font-sans text-t2">{TAG[t.tag]} <span className="text-[10px] text-t3">{t.tag}</span></td>
                <td className="py-1 font-sans text-t2">{funds[t.fund]?.short ?? t.fund}</td>
                <td className="py-1 text-right">{fmt(t.amount, 0)}</td>
                <td className="py-1 text-right text-t3">{t.fee ? fmt(t.fee, 0) : "—"}</td>
                <td className="py-1 text-right">{fmt(t.units, 3)}</td>
                <td className="py-1 text-right">{fmt(t.price, 4)}</td>
                <td className="py-1 text-right text-t2">{ymd(t.priceDate)}<span className="text-t3">{tn(t)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > CAP && (
        <button type="button" className="chip self-start" onClick={() => setAll((v) => !v)}>
          {all ? `只顯示前 ${CAP} 筆` : `顯示全部 ${filtered.length} 筆（目前 ${CAP} 筆）`}
        </button>
      )}
    </div>
  );
}
