const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createNaverBookingClient } = require("./naverBookingClient");

const studio = { businessTypeId: 10, businessId: "1" };
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const DATE = "2026-12-24";
const hour = { unitStartTime: `${DATE} 19:00:00`, unitStock: 1, unitBookingCount: 0, isUnitSaleDay: true, isUnitBusinessDay: true };
const day = { data: { schedule: { bizItemSchedule: { hourly: [hour] } } } };

test("같은 방 · 날짜는 3분 동안 한 번만 묻는다", async () => {
  let calls = 0;
  let time = 0;
  const client = createNaverBookingClient({ now: () => time, fetchImpl: async () => (calls++, ok(day)) });
  await Promise.all([client.fetchSchedule(studio, "5", DATE), client.fetchSchedule(studio, "5", DATE)]);
  await client.fetchSchedule(studio, "5", DATE);
  assert.equal(calls, 1);
  time = 4 * 60 * 1000;
  await client.fetchSchedule(studio, "5", DATE);
  assert.equal(calls, 2);
});

test("한 번에 두 개까지만 묻는다", async () => {
  let running = 0;
  let most = 0;
  const client = createNaverBookingClient({
    fetchImpl: async () => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return ok(day);
    },
  });
  await Promise.all(Array.from({ length: 7 }, (_, i) => client.fetchSchedule(studio, String(i), DATE)));
  assert.equal(most, 2);
});

test("막히면 10분 동안 다시 묻지 않는다", async () => {
  let calls = 0;
  let time = 0;
  const client = createNaverBookingClient({
    now: () => time,
    fetchImpl: async () => (calls++, { ok: false, status: 429 }),
  });
  await assert.rejects(client.fetchSchedule(studio, "1", DATE), { kind: "blocked" });
  await assert.rejects(client.fetchSchedule(studio, "2", DATE), { kind: "blocked" });
  assert.equal(calls, 1);
  time = 11 * 60 * 1000;
  await assert.rejects(client.fetchSchedule(studio, "2", DATE), { kind: "blocked" });
  assert.equal(calls, 2);
});

test("연결 실패 · 서버 오류 · JSON 아님은 구분해서 알리고, 실패는 저장하지 않는다", async () => {
  const replies = [
    () => Promise.reject(new Error("offline")),
    () => ({ ok: false, status: 500 }),
    () => ({ ok: true, status: 200, json: async () => JSON.parse("<html>") }),
    () => ({ ok: true, status: 200, json: () => Promise.reject(new DOMException("timeout", "TimeoutError")) }),
    () => ok(day),
  ];
  const client = createNaverBookingClient({ fetchImpl: async () => replies.shift()() });
  await assert.rejects(client.fetchSchedule(studio, "1", DATE), { kind: "network" });
  await assert.rejects(client.fetchSchedule(studio, "1", DATE), { kind: "network" });
  await assert.rejects(client.fetchSchedule(studio, "1", DATE), { kind: "format" });
  await assert.rejects(client.fetchSchedule(studio, "1", DATE), { kind: "network" });
  assert.deepEqual(await client.fetchSchedule(studio, "1", DATE), [{ start: 19 * 60, free: true }]);
});
