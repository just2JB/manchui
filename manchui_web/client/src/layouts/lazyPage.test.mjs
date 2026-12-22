import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { claimReload, lazyPage, PageLoadError, RELOADED_AT_KEY, RELOAD_GAP_MS } from "./lazyPage.js";

const missing = lazyPage(async () => {
  throw new TypeError("Failed to fetch dynamically imported module");
});
const autoReload = async () => {
  try {
    await missing();
  } catch (error) {
    assert.ok(error instanceof PageLoadError);
    assert.ok(error.cause instanceof TypeError);
    return error.autoReload;
  }
  return assert.fail("오류가 나야 한다");
};

let store;
beforeEach(() => {
  store = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
  });
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
});

test("받은 화면을 Component 로 넘긴다", async () => {
  const Page = () => null;
  assert.deepEqual(await lazyPage(async () => ({ default: Page }))(), { Component: Page });
  assert.equal(store.size, 0);
});

test("없어진 코드는 저절로 새로 고쳐도 된다고 알린다 (기록은 하지 않는다)", async () => {
  assert.equal(await autoReload(), true);
  // 레이아웃과 페이지가 함께 실패해도 둘 다 새로 고쳐도 된다고 본다
  assert.equal(await autoReload(), true);
  assert.equal(store.size, 0);
});

test("새로 고침은 한 번만: 방금 새로 고쳤으면 다시 하지 않는다", () => {
  const now = 1_000_000;
  assert.equal(claimReload(now), true);
  assert.equal(store.get(RELOADED_AT_KEY), String(now));
  assert.equal(claimReload(now + 1000), false);
});

test("다음 배포 때는 다시 저절로 새로 고친다", () => {
  const now = 1_000_000;
  store.set(RELOADED_AT_KEY, String(now - RELOAD_GAP_MS - 1));
  assert.equal(claimReload(now), true);
});

test("연결이 끊겼으면 새로 고치지 않는다", async () => {
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  assert.equal(await autoReload(), false);
  assert.equal(store.size, 0);
});

test("저장 안 된 작업이 있으면 새로 고치지 않는다", async () => {
  window.addEventListener("beforeunload", (event) => {
    event.preventDefault();
    event.returnValue = "";
  });
  assert.equal(await autoReload(), false);
  assert.equal(store.size, 0);
});

test("기록을 남길 수 없으면 새로 고치지 않는다", () => {
  window.sessionStorage.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  assert.equal(claimReload(), false);
});
