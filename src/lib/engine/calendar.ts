export type Calendar = {
  d: string[];
  /** 第一個 >= date 的索引；沒有則 -1 */
  onOrAfter(date: string): number;
  /** 最後一個 <= date 的索引；沒有則 -1 */
  onOrBefore(date: string): number;
};

export function makeCalendar(d: string[]): Calendar {
  // lower bound: 第一個 >= date 的位置（可能等於 d.length）
  const lower = (date: string) => {
    let lo = 0;
    let hi = d.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (d[mid] < date) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return {
    d,
    onOrAfter(date) {
      const i = lower(date);
      return i < d.length ? i : -1;
    },
    onOrBefore(date) {
      const i = lower(date);
      if (i < d.length && d[i] === date) return i;
      return i - 1; // 無則 -1
    },
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * 約定日排程：每個 (年,月,日) 只在該月有此日時產生，順延到 onOrAfter；
 * 早於 d[fromIdx]（契約起日）者丟棄；落在 [fromIdx,toIdx] 外者丟棄；回傳升冪去重索引。
 */
export function scheduleIdx(
  cal: Calendar,
  fromIdx: number,
  toIdx: number,
  monthDays: number[],
): number[] {
  const d = cal.d;
  if (fromIdx < 0 || fromIdx >= d.length || toIdx < fromIdx) return [];
  let y = Number(d[0].slice(0, 4));
  let m = Number(d[0].slice(5, 7));
  const yEnd = Number(d[d.length - 1].slice(0, 4));
  const mEnd = Number(d[d.length - 1].slice(5, 7));
  const out = new Set<number>();
  while (y < yEnd || (y === yEnd && m <= mEnd)) {
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (const day of monthDays) {
      if (day < 1 || day > dim) continue;
      const date = `${y}-${pad(m)}-${pad(day)}`;
      if (date < d[fromIdx]) continue;
      const i = cal.onOrAfter(date);
      if (i >= fromIdx && i <= toIdx) out.add(i);
    }
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
  return [...out].sort((a, b) => a - b);
}
