import { expect, test } from "vitest";
import { makeCalendar, scheduleIdx } from "../calendar";
import { money, units } from "../round";

const cal = makeCalendar(["2026-01-29","2026-01-30","2026-02-02","2026-02-03","2026-02-27","2026-03-02","2026-03-30","2026-03-31"]);
test("29–31 在無該日的月份不執行", () => {
  expect(scheduleIdx(cal, 0, 7, [31]).map(i => cal.d[i])).toEqual(["2026-02-02" /* 1/31 週六順延 */, "2026-03-31"]);
});
test("連續假日順延到同一天只留一筆", () => {
  expect(scheduleIdx(cal, 0, 7, [31, 1]).map(i => cal.d[i])).toEqual(["2026-02-02", "2026-03-02", "2026-03-31"]);
});
test("fromIdx 之前的約定日丟棄；2 月無 30 日", () => {
  expect(scheduleIdx(cal, 2, 7, [30]).map(i => cal.d[i])).toEqual(["2026-03-30"]);
});
test("約定日早於契約起日 d[fromIdx] 不執行", () => {
  expect(scheduleIdx(cal, 2, 7, [31]).map(i => cal.d[i])).toEqual(["2026-03-31"]);
});
test("money / units", () => { expect(money(5024.63)).toBe(5025); expect(units(507.54)).toBe(507.5); });
