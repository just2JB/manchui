import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBookedHoursByDate,
  buildSelectionEntries,
  withoutBookedHours,
} from "./practiceAvailabilityUtils.js";

test("여러 개를 만들다 일부만 성공하면 만들어진 시간은 고른 목록에서 빠진다", () => {
  const dates = ["2026-12-30", "2026-12-31"];
  const picked = { "2026-12-30": [14, 15, 19, 20], "2026-12-31": [10] };
  const booked = buildBookedHoursByDate(
    [
      { date: "2026-12-30", time: "14:00–16:00" },
      { date: "2026-12-31", time: "10:00–11:00" },
    ],
    dates,
  );
  const left = withoutBookedHours(picked, booked);
  assert.deepEqual(left, { "2026-12-30": [19, 20] });
  assert.deepEqual(
    buildSelectionEntries(left, dates, [], [], ["a"]).map((entry) => entry.time),
    ["19:00–21:00"],
  );
});

test("잡힌 연습이 없으면 고른 시간 그대로", () => {
  const picked = { "2026-12-30": [14] };
  assert.deepEqual(withoutBookedHours(picked, null), picked);
  assert.deepEqual(withoutBookedHours({}, null), {});
});
