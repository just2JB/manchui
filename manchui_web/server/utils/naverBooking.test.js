const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseBookingUrl, buildBookingUrl, parseBizItems, parseSchedule } = require("./naverBooking");

const slot = (time, stock, booked, extra) => ({
  unitStartTime: `2026-12-24 ${time}:00`,
  unitStock: stock,
  unitBookingCount: booked,
  isUnitSaleDay: true,
  isUnitBusinessDay: true,
  ...extra,
});
const schedule = (hourly) => ({ data: { schedule: { bizItemSchedule: { hourly } } } });

test("예약 페이지 주소에서 번호를 뽑는다", () => {
  const url = "https://m.booking.naver.com/booking/10/bizes/123456/items/7890?startDate=2026-12-24";
  assert.deepEqual(parseBookingUrl(url), { businessTypeId: 10, businessId: "123456", bizItemId: "7890" });
  assert.equal(parseBookingUrl("https://booking.naver.com/booking/10/bizes/123456").bizItemId, null);
});

test("다른 사이트 · 짧은 주소 · 비슷한 이름의 주소는 받지 않는다", () => {
  for (const url of [
    "",
    "이젠스튜디오",
    "https://naver.me/abcd",
    "https://map.naver.com/p/entry/place/1",
    "https://booking.naver.com.evil.com/booking/10/bizes/1",
    "https://evil.com/?x=https://booking.naver.com/booking/10/bizes/1",
  ]) {
    assert.equal(parseBookingUrl(url), null, url);
  }
});

test("저장한 번호로 예약 주소를 다시 만든다", () => {
  const studio = { businessTypeId: 10, businessId: "123456" };
  assert.equal(buildBookingUrl(studio), "https://m.booking.naver.com/booking/10/bizes/123456");
  assert.equal(buildBookingUrl(studio, "7"), "https://m.booking.naver.com/booking/10/bizes/123456/items/7");
  assert.equal(buildBookingUrl({ businessId: null }), "");
});

test("남은 자리가 있고 판매 · 영업하는 시간만 빈 시간", () => {
  const slots = parseSchedule(
    schedule([
      slot("20:00", 1, 0),
      slot("19:00", 1, 1),
      slot("21:00", 1, 0, { isUnitSaleDay: false }),
      slot("22:00", 1, 0, { isUnitBusinessDay: false }),
    ]),
    "2026-12-24",
  );
  assert.deepEqual(slots, [
    { start: 19 * 60, free: false },
    { start: 20 * 60, free: true },
    { start: 21 * 60, free: false },
    { start: 22 * 60, free: false },
  ]);
});

test("다른 날짜의 칸은 빼고, 그 날짜 시간표가 없으면 마감이 아니라 오류", () => {
  const other = { ...slot("19:00", 1, 0), unitStartTime: "2026-12-25 19:00:00" };
  assert.deepEqual(parseSchedule(schedule([other, slot("18:00", 1, 0)]), "2026-12-24"), [{ start: 18 * 60, free: true }]);
  assert.throws(() => parseSchedule(schedule([other]), "2026-12-24"), { kind: "empty" });
  assert.throws(() => parseSchedule(schedule([]), "2026-12-24"), { kind: "empty" });
});

test("형식이 바뀌면 빈 방으로 짐작하지 않고 오류", () => {
  const bad = [
    {},
    { data: { schedule: null } },
    schedule([{ ...slot("19:00", 1, 0), unitStock: undefined }]),
    schedule([{ ...slot("19:00", 1, 0), isUnitSaleDay: undefined }]),
    schedule([{ ...slot("19:00", 1, 0), isUnitBusinessDay: undefined }]),
    schedule([{ ...slot("19:00", 1, 0), unitStartTime: "7시" }]),
  ];
  for (const payload of bad) assert.throws(() => parseSchedule(payload, "2026-12-24"), { kind: "format" });
  assert.throws(() => parseSchedule({ errors: [{ message: "x" }] }, "2026-12-24"), { kind: "rejected" });
  assert.throws(() => parseBizItems({ data: { bizItems: [{ name: "E2" }] } }), { kind: "format" });
});

test("방 목록", () => {
  const payload = { data: { bizItems: [{ bizItemId: 11, name: " E2 댄스연습실 ", isClosedBooking: false }] } };
  assert.deepEqual(parseBizItems(payload), [{ bizItemId: "11", name: "E2 댄스연습실", closed: false }]);
});
