import assert from "node:assert/strict";
import { test } from "node:test";
import { createInitialDoc, parseShareFile } from "./newChoreo.js";

test("새 대형: 사람들을 무대 안에 겹치지 않게 줄 세운다", () => {
  for (const count of [0, 1, 6, 7, 20, 60, 70]) {
    const people = Array.from({ length: count }, (_, i) => ({ name: i ? `사람${i}` : "", memberId: `m${i}` }));
    const doc = createInitialDoc("새 대형", people);
    assert.equal(doc.dancers.length, Math.min(60, count));
    assert.equal(doc.formations.length, 1);
    const spots = doc.dancers.map((d) => doc.formations[0].positions[d.id]);
    assert.equal(new Set(spots.map(({ x, y }) => `${x},${y}`)).size, spots.length);
    for (const { x, y } of spots) assert.ok(x > 0 && x < doc.stage.width && y > 0 && y < doc.stage.depth);
  }
  const [first, second] = createInitialDoc("새 대형", [{ name: "" }, { name: "가나", memberId: "m1" }]).dancers;
  assert.deepEqual([first.name, first.memberId, second.name, second.memberId], ["인원 1", null, "가나", "m1"]);
});

const FILE = {
  type: "manchui-formation",
  version: 1,
  title: "파일",
  stage: { width: 12, depth: 9, marks: [] },
  bpm: 120,
  beatOffsetMs: 300,
  tempoChanges: [],
  dancers: [{ id: "a", name: "", color: "#ff0000", memberId: "m1" }],
  formations: [{ id: "f", positions: { a: { x: 1, y: 2 } }, curves: { a: { dx: 1, dy: 0 } }, note: "메모" }],
  audioAssetId: "x",
};

test("파일에서 가져오기: 내용은 그대로, 음원과 팀원 연결은 뺀다", () => {
  const doc = parseShareFile(JSON.stringify(FILE));
  assert.deepEqual(doc.formations, FILE.formations);
  assert.deepEqual(doc.stage, FILE.stage);
  assert.equal(doc.bpm, 120);
  assert.deepEqual(doc.dancers, [{ id: "a", name: "댄서 1", color: "#ff0000", memberId: null }]);
  assert.equal("audioAssetId" in doc, false);
});

test("대형 파일이 아니거나 더 새 버전이면 까닭을 알린다", () => {
  for (const text of ["", "null", "{}", "[1]", JSON.stringify({ ...FILE, type: "x" }), JSON.stringify({ ...FILE, dancers: null })]) {
    assert.throws(() => parseShareFile(text), /대형 파일이 아니에요/);
  }
  assert.throws(() => parseShareFile(JSON.stringify({ ...FILE, version: 2 })), /새 버전/);
});
