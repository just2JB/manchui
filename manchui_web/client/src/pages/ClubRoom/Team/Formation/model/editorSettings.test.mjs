import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { SETTINGS, readFlag, readSetting, writeSetting } from "./editorSettings.js";

const before = globalThis.window;
let kept;
beforeEach(() => {
  kept = new Map();
  globalThis.window = {
    localStorage: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) },
  };
});
afterEach(() => {
  globalThis.window = before;
});

test("남긴 값을 다시 읽는다", () => {
  writeSetting(SETTINGS.rate, 0.75);
  writeSetting(SETTINGS.beat, 1);
  assert.equal(readSetting(SETTINGS.rate), 0.75);
  assert.equal(readFlag(SETTINGS.beat), true);
});

test("없거나 못 쓰는 값이면 기본값", () => {
  assert.equal(readSetting(SETTINGS.clickVolume), 0.7);
  assert.equal(readFlag(SETTINGS.flipped), false);
  kept.set(SETTINGS.countdown.key, "3");
  kept.set(SETTINGS.beatDisplay.key, "huge");
  kept.set(SETTINGS.volume.key, "소리");
  assert.equal(readSetting(SETTINGS.countdown), 0);
  assert.equal(readSetting(SETTINGS.beatDisplay), "dots");
  assert.equal(readSetting(SETTINGS.volume), 1);
});

test("범위를 벗어난 값은 안쪽으로", () => {
  kept.set(SETTINGS.volume.key, "7");
  assert.equal(readSetting(SETTINGS.volume), 1);
  kept.set(SETTINGS.soundSync.key, "-900");
  assert.equal(readSetting(SETTINGS.soundSync), -500);
});

test("브라우저 저장소를 못 써도 멈추지 않는다", () => {
  globalThis.window = {
    get localStorage() {
      throw new Error("denied");
    },
  };
  writeSetting(SETTINGS.rate, 2);
  assert.equal(readSetting(SETTINGS.rate), 1);
});
