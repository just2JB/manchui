const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const {
  getReservationEndAt,
  getRetentionExpiresAt,
  isPastReservationEnd,
} = require("./reservationRetention");
const { currentHourKst, todayKeyKst } = require("./scheduleDate");
const { validateDateAndHours } = require("./reservationSlot");
const { parseOptionalUserLimit, parseRequiredLimit } = require("./reservationLimits");

const kst = (text) => new Date(`${text}+09:00`);
const booking = { date: "2026-08-31", time: ["14", 15] };

test("종료 시각 · 보관 기한은 서버 타임존과 무관하게 한국 시각", () => {
  assert.equal(getReservationEndAt(booking).getTime(), kst("2026-08-31T16:00:00").getTime());
  assert.equal(
    getReservationEndAt({ date: "2026-12-31", time: [23] }).getTime(),
    kst("2027-01-01T00:00:00").getTime(),
  );
  assert.equal(isPastReservationEnd(booking, kst("2026-08-31T15:59:00")), false);
  assert.equal(isPastReservationEnd(booking, kst("2026-08-31T16:01:00")), true);
  // 새벽 예약: 세계 표준시로는 전날이라 달을 더할 때 하루가 어긋나기 쉽다
  assert.equal(
    getRetentionExpiresAt({ date: "2026-07-01", time: [2] }).getTime(),
    kst("2027-01-01T03:00:00").getTime(),
  );
  assert.equal(getReservationEndAt({ date: "2026-08-31", time: [] }), null);
});

test("한국 날짜 · 시각", () => {
  assert.equal(todayKeyKst(kst("2026-12-21T00:30:00").getTime()), "2026-12-21");
  assert.equal(currentHourKst(kst("2026-12-21T00:30:00").getTime()), 0);
  assert.equal(currentHourKst(kst("2026-12-21T23:59:00").getTime()), 23);
});

test("없는 날짜 · 지난 날짜 · 오늘의 지난 시간은 받지 않는다", () => {
  const now = kst("2026-12-21T15:01:00").getTime();
  const check = (date, time) => validateDateAndHours(date, time, now);
  assert.match(check("2026-12-99", [10]).message, /날짜 형식/);
  assert.match(check("2027-02-29", [10]).message, /날짜 형식/);
  assert.match(check(undefined, [10]).message, /날짜 형식/);
  assert.match(check("2026-12-20", [20]).message, /지난 날짜/);
  assert.match(check("2026-12-21", [14, 15]).message, /지난 시간/);
  assert.deepEqual(check("2026-12-21", ["16", 15]), { ok: true, hours: [15, 16] });
  assert.deepEqual(check("2026-12-22", [0]), { ok: true, hours: [0] });
  assert.match(check("2026-12-22", [9, 11]).message, /연속된/);
});

test("예약 제한 입력은 0~99 정수만 (빈 값을 0 으로 바꾸지 않는다)", () => {
  assert.equal(parseRequiredLimit(0), 0);
  assert.equal(parseRequiredLimit("3"), 3);
  assert.equal(parseRequiredLimit(99), 99);
  for (const bad of [null, undefined, "", " ", 2.5, "2.5", 150, -1, NaN, "abc", true, []]) {
    assert.equal(parseRequiredLimit(bad), null);
  }
  assert.equal(parseOptionalUserLimit(""), null);
  assert.equal(parseOptionalUserLimit("5"), 5);
  assert.equal(parseOptionalUserLimit(150), null);
});

// 같은 검사를 UTC · 한국 시간대에서 한 번씩 더 (운영 서버와 개발 컴퓨터의 시간대가 다르다)
if (!process.env.RESERVATION_TZ_CHILD) {
  for (const TZ of ["UTC", "Asia/Seoul"]) {
    test(`TZ=${TZ} 에서도 같은 결과`, () => {
      const env = { ...process.env, TZ, RESERVATION_TZ_CHILD: "1" };
      delete env.NODE_TEST_CONTEXT;
      execFileSync(process.execPath, [__filename], { env, stdio: "pipe" });
    });
  }
}
