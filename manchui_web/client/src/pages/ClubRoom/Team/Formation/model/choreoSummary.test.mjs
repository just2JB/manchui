import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createInitialDoc } from "./newChoreo.js";
import { summarize } from "./choreoSummary.js";

const { serializeSummary } = createRequire(import.meta.url)("../../../../../../../server/utils/formation/summary.js");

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
    const doc = createInitialDoc("후렴 안무", people(count));
    const [first] = doc.formations;
    if (count) first.positions[doc.dancers[0].id] = { x: 1.23456, y: 2.98765 };
    const two = { ...doc, formations: [first, { ...first, id: "f2", holdMs: 2500 }] };
    const wide = { ...doc, stage: { ...doc.stage, left: 2, thrust: { width: 2, depth: 3 }, grid: 0.5 } };
    for (const now of [doc, two, { ...doc, audioAssetId: "a".repeat(24) }, wide]) {
      const { _id, updatedAt, updatedByName, ...expected } = serverSummary(now);
      assert.deepEqual(summarize(now), expected, `${count}명`);
    }
  }
});
