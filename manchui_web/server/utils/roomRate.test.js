const { test } = require("node:test");
const assert = require("node:assert/strict");
const { rateFor } = require("./roomRate");

test("인원에 맞는 칸의 요금을 쓴다", () => {
  const room = {
    hourlyRate: 0,
    tiers: [
      { people: 2, hourlyRate: 12000 },
      { people: 4, hourlyRate: 14000 },
      { people: 10, hourlyRate: 20000 },
    ],
  };
  assert.deepEqual([1, 2, 3, 4, 9, 10, 30].map((n) => rateFor(room, n)), [12000, 12000, 12000, 14000, 14000, 20000, 20000]);
  assert.equal(rateFor({ ...room, hourlyRate: 9000 }, 1), 9000);
});

test("인원별 요금이 없으면 기본 요금, 그것도 없으면 0", () => {
  assert.equal(rateFor({ hourlyRate: 10000 }, 5), 10000);
  assert.equal(rateFor({ hourlyRate: 0, tiers: [] }, 5), 0);
});
