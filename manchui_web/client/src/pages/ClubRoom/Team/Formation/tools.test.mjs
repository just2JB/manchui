import { test } from "node:test";
import assert from "node:assert/strict";
import { centerSpotsOn, createInitialDoc, swapSelection } from "./formationModel.js";

test("두 명 자리 바꾸기", () => {
  const doc = createInitialDoc("곡", [{ name: "가" }, { name: "나" }, { name: "다" }]);
  const [a, b, c] = doc.dancers.map((d) => d.id);
  const before = doc.formations[0].positions;
  const next = swapSelection(doc, 0, [a, b]);
  const after = next.formations[0].positions;
  assert.deepEqual(after[a], before[b]);
  assert.deepEqual(after[b], before[a]);
  assert.deepEqual(after[c], before[c]);
  assert.equal(swapSelection(doc, 0, [a]), doc);
});

test("템플릿 자리를 고른 사람들 가운데로 (무대 밖은 안으로)", () => {
  const stage = { width: 10, depth: 8 };
  const spots = [{ x: 4, y: 4 }, { x: 6, y: 4 }];
  assert.deepEqual(centerSpotsOn(spots, { x: 3, y: 2 }, stage), [{ x: 2, y: 2 }, { x: 4, y: 2 }]);
  const edge = centerSpotsOn(spots, { x: 0, y: 2 }, stage);
  assert.ok(edge.every((p) => p.x >= 0 && p.x <= 10));
});
