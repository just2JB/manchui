import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDateKey,
  isConsecutiveHours,
  isPastDateKey,
  startOfDay,
  startOfMonth,
} from "./reservationDates.js";

test("날짜 키는 0을 채운 YYYY-MM-DD", () => {
  assert.equal(formatDateKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("달의 1일 · 그날 0시", () => {
  assert.deepEqual(startOfMonth(new Date(2026, 11, 25, 13)), new Date(2026, 11, 1));
  assert.equal(startOfDay(new Date(2026, 11, 25, 13, 30)), new Date(2026, 11, 25).getTime());
});

test("지난 날짜 판별", () => {
  assert.equal(isPastDateKey("2026-12-24", "2026-12-25"), true);
  assert.equal(isPastDateKey("2026-12-25", "2026-12-25"), false);
  assert.equal(isPastDateKey("2027-01-01", "2026-12-25"), false);
  assert.equal(isPastDateKey("2025-12-31", "2026-01-01"), true);
  // 모양이 다르면 지난 날로 보지 않는다 (예전 관리자 화면과 같게)
  assert.equal(isPastDateKey("2026-12-24T00:00:00.000Z", "2026-12-25"), false);
  assert.equal(isPastDateKey(undefined, "2026-12-25"), false);
});

test("이어진 시간만 한 예약", () => {
  assert.equal(isConsecutiveHours([]), true);
  assert.equal(isConsecutiveHours([14]), true);
  assert.equal(isConsecutiveHours([15, 13, 14]), true);
  assert.equal(isConsecutiveHours([13, 15]), false);
});
