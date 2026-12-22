import { test } from "node:test";
import assert from "node:assert/strict";
import {
  centerSpotsOn,
  createInitialDoc,
  curveAnchors,
  curvePointAt,
  resizeStage,
  setCurve,
  splitCurve,
  swapSelection,
  alignSelection,
  uniqueTitle,
  TITLE_MAX,
} from "./formationModel.js";

test("겹치지 않는 이름: 번호를 붙이고, 긴 이름도 번호가 잘리지 않는다", () => {
  const list = (...titles) => titles.map((title) => ({ title }));
  assert.equal(uniqueTitle("새 대형", list("다른 이름")), "새 대형");
  assert.equal(uniqueTitle("새 대형", list("새 대형")), "새 대형 2");
  assert.equal(uniqueTitle("새 대형", list("새 대형", "새 대형 2")), "새 대형 3");
  const long = "가".repeat(TITLE_MAX);
  assert.equal(uniqueTitle(long, list(long)), `${"가".repeat(TITLE_MAX - 2)} 2`);
});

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

const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;

test("점 2개 동선은 두 점을 1/3, 2/3 에서 지난다", () => {
  const a = { x: 1, y: 1 };
  const b = { x: 7, y: 4 };
  const bend = { dx: 0.5, dy: -1, dx2: -0.7, dy2: 0.4 };
  const [q1, q2] = curveAnchors(a, b, bend);
  assert.ok(near(curvePointAt(a, b, bend, 1 / 3), q1));
  assert.ok(near(curvePointAt(a, b, bend, 2 / 3), q2));
  assert.ok(near(curvePointAt(a, b, bend, 0), a));
  assert.ok(near(curvePointAt(a, b, bend, 1), b));
});

test("점 1개 동선은 가운데 점을 지나고, 나눠도 모양이 같다", () => {
  let doc = createInitialDoc("곡", [{ name: "가" }]);
  const id = doc.dancers[0].id;
  doc = {
    ...doc,
    formations: [
      doc.formations[0],
      { ...doc.formations[0], id: "f2", positions: { [id]: { x: 1, y: 1 } } },
    ],
  };
  doc = { ...doc, formations: [{ ...doc.formations[0], positions: { [id]: { x: 5, y: 3 } } }, doc.formations[1]] };
  doc = setCurve(doc, 1, id, { dx: 0.6, dy: 0.6 });
  const a = doc.formations[0].positions[id];
  const b = doc.formations[1].positions[id];
  const bend = doc.formations[1].curves[id];
  const [mid] = curveAnchors(a, b, bend);
  assert.ok(near(curvePointAt(a, b, bend, 0.5), mid));
  const split = splitCurve(doc, 1, id).formations[1].curves[id];
  assert.ok(split.dx2 != null);
  for (const t of [0.2, 0.5, 0.8]) {
    const p = curvePointAt(a, b, bend, t);
    const q = curvePointAt(a, b, split, t);
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.03);
  }
});

test("무대 크기를 바꿔도 사람 · 마킹은 가운데 기준 그대로", () => {
  let doc = createInitialDoc("곡", [{ name: "가" }]);
  const id = doc.dancers[0].id;
  const { width, depth } = doc.stage;
  doc = {
    ...doc,
    stage: { ...doc.stage, marks: [{ id: "m1", x: width / 2 + 1, y: depth / 2, shape: "t", color: "#facc15" }] },
    formations: [{ ...doc.formations[0], positions: { [id]: { x: width / 2 - 1, y: depth / 2 + 1 } } }],
  };
  const next = resizeStage(doc, { ...doc.stage, width: width + 4, depth: depth + 2 });
  const p = next.formations[0].positions[id];
  assert.deepEqual(p, { x: (width + 4) / 2 - 1, y: (depth + 2) / 2 + 1 });
  const m = next.stage.marks[0];
  assert.deepEqual({ x: m.x, y: m.y }, { x: (width + 4) / 2 + 1, y: (depth + 2) / 2 });
});

test("직선도 점 2개로 나눌 수 있다", () => {
  let doc = createInitialDoc("곡", [{ name: "가" }]);
  const id = doc.dancers[0].id;
  const f = doc.formations[0];
  doc = { ...doc, formations: [f, { ...f, id: "f2", positions: { [id]: { x: 1, y: 1 } } }] };
  const curve = splitCurve(doc, 1, id).formations[1].curves[id];
  assert.deepEqual(curve, { dx: 0, dy: 0, dx2: 0, dy2: 0 });
});

test("정렬: 한 줄 · 간격 맞춤", () => {
  const doc = createInitialDoc("곡", [{ name: "가" }, { name: "나" }, { name: "다" }]);
  const ids = doc.dancers.map((d) => d.id);
  const pos = { [ids[0]]: { x: 1, y: 2 }, [ids[1]]: { x: 2, y: 3 }, [ids[2]]: { x: 5, y: 4 } };
  const base = { ...doc, formations: [{ ...doc.formations[0], positions: pos }] };
  const row = alignSelection(base, 0, ids, "row").formations[0].positions;
  assert.deepEqual(ids.map((id) => row[id].y), [3, 3, 3]);
  assert.deepEqual(ids.map((id) => row[id].x), [1, 2, 5]);
  const spread = alignSelection(base, 0, ids, "spreadX").formations[0].positions;
  assert.deepEqual(ids.map((id) => spread[id].x), [1, 3, 5]);
  assert.equal(alignSelection(base, 0, [ids[0]], "row"), base);
});
