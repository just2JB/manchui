import assert from "node:assert/strict";
import { test } from "node:test";
import { mobileOs, storesFor } from "./appStores.js";

const iphone = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)", maxTouchPoints: 5 };
const ipad = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 };
const mac = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 };
const galaxy = { userAgent: "Mozilla/5.0 (Linux; Android 16; SM-S931N)", maxTouchPoints: 5 };
const windows = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", maxTouchPoints: 10 };
const both = [
  { key: "ios", label: "App Store", url: "https://apps.apple.com/app/id1" },
  { key: "android", label: "Google Play", url: "https://play.google.com/store/apps/details?id=a" },
];
/** 받을 수 있는 스토어의 key 와, 아직인 스토어의 이름 */
const look = (device, stores = both) => {
  const { open, soon } = storesFor(device, stores);
  return [open.map((s) => s.key), soon];
};

test("기기 종류", () => {
  assert.deepEqual([iphone, ipad, mac, galaxy, windows].map(mobileOs), ["ios", "ios", null, "android", null]);
});

test("폰 · 태블릿은 그 기기의 스토어만, 컴퓨터는 모두", () => {
  assert.deepEqual(look(iphone), [["ios"], []]);
  assert.deepEqual(look(galaxy), [["android"], []]);
  assert.deepEqual(look(windows), [["ios", "android"], []]);
});

test("주소가 없는 스토어는 준비 중", () => {
  const none = [{ ...both[0], url: undefined }, { ...both[1], url: "" }];
  assert.deepEqual(look(mac, none), [[], ["App Store", "Google Play"]]);
  assert.deepEqual(look(galaxy, none), [[], ["Google Play"]]);
  assert.deepEqual(look(iphone, [none[0], both[1]]), [[], ["App Store"]]);
  assert.deepEqual(look(windows, [{ ...both[0], url: "javascript:alert(1)" }, both[1]]), [["android"], ["App Store"]]);
});
