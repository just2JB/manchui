import assert from "node:assert/strict";
import { test } from "node:test";
import { formationTimes } from "./formationModel.js";
import { createStageFrames, fixedFrames, spotKey, spotOf, stageTrails } from "./stageFrames.js";
import { capTicker, createTicker } from "./ticker.js";

const doc = {
  formations: [
    { id: "a", holdMs: 4000, positions: { p: { x: 0, y: 0 } } },
    { id: "b", holdMs: 4000, positions: { p: { x: 4, y: 0 } } },
    { id: "c", holdMs: 4000, positions: { p: { x: 4, y: 2 } } },
  ],
};
const times = formationTimes(doc);

test("대형 번호와 이동 여부를 숫자 하나로 담았다가 푼다", () => {
  assert.deepEqual(spotOf(spotKey(doc, 1000, times)), { index: 0, moving: false, fromIndex: null });
  assert.deepEqual(spotOf(spotKey(doc, 4100, times)), { index: 1, moving: true, fromIndex: 0 });
  assert.deepEqual(spotOf(spotKey(doc, 9000, times)), { index: 2, moving: false, fromIndex: null });
});

test("머무는 동안에는 늘 같은 것을 준다", () => {
  const time = createTicker(1000);
  const frames = createStageFrames({ doc, times, time });
  const first = frames.get();
  assert.equal(first.positions, doc.formations[0].positions);
  time.set(2000);
  assert.equal(frames.get(), first);
});

test("이동 중에는 앞 대형과 지금 대형 사이에 있다", () => {
  const time = createTicker(4400); // 800ms 의 가운데
  const { positions, passed } = createStageFrames({ doc, times, time }).get();
  assert.ok(Math.abs(positions.p.x - 2) < 1e-9);
  assert.equal(passed, 0.5);
});

test("옮겨 가는 동안은 떠난 자리에서 새 자리로 간다", () => {
  const time = createTicker(6000);
  const progress = createTicker(0);
  const motion = { kind: "jump", from: { p: { x: 10, y: 10 } }, curves: null, progress };
  const frames = createStageFrames({ doc, times, time, motion });
  let calls = 0;
  const off = frames.subscribe(() => (calls += 1));
  assert.deepEqual(frames.get().positions.p, { x: 10, y: 10 });
  progress.set(1);
  assert.deepEqual(frames.get().positions.p, { x: 4, y: 0 });
  time.set(6010);
  assert.equal(calls, 2);
  off();
  progress.set(0.5);
  time.set(6020);
  assert.equal(calls, 2);
});

test("미리보기 자리는 움직이지 않는다", () => {
  const positions = { p: { x: 1, y: 1 } };
  const frames = fixedFrames(positions);
  assert.equal(frames.get(), frames.get());
  assert.equal(frames.get().positions, positions);
  frames.subscribe(() => {})();
});

test("시계는 값이 바뀔 때만 알리고, 끝을 정하면 그 뒤를 읽지 않는다", () => {
  const time = createTicker(100);
  let calls = 0;
  const off = time.subscribe(() => (calls += 1));
  time.set(100);
  assert.equal(calls, 0);
  time.set(900);
  assert.equal(calls, 1);
  assert.equal(capTicker(time, 500).get(), 500);
  assert.equal(capTicker(time, 2000).get(), 900);
  off();
  time.set(0);
  assert.equal(calls, 1);
});

const [a, b, c] = doc.formations.map((f) => f.positions);
const trailsAt = (t, rest = {}) =>
  stageTrails({ formations: doc.formations, spot: spotOf(spotKey(doc, t, times)), showGhost: true, showNext: true, ...rest });

test("멈춰 있으면 이전 대형에서 온 길과 다음 대형으로 갈 길을 준다", () => {
  const trails = trailsAt(6000);
  assert.equal(trails.ghost, a);
  assert.equal(trails.next, c);
  assert.equal(trails.nextFrom, null);
  assert.equal(trailsAt(1000).ghost, null);
  assert.equal(trailsAt(11000).next, null);
});

test("이동 중이면 지금 가는 길만 준다", () => {
  const trails = trailsAt(4100);
  assert.equal(trails.ghost, null);
  assert.equal(trails.nextFrom, a);
  assert.equal(trails.next, b);
});

test("누른 대형으로 옮겨 가는 동안은 떠난 자리만 준다", () => {
  const from = { p: { x: 9, y: 9 } };
  const trails = trailsAt(6000, { jump: { kind: "jump", from, curves: null, progress: createTicker(0) } });
  assert.equal(trails.ghost, from);
  assert.equal(trails.next, null);
  assert.equal(trails.curves, null);
});

test("꺼 둔 동선은 주지 않는다", () => {
  const trails = trailsAt(6000, { showGhost: false, showNext: false });
  assert.equal(trails.ghost, null);
  assert.equal(trails.next, null);
});
