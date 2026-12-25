import test from "node:test";
import assert from "node:assert/strict";
import { countAround, layerStack, trapTab } from "./dialogFocus.js";

test("겹친 칸: 나중에 연 것이 위, 닫으면 아래 것이 다시 위", () => {
  const layers = layerStack();
  const panel = {};
  const sheet = {};
  assert.equal(layers.isTop(panel), false);
  layers.open(panel);
  layers.open(sheet);
  assert.equal(layers.isTop(sheet), true);
  assert.equal(layers.isTop(panel), false);
  layers.close(sheet);
  assert.equal(layers.isTop(panel), true);
  layers.close(panel);
  assert.equal(layers.isTop(panel), false);
});

test("겹친 칸: 아래 것을 먼저 닫아도 위 것은 그대로, 다시 열면 (개발 모드 재실행) 위로", () => {
  const layers = layerStack();
  const panel = {};
  const sheet = {};
  layers.open(panel);
  layers.open(sheet);
  layers.close(panel);
  assert.equal(layers.isTop(sheet), true);
  layers.close(sheet);
  layers.open(sheet);
  assert.equal(layers.isTop(sheet), true);
  layers.close({});
  assert.equal(layers.isTop(sheet), true);
});

test("앞뒤 수: 포커스가 칸 위면 자기는 빼고, 칸 사이면 위치로 센다", () => {
  const precedes = (el, current) => el < current;
  assert.deepEqual(countAround([1, 2, 3], 2, precedes), { before: 1, after: 1 });
  assert.deepEqual(countAround([1, 2, 3], 1, precedes), { before: 0, after: 2 });
  assert.deepEqual(countAround([1, 2, 3], 2.5, precedes), { before: 2, after: 1 });
  assert.deepEqual(countAround([1, 2, 3], 0, precedes), { before: 0, after: 3 });
  assert.deepEqual(countAround([], 1, precedes), { before: 0, after: 0 });
});

test("Tab 가두기: 끝에서 처음으로, 처음에서 끝으로, 가운데는 브라우저에", () => {
  assert.equal(trapTab({ count: 3, before: 2, after: 0, backward: false }), 0);
  assert.equal(trapTab({ count: 3, before: 0, after: 2, backward: true }), 2);
  assert.equal(trapTab({ count: 3, before: 1, after: 1, backward: false }), null);
  assert.equal(trapTab({ count: 3, before: 1, after: 1, backward: true }), null);
  // 하나뿐이면 그 자리에 머문다
  assert.equal(trapTab({ count: 1, before: 0, after: 0, backward: false }), 0);
  assert.equal(trapTab({ count: 1, before: 0, after: 0, backward: true }), 0);
});

test("Tab 가두기: 칸 밖 · 잃은 포커스는 안으로, 칸 자체에 있으면 Tab 은 브라우저에", () => {
  // 포커스를 잃었거나 칸 밖: 앞뒤 0
  assert.equal(trapTab({ count: 4, before: 0, after: 0, backward: false }), 0);
  assert.equal(trapTab({ count: 4, before: 0, after: 0, backward: true }), 3);
  // 칸 바깥 틀 · 배경에 있음: 모두 뒤에 있다
  assert.equal(trapTab({ count: 4, before: 0, after: 4, backward: false }), null);
  assert.equal(trapTab({ count: 4, before: 0, after: 4, backward: true }), 3);
  // 갈 곳이 없으면 (숨은 시트) 가두지 않는다
  assert.equal(trapTab({ count: 0, before: 0, after: 0, backward: false }), null);
  assert.equal(trapTab({ count: 0, before: 0, after: 0, backward: true }), null);
});
