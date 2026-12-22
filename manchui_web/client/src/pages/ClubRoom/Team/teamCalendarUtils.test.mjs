import test from "node:test";
import assert from "node:assert/strict";
import { isPracticeEnded } from "./teamCalendarUtils.js";

const at = (hour, minute = 0, day = 21) => new Date(2026, 11, day, hour, minute);
const practice = (time, date = "2026-12-21") => ({ date, time });

test("오늘 연습은 끝 시각이 지나면 끝난 것", () => {
  assert.equal(isPracticeEnded(practice("10:00–12:00"), at(11, 59)), false);
  assert.equal(isPracticeEnded(practice("10:00–12:00"), at(12)), true);
  assert.equal(isPracticeEnded(practice("10:00 - 12:30", "2026. 12. 21"), at(12, 10)), false);
  assert.equal(isPracticeEnded(practice("10:00–12:00", "2026-12-22"), at(23)), false);
  assert.equal(isPracticeEnded(practice("10:00–12:00", "2026-12-20"), at(0)), true);
});

test("끝이 00:00 이면 그날 24시", () => {
  assert.equal(isPracticeEnded(practice("22:00–00:00"), at(23, 59)), false);
  assert.equal(isPracticeEnded(practice("22:00–00:00"), at(0, 0, 22)), true);
});

test("시간을 읽을 수 없으면 그날이 지날 때까지 남긴다", () => {
  for (const time of ["", undefined, "시간 미정"]) {
    assert.equal(isPracticeEnded(practice(time), at(23, 59)), false);
    assert.equal(isPracticeEnded(practice(time), at(0, 0, 22)), true);
  }
  assert.equal(isPracticeEnded(practice("10:00–12:00", null), at(23)), false);
});
