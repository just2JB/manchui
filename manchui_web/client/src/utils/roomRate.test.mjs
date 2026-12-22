import assert from "node:assert/strict";
import { test } from "node:test";
import { costFor, perPerson, rateAt, rateLabel } from "./roomRate.js";

const room = {
  hourlyRate: 0,
  tiers: [
    { people: 2, hourlyRate: 12000 },
    { people: 4, hourlyRate: 14000 },
    { people: 10, hourlyRate: 20000 },
  ],
};
/** 낮에는 싸고 밤 22시~다음 날 6시는 비싸다. 밤에는 5명부터 더 비싸다 */
const timed = {
  hourlyRate: 10000,
  tiers: [
    { people: 1, startHour: 9, endHour: 18, hourlyRate: 7000 },
    { people: 1, startHour: 22, endHour: 6, hourlyRate: 15000 },
    { people: 5, startHour: 22, endHour: 6, hourlyRate: 18000 },
  ],
};

test("인원에 맞는 줄의 요금을 쓴다", () => {
  assert.deepEqual([1, 2, 4, 9, 10, 30].map((n) => rateAt(room, { day: 3, hour: 12 }, n)), [12000, 12000, 14000, 14000, 20000, 20000]);
  assert.equal(rateAt({ ...room, hourlyRate: 9000 }, { day: 3, hour: 12 }, 1), 9000);
  assert.equal(rateAt({ hourlyRate: 10000 }, { day: 3, hour: 12 }, 5), 10000);
  assert.equal(rateAt({}, { day: 3, hour: 12 }, 5), 0);
});

test("시간대가 맞는 줄이 먼저, 없으면 모든 시간 줄이나 기본 요금", () => {
  assert.deepEqual([8, 9, 17, 18, 21, 22, 0, 5, 6].map((h) => rateAt(timed, { day: 3, hour: h }, 2)), [10000, 7000, 7000, 10000, 10000, 15000, 15000, 15000, 10000]);
  assert.equal(rateAt(timed, { day: 3, hour: 23 }, 5), 18000);
  // 모든 시간 줄은 인원이 더 맞아도 시간대 줄보다 뒤다
  assert.equal(rateAt({ tiers: [{ people: 5, hourlyRate: 9000 }, { people: 1, startHour: 18, endHour: 24, hourlyRate: 11000 }] }, { day: 3, hour: 20 }, 5), 11000);
});

test("시간대가 바뀌는 연습은 시간마다 따로 더한다", () => {
  assert.equal(costFor(timed, "2026-12-23", 17 * 60, 19 * 60, 2), 17000);
  assert.equal(costFor(timed, "2026-12-23", 17 * 60 + 30, 18 * 60 + 30, 2), 8500);
  assert.equal(costFor(timed, "2026-12-23", 21 * 60, 26 * 60, 2), 70000);
  assert.equal(costFor(room, "2026-12-23", 19 * 60, 21 * 60, 10), 40000);
});

test("요금을 모르는 시간이 섞이면 금액을 내지 않는다", () => {
  const nightOnly = { hourlyRate: 0, tiers: [timed.tiers[1]] };
  assert.equal(costFor(nightOnly, "2026-12-23", 22 * 60, 24 * 60, 2), 30000);
  assert.equal(costFor(nightOnly, "2026-12-23", 21 * 60, 23 * 60, 2), 0);
});

/** 주말만 비싸고, 주말 밤은 더 비싸다 */
const weekly = {
  hourlyRate: 8500,
  tiers: [
    { people: 1, days: "weekend", hourlyRate: 9000 },
    { people: 1, days: "weekend", startHour: 22, endHour: 24, hourlyRate: 12000 },
  ],
};

test("주말 줄은 토 · 일에만 쓴다", () => {
  assert.deepEqual([0, 1, 5, 6].map((day) => rateAt(weekly, { day, hour: 12 }, 3)), [9000, 8500, 8500, 9000]);
  assert.equal(rateAt(weekly, { day: 6, hour: 23 }, 3), 12000);
  // 2026-12-25 금요일, 26 토요일
  assert.equal(costFor(weekly, "2026-12-25", 18 * 60, 20 * 60, 3), 17000);
  assert.equal(costFor(weekly, "2026-12-26", 18 * 60, 20 * 60, 3), 18000);
  assert.equal(costFor(weekly, "2026-12-26", 21 * 60, 23 * 60, 3), 21000);
});

test("자정을 넘기면 다음 날 요일로 계산한다", () => {
  assert.equal(costFor(weekly, "2026-12-25", 23 * 60, 25 * 60, 3), 17500);
  assert.equal(costFor(weekly, "2026-12-27", 23 * 60, 25 * 60, 3), 20500);
});

test("평일 요금만 알면 주말 금액은 내지 않는다", () => {
  const weekdayOnly = { hourlyRate: 0, tiers: [{ people: 1, days: "weekday", hourlyRate: 18000 }] };
  assert.equal(costFor(weekdayOnly, "2026-12-25", 600, 720, 3), 36000);
  assert.equal(costFor(weekdayOnly, "2026-12-26", 600, 720, 3), 0);
});

test("기준 인원을 넘으면 1명마다 시간당 요금을 더한다", () => {
  const edm = {
    hourlyRate: 10000,
    basePeople: 4,
    extraRate: 1000,
    tiers: [{ people: 1, startHour: 18, endHour: 24, hourlyRate: 11000 }],
  };
  assert.deepEqual([1, 4, 5, 10].map((n) => costFor(edm, "2026-12-23", 17 * 60, 19 * 60, n)), [21000, 21000, 23000, 33000]);
  assert.equal(costFor(edm, "2026-12-23", 18 * 60, 18 * 60 + 30, 6), 6500);
  // 둘 중 하나만 적혀 있거나 요금을 모르면 더하지 않는다
  assert.equal(costFor({ ...edm, basePeople: null }, "2026-12-23", 17 * 60, 19 * 60, 10), 21000);
  assert.equal(costFor({ basePeople: 4, extraRate: 1000 }, "2026-12-23", 17 * 60, 19 * 60, 10), 0);
});

test("제휴 가격이 있으면 인원 · 시간대와 상관없이 그 가격으로만 계산한다", () => {
  const partner = { ...timed, basePeople: 5, extraRate: 2000, partnerRate: 6000 };
  assert.deepEqual([1, 5, 20].map((n) => costFor(partner, "2026-12-26", 21 * 60, 23 * 60, n)), [12000, 12000, 12000]);
  assert.equal(costFor(partner, "2026-12-23", 18 * 60, 19 * 60 + 30, 3), 9000);
  assert.equal(costFor({ partnerRate: 6000 }, "2026-12-23", 600, 660, 3), 6000);
});

test("요금 표시", () => {
  assert.equal(rateLabel(room), "시간당 12,000~20,000원");
  assert.equal(rateLabel({ hourlyRate: 10000, tiers: [] }), "시간당 10,000원");
  assert.equal(rateLabel(timed), "시간당 7,000~18,000원");
  assert.equal(rateLabel({ hourlyRate: 10000, basePeople: 4, extraRate: 1000 }), "시간당 10,000원 (4명까지)");
  assert.equal(rateLabel({ hourlyRate: 10000, basePeople: 4, extraRate: 1000, partnerRate: 8000 }), "제휴 시간당 8,000원");
  assert.equal(rateLabel({ hourlyRate: 0 }), "");
});

test("1인당 금액은 모자라지 않게 올린다", () => {
  assert.equal(perPerson(20000, 3), 6667);
  assert.equal(perPerson(20000, 1), null);
  assert.equal(perPerson(null, 3), null);
});
