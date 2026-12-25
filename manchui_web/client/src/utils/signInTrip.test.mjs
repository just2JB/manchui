import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { endSignInTrip, isBackFromSignIn, readTripMessage, startSignInTrip } from "./signInTrip.js";

const MINUTE = 60 * 1000;
let saved;

beforeEach((t) => {
  saved = new Map();
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 24) });
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
    removeItem: (key) => void saved.delete(key),
  };
});

test("이 브라우저에서 다녀온 결과만 받는다", () => {
  assert.equal(isBackFromSignIn(), false);
  startSignInTrip();
  assert.equal(isBackFromSignIn(), true);
  assert.equal(isBackFromSignIn(), true);
  endSignInTrip();
  assert.equal(isBackFromSignIn(), false);
});

test("15분이 지났거나 앞날로 적힌 것은 받지 않는다", (t) => {
  startSignInTrip();
  t.mock.timers.tick(15 * MINUTE - 1);
  assert.equal(isBackFromSignIn(), true);
  t.mock.timers.tick(1);
  assert.equal(isBackFromSignIn(), false);

  for (const value of [String(Date.now() + MINUTE), "", "x", "1"]) {
    saved.set("manchui.signInTrip", value);
    assert.equal(isBackFromSignIn(), false, value);
  }
});

test("주소로 온 말은 다녀온 뒤 한 번만 보여 준다", () => {
  assert.equal(readTripMessage("지어낸 말", "정해 둔 말"), "정해 둔 말");
  startSignInTrip();
  assert.equal(readTripMessage("취소했어요", "정해 둔 말"), "취소했어요");
  assert.equal(readTripMessage("지어낸 말", "정해 둔 말"), "정해 둔 말");
});

test("저장할 수 없는 브라우저에서도 로그인은 된다", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  globalThis.localStorage = { getItem: blocked, setItem: blocked, removeItem: blocked };
  startSignInTrip();
  assert.equal(isBackFromSignIn(), true);
  endSignInTrip();
});
