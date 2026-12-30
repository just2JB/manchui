import assert from "node:assert/strict";
import { test } from "node:test";
import { matchRecentPlays, readRecentPlays, recordRecentPlay } from "./recentPlays.js";

const saved = new Map();
globalThis.window = { localStorage: { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } };

test("팀의 지금 목록에 맞춰 제목을 고치고 지워진 안무를 뺀다. 다른 팀의 것은 그대로 둔다", () => {
  for (const [id, teamId] of [["a", "t1"], ["b", "t1"], ["c", "t2"]]) recordRecentPlay("u1", { id, teamId, title: `옛 ${id}` });
  matchRecentPlays("u1", "t1", [{ _id: "a", title: "새 제목" }, { _id: "z", title: "연 적 없는 안무" }]);
  assert.deepEqual(readRecentPlays("u1").map(({ id, title }) => [id, title]), [["c", "옛 c"], ["a", "새 제목"]]);

  matchRecentPlays(null, "t1", []);
  assert.equal(readRecentPlays("u1").length, 2);
});
