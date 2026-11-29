import { expect, test } from "vitest";
import { reconcileStopTo } from "../dcaStop";

test("停利轉入基金：與扣款基金相同或不在清單時改成第一個可選", () => {
  const ids = ["a", "b", "c"];
  expect(reconcileStopTo("b", "b", ids)).toBe("a");
  expect(reconcileStopTo("x", "c", ids)).toBe("a");
  expect(reconcileStopTo("a", "a", ids)).toBe("b");
  expect(reconcileStopTo("b", "c", ids)).toBe("b");
  expect(reconcileStopTo("b", "b", ["b"])).toBe("");
});
