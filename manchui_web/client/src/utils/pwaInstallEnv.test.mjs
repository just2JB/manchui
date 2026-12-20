import test from "node:test";
import assert from "node:assert/strict";
import { installEnv, isSnoozed, SNOOZE_MS } from "./pwaInstallEnv.mjs";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_KAKAO = `${IPHONE_SAFARI} KAKAOTALK 10.8.0`;
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

test("iOS 사파리는 ios, 인앱 아님", () => {
  assert.deepEqual(installEnv(IPHONE_SAFARI), { installed: false, ios: true, inApp: false });
});

test("카카오톡 인앱 브라우저 감지", () => {
  assert.equal(installEnv(IPHONE_KAKAO).inApp, true);
});

test("안드로이드 크롬은 ios 아님", () => {
  assert.deepEqual(installEnv(ANDROID_CHROME), { installed: false, ios: false, inApp: false });
});

test("iPad 사파리(맥 UA)는 터치로 iOS 판별", () => {
  const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
  assert.equal(installEnv(IPAD, false, 5).ios, true);
  assert.equal(installEnv(IPAD, false, 0).ios, false);
});

test("앱으로 열렸으면 installed", () => {
  assert.equal(installEnv(ANDROID_CHROME, true).installed, true);
});

test("닫은 지 14일 안이면 다시 안 띄움", () => {
  const now = 1_000_000_000_000;
  assert.equal(isSnoozed(String(now - 1000), now), true);
  assert.equal(isSnoozed(String(now - SNOOZE_MS - 1), now), false);
  assert.equal(isSnoozed(null, now), false);
  assert.equal(isSnoozed("abc", now), false);
});
