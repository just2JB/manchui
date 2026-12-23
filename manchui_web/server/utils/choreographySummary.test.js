const test = require("node:test");
const assert = require("node:assert/strict");
const { TRAIL_MAX, previewOf, serializeSummary } = require("./choreographySummary");

const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `d${i}`, color: i ? "#fff" : undefined }));
const spots = (n, y) => Object.fromEntries(people(n).map((d, i) => [d.id, { x: i + 0.123456, y, facing: 3 }]));

test("카드 미리보기: 첫 자리와 다음 자리만, 소수 둘째 자리까지", () => {
  const preview = previewOf({ stage: { width: 12, depth: 6 }, dancers: people(2), first: spots(2, 1), next: spots(1, 4) });
  assert.deepEqual(preview, {
    w: 12,
    h: 6,
    dots: [
      { x: 0.12, y: 1, c: null, to: { x: 0.12, y: 4 } },
      { x: 1.12, y: 1, c: "#fff", to: null },
    ],
  });
});

test("무대가 네모 하나가 아니면 모양도 보낸다", () => {
  const thrust = { width: 2, depth: 3, offset: 0 };
  const stage = { width: 10, depth: 8, front: 1, back: 0, left: 0, right: 0, thrust, grid: 0.5, marks: [{ id: "m1" }] };
  assert.deepEqual(previewOf({ stage }), { w: 10, h: 8, extra: { front: 1, thrust, grid: 0.5 }, dots: [] });
  assert.deepEqual(previewOf({ stage: { width: 10, depth: 8, front: 0, thrust: null, grid: 1 } }), { w: 10, h: 8, dots: [] });
});

test("자리가 없거나 잘못된 사람은 빼고, 대형이 없어도 무대는 그린다", () => {
  const broken = { d0: { x: "없음", y: 1 }, d1: null };
  assert.deepEqual(previewOf({ dancers: people(3), first: broken, next: null }), { w: 10, h: 8, dots: [] });
  assert.deepEqual(previewOf({}), { w: 10, h: 8, dots: [] });
});

test("사람이 많으면 다음 자리는 보내지 않는다", () => {
  const many = (n) => previewOf({ dancers: people(n), first: spots(n, 1), next: spots(n, 2) }).dots;
  assert.ok(many(TRAIL_MAX).every((dot) => dot.to));
  assert.ok(many(TRAIL_MAX + 1).every((dot) => !("to" in dot)));
});

test("목록 한 줄", () => {
  const names = new Map([["u1", "지우"]]);
  const row = serializeSummary(
    { _id: "c1", title: "오프닝", dancers: people(2), formationCount: 3, durationMs: 9000, updatedAt: "2026-12-24", createdBy: "u1", first: spots(2, 1), next: null },
    names,
  );
  assert.equal(row.dancerCount, 2);
  assert.equal(row.formationCount, 3);
  assert.equal(row.durationMs, 9000);
  assert.equal(row.updatedByName, "지우");
  assert.equal(row.preview.dots.length, 2);
  assert.equal(serializeSummary({ _id: "c2", title: "빈 것" }, names).durationMs, 0);
});
