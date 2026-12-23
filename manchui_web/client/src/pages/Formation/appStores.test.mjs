import assert from "node:assert/strict";
import { test } from "node:test";
import { mobileOs, storesFor } from "./appStores.js";

const iphone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)", maxTouchPoints: 5 };
const ipad = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 };
const mac = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 };
const galaxy = { userAgent: "Mozilla/5.0 (Linux; Android 16; SM-S931N)", maxTouchPoints: 5 };
const windows = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", maxTouchPoints: 10 };
const both = [
  { key: "ios", url: "https://apps.apple.com/app/id1" },
  { key: "android", url: "https://play.google.com/store/apps/details?id=a" },
];
const keys = (device, stores = both) => storesFor(device, stores).map((s) => s.key);

test("기기 종류", () => {
  assert.deepEqual([iphone, ipad, mac, galaxy, windows].map(mobileOs), ["ios", "ios", null, "android", null]);
});

test("폰 · 태블릿은 그 기기의 스토어만, 컴퓨터는 모두", () => {
  assert.deepEqual(keys(iphone), ["ios"]);
  assert.deepEqual(keys(galaxy), ["android"]);
  assert.deepEqual(keys(windows), ["ios", "android"]);
});

test("주소가 없는 스토어는 보이지 않는다", () => {
  assert.deepEqual(keys(mac, [{ key: "ios" }, { key: "android", url: "" }]), []);
  assert.deepEqual(keys(iphone, [{ key: "ios" }, both[1]]), []);
  assert.deepEqual(keys(windows, [{ key: "ios", url: "javascript:alert(1)" }, both[1]]), ["android"]);
});
