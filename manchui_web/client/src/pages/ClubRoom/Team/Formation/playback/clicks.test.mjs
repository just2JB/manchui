import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

/** 소리 장치 흉내: 예약한 소리를 { at: 울릴 때(초), hz, cut: 울리기 전에 끊었는지 } 로 적어 둔다 */
class FakeContext {
  state = "running";
  currentTime = 10;
  destination = {};
  sounds = [];
  createGain() {
    const gain = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    return { gain, connect: (to) => to };
  }
  createOscillator() {
    const osc = { frequency: { value: 0 }, connect: (to) => to };
    const sound = { at: 0, hz: 0, cut: false };
    osc.start = (at) => this.sounds.push(Object.assign(sound, { at, hz: osc.frequency.value }));
    osc.stop = (at) => {
      if (at == null) sound.cut = this.currentTime < sound.at;
    };
    return osc;
  }
  resume() {
    return Promise.resolve();
  }
}

globalThis.window = { AudioContext: FakeContext };
const { createClicks } = await import("./clicks.js");
const { getAudioContext } = await import("./syncPlayer.js");
const { tempoGrid } = await import("../model/formationModel.js");
const ctx = getAudioContext();
/** 0.5초마다 한 박 */
const grid = tempoGrid(120);
const FRAME_SEC = 1 / 60;

let clicks;
beforeEach(() => {
  ctx.currentTime = 10;
  ctx.sounds = [];
  clicks = createClicks();
  clicks.wake();
});

/** from 부터 to 까지 프레임마다 예약한다. 울린 박들의 곡 시각을 돌려준다 */
function play(from, to, { rate = 1, ...options } = {}) {
  const began = ctx.currentTime;
  const heard = ctx.sounds.length;
  for (let t = from; t < to; t = from + (ctx.currentTime - began) * 1000 * rate) {
    clicks.schedule({ t, rate, grid, on: true, countIn: null, ...options });
    ctx.currentTime += FRAME_SEC;
  }
  clicks.drop();
  return ctx.sounds.slice(heard).flatMap(({ at, cut }) => (cut ? [] : [Math.round(from + (at - began) * 1000 * rate)]));
}

test("시작한 자리의 박부터 한 번씩, 박 시각에 맞춰 친다", () => {
  clicks.startAt(1000, grid);
  assert.deepEqual(play(1000, 2900), [1000, 1500, 2000, 2500]);
});

test("배속이 달라도 곡의 박에 맞는다", () => {
  for (const rate of [0.5, 0.75, 1.5]) {
    clicks.startAt(1000, grid);
    assert.deepEqual(play(1000, 2900, { rate }), [1000, 1500, 2000, 2500], `${rate}배`);
  }
});

test("반복 구간 끝에 걸린 박은 치지 않는다: 되돌아간 자리의 첫 박이 대신한다", () => {
  const until = 3000;
  for (let turn = 0; turn < 2; turn += 1) {
    clicks.startAt(1000, grid);
    // 되돌리는 것은 끝을 조금 지난 다음 프레임이다
    assert.deepEqual(play(1000, until + 1, { until }), [1000, 1500, 2000, 2500]);
  }
  // 구간 점은 반올림돼 있어서 박이 끝보다 조금 앞설 수 있다. 확실히 앞이면 친다
  clicks.startAt(1000, grid);
  assert.deepEqual(play(1000, 3001, { until: 3000.6 }), [1000, 1500, 2000, 2500]);
  clicks.startAt(1000, grid);
  assert.deepEqual(play(1000, 3021, { until: 3020 }), [1000, 1500, 2000, 2500, 3000]);
});

test("늦게 알아챈 박은 건너뛴다", () => {
  clicks.startAt(1000, grid);
  assert.deepEqual(play(1020, 1600), [1020, 1500]);
  clicks.startAt(1000, grid);
  assert.deepEqual(play(1040, 1600), [1500]);
});
