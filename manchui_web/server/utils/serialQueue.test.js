const test = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: wait } = require("node:timers/promises");
const { createSerialQueue } = require("./serialQueue");

test("확인하고 저장하는 사이에 다른 요청이 끼어들지 않는다", async () => {
  const run = createSerialQueue();
  const saved = [];
  const book = (hour) =>
    run(async () => {
      const taken = saved.includes(hour);
      await wait(5);
      if (taken) return "409";
      saved.push(hour);
      return "201";
    });
  assert.deepEqual(await Promise.all([book(14), book(14), book(15)]), ["201", "409", "201"]);
  assert.deepEqual(saved, [14, 15]);
});

test("앞의 일이 실패하면 그 요청만 실패하고 다음 일은 이어서 한다", async () => {
  const run = createSerialQueue();
  const failed = run(async () => {
    throw new Error("db");
  });
  const next = run(async () => "ok");
  await assert.rejects(failed, /db/);
  assert.equal(await next, "ok");
});

test("열쇠가 같으면 차례로, 다르면 따로 실행하고 끝난 열쇠는 비운다", async () => {
  const { createKeyedQueue } = require("./serialQueue");
  const queue = createKeyedQueue();
  const order = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await Promise.all([
    queue("a", async () => { await wait(20); order.push("a1"); }),
    queue("a", async () => { order.push("a2"); }),
    queue("b", async () => { order.push("b1"); }),
  ]);
  assert.deepEqual(order, ["b1", "a1", "a2"]);
  await assert.rejects(queue("a", async () => { throw new Error("x"); }));
  assert.equal(await queue("a", async () => "next"), "next");
});
