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
  assert.deepEqual([1, 2, 4, 9, 10, 30].map((n) => rateAt(room, 12, n)), [12000, 12000, 14000, 14000, 20000, 20000]);
  assert.equal(rateAt({ ...room, hourlyRate: 9000 }, 12, 1), 9000);
  assert.equal(rateAt({ hourlyRate: 10000 }, 12, 5), 10000);
  assert.equal(rateAt({}, 12, 5), 0);
});

test("시간대가 맞는 줄이 먼저, 없으면 모든 시간 줄이나 기본 요금", () => {
  assert.deepEqual([8, 9, 17, 18, 21, 22, 0, 5, 6].map((h) => rateAt(timed, h, 2)), [10000, 7000, 7000, 10000, 10000, 15000, 15000, 15000, 10000]);
  assert.equal(rateAt(timed, 23, 5), 18000);
  // 모든 시간 줄은 인원이 더 맞아도 시간대 줄보다 뒤다
  assert.equal(rateAt({ tiers: [{ people: 5, hourlyRate: 9000 }, { people: 1, startHour: 18, endHour: 24, hourlyRate: 11000 }] }, 20, 5), 11000);
});

test("시간대가 바뀌는 연습은 시간마다 따로 더한다", () => {
  assert.equal(costFor(timed, 17 * 60, 19 * 60, 2), 17000);
  assert.equal(costFor(timed, 17 * 60 + 30, 18 * 60 + 30, 2), 8500);
  assert.equal(costFor(timed, 21 * 60, 26 * 60, 2), 70000);
  assert.equal(costFor(room, 19 * 60, 21 * 60, 10), 40000);
});

test("요금을 모르는 시간이 섞이면 금액을 내지 않는다", () => {
  const nightOnly = { hourlyRate: 0, tiers: [timed.tiers[1]] };
  assert.equal(costFor(nightOnly, 22 * 60, 24 * 60, 2), 30000);
  assert.equal(costFor(nightOnly, 21 * 60, 23 * 60, 2), 0);
});

test("요금 표시", () => {
  assert.equal(rateLabel(room), "시간당 12,000~20,000원");
  assert.equal(rateLabel({ hourlyRate: 10000, tiers: [] }), "시간당 10,000원");
  assert.equal(rateLabel(timed), "시간당 7,000~18,000원");
  assert.equal(rateLabel({ hourlyRate: 0 }), "");
});

test("1인당 금액은 모자라지 않게 올린다", () => {
  assert.equal(perPerson(20000, 3), 6667);
  assert.equal(perPerson(20000, 1), null);
  assert.equal(perPerson(null, 3), null);
});
