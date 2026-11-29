"use client";

import { useState, type ComponentProps } from "react";
import TxnTable from "./TxnTable";

/** 交易明細摺疊區：展開後才渲染表格（資料量大時避免每次試算都重繪整張表） */
export default function TxnDetails({ title, ...props }: { title: string } & ComponentProps<typeof TxnTable>) {
  const [open, setOpen] = useState(false);
  return (
    <details className="border-y border-line py-3 text-xs text-t2" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer select-none text-[13px] font-medium text-t1">{title}＋</summary>
      <div className="mt-3">{open && <TxnTable {...props} />}</div>
    </details>
  );
}
