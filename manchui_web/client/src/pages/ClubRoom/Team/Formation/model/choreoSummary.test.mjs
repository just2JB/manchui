import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createInitialDoc, duplicateFormation, normalizeStage, setPositions } from "../formationModel.js";
import { summarize } from "./choreoSummary.js";
import { findItem, withItem, withoutItem } from "./choreoList.js";

const { serializeSummary } = createRequire(import.meta.url)("../../../../../../../server/utils/choreographySummary.js");

/** 서버가 DB 에서 뽑아 만드는 요약 (SUMMARY_PROJECT 가 하는 일) */
const serverSummary = (doc) =>
  serializeSummary(
    {
      _id: "c1",
      title: doc.title,
      audioAssetId: doc.audioAssetId,
      stage: doc.stage,
      dancers: doc.dancers.map(({ id, color }) => ({ id, color })),
      formationCount: doc.formations.length,
      durationMs: doc.formations.reduce((sum, f) => sum + f.holdMs, 0),
      first: doc.formations[0]?.positions ?? null,
      next: doc.formations[1]?.positions ?? null,
    },
    new Map(),
  );

const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `댄서 ${i + 1}` }));

test("화면에서 만든 요약이 서버가 만든 요약과 같다", () => {
  for (const count of [0, 1, 4, 10, 11, 24]) {
    let doc = createInitialDoc("후렴 안무", people(count));
    if (count) doc = setPositions(doc, 0, { [doc.dancers[0].id]: { x: 1.23456, y: 2.98765 } });
    const wide = { ...doc, stage: normalizeStage({ ...doc.stage, left: 2, thrust: { width: 2, depth: 3 }, grid: 0.5 }) };
    for (const now of [doc, duplicateFormation(doc, 0), { ...doc, audioAssetId: "a".repeat(24) }, wide]) {
      const { _id, updatedAt, updatedByName, ...expected } = serverSummary(now);
      assert.deepEqual(summarize(now), expected, `${count}명`);
    }
  }
});

test("요약만으로도 무대를 제 모양으로 되살린다", () => {
  const plain = createInitialDoc("무대", people(2));
  assert.equal("extra" in summarize(plain).preview, false);
  const shapes = [{ front: 1.5, back: 1 }, { left: 2, right: 0.5, grid: 0.6 }, { thrust: { width: 3, depth: 2, offset: 1 } }];
  for (const shape of shapes) {
    const stage = normalizeStage({ width: 12, depth: 7, ...shape });
    const { w, h, extra } = summarize({ ...plain, stage }).preview;
    assert.deepEqual(normalizeStage({ ...extra, width: w, depth: h }), stage);
  }
});

test("목록: 넣고 바꾸면 최근에 고친 것이 앞에 온다", () => {
  const item = (_id, day, title = _id) => ({ _id, title, updatedAt: `2026-12-${day}T00:00:00.000Z` });
  const list = { canEdit: true, choreographies: [item("a", 20), item("b", 10)] };

  const saved = withItem(list, item("b", 24, "고친 이름"));
  assert.deepEqual(saved.choreographies.map((one) => one.title), ["고친 이름", "a"]);
  assert.equal(saved.canEdit, true);
  assert.deepEqual(withItem(list, item("c", 15)).choreographies.map((one) => one._id), ["a", "c", "b"]);
  // 받은 목록은 건드리지 않는다
  assert.deepEqual(list.choreographies.map((one) => one._id), ["a", "b"]);
});

test("목록: 빼기", () => {
  const list = { choreographies: [{ _id: "a" }, { _id: "b" }] };
  assert.deepEqual(withoutItem(list, "a").choreographies, [{ _id: "b" }]);
  assert.equal(withoutItem(list, "없음"), list);
  assert.equal(findItem(list, "b"), list.choreographies[1]);
  assert.equal(findItem(list, "없음"), null);
  assert.equal(findItem(undefined, "a"), null);
});
