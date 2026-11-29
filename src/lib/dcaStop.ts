/** 扣款基金改變後，停利轉入基金若與之相同或已不在可選清單，改為清單第一檔（無可選則為空字串）。 */
export function reconcileStopTo(stopTo: string, fundId: string, eligibleIds: string[]): string {
  const opts = eligibleIds.filter((id) => id !== fundId);
  return stopTo !== fundId && opts.includes(stopTo) ? stopTo : opts[0] ?? "";
}
