import assert from "node:assert/strict";
import { test } from "node:test";
import { createOutputLag } from "./musicClock.js";

const follow = (lag, times) => {
  for (let i = 0; i < times; i += 1) lag.follow();
  return lag.get();
};

test("소리 지연은 조금씩 따라가서, 알려 온 값에 닿으면 멈춘다", () => {
  let told = 42;
  const lag = createOutputLag(() => told);
  assert.equal(lag.get(), 0);
  assert.equal(follow(lag, 1), 2);
  assert.equal(follow(lag, 100), 42);
  told = 41.5;
  assert.equal(follow(lag, 1), 41.5);
  told = 200;
  assert.equal(follow(lag, 10), 61.5);
  told = 0.5;
  assert.equal(follow(lag, 10), 41.5);
});

test("장치가 아직 모른다고 하면 알던 값을 쓴다", () => {
  let told = 30;
  const lag = createOutputLag(() => told);
  follow(lag, 50);
  told = 0;
  assert.equal(follow(lag, 50), 30);
});

test("재생을 시작하는 때에는 아는 값으로 바로 맞춘다", () => {
  let told = 180;
  const lag = createOutputLag(() => told);
  lag.follow(Infinity);
  assert.equal(lag.get(), 180);
  told = 0;
  lag.follow(Infinity);
  assert.equal(lag.get(), 180);
});
