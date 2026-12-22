import assert from "node:assert/strict";
import { test } from "node:test";
import { perPerson, rateFor, rateLabel } from "./roomRate.js";

const room = { hourlyRate: 0, tiers: [{ people: 2, hourlyRate: 12000 }, { people: 4, hourlyRate: 14000 }, { people: 10, hourlyRate: 20000 }] };

test("인원에 맞는 칸의 요금을 쓴다 (서버와 같은 규칙)", () => {
  assert.deepEqual([1, 2, 4, 9, 10, 30].map((n) => rateFor(room, n)), [12000, 12000, 14000, 14000, 20000, 20000]);
  assert.equal(rateFor({ ...room, hourlyRate: 9000 }, 1), 9000);
  assert.equal(rateFor({ hourlyRate: 10000 }, 5), 10000);
  assert.equal(rateFor({ hourlyRate: 0 }, 5), 0);
});

test("요금 표시", () => {
  assert.equal(rateLabel(room), "시간당 12,000~20,000원");
  assert.equal(rateLabel({ hourlyRate: 10000, tiers: [] }), "시간당 10,000원");
  assert.equal(rateLabel({ hourlyRate: 0 }), "");
});

test("1인당 금액은 모자라지 않게 올린다", () => {
  assert.equal(perPerson(20000, 3), 6667);
  assert.equal(perPerson(20000, 1), null);
  assert.equal(perPerson(null, 3), null);
});
