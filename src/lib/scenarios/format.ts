/** 歷史事件的文字格式（純函式，server / client 皆可用） */
export const fmtMonths = (n: number): string => {
  const y = Math.floor(n / 12), m = n % 12;
  return y > 0 ? (m ? `${y} 年 ${m} 個月` : `${y} 年`) : `${m} 個月`;
};

type RecoverInfo = { ongoing: boolean; recovered: boolean; recoverMonths: number | null; recoverDate: string | null };

/** 回本說明：一律附日期；從未虧損、尚未回本、進行中都分開說明 */
export function recoverText(r: RecoverInfo): string {
  const d = r.recoverDate ? r.recoverDate.replaceAll("-", "/") : "";
  if (r.recovered) {
    if (!r.recoverMonths) return "期間未出現虧損";
    return `${d} 回本（${fmtMonths(r.recoverMonths)}）${r.ongoing ? "・事件進行中" : ""}`;
  }
  return r.ongoing ? "進行中，尚未回本" : "迄今尚未回本";
}

const tightMonths = (n: number) => {
  const y = Math.floor(n / 12), m = n % 12;
  return y > 0 ? `${y}年${m ? `${m}個月` : ""}` : `${m}個月`;
};
/** 精簡摘要用的回本說明（不含日期、無空格）：「3年6個月回本」「期間未出現虧損」「尚未回本」 */
export function recoverShort(r: { ongoing: boolean; recovered: boolean; recoverMonths: number | null }): string {
  if (r.recovered) return r.recoverMonths ? `${tightMonths(r.recoverMonths)}回本` : "期間未出現虧損";
  return r.ongoing ? "進行中，尚未回本" : "尚未回本";
}
