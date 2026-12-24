import { test } from "node:test";
import assert from "node:assert/strict";
import { findItem, uniqueTitle, withItem, withoutItem } from "./choreoList.js";
import { TITLE_MAX } from "./formationModel.js";

test("넣고 바꾸면 최근에 고친 것이 앞에 온다", () => {
  const item = (_id, day, title = _id) => ({ _id, title, updatedAt: `2026-12-${day}T00:00:00.000Z` });
  const list = { canEdit: true, choreographies: [item("a", 20), item("b", 10)] };

  const saved = withItem(list, item("b", 24, "고친 이름"));
  assert.deepEqual(saved.choreographies.map((one) => one.title), ["고친 이름", "a"]);
  assert.equal(saved.canEdit, true);
  assert.deepEqual(withItem(list, item("c", 15)).choreographies.map((one) => one._id), ["a", "c", "b"]);
  // 받은 목록은 건드리지 않는다
  assert.deepEqual(list.choreographies.map((one) => one._id), ["a", "b"]);
});

test("빼기", () => {
  const list = { choreographies: [{ _id: "a" }, { _id: "b" }] };
  assert.deepEqual(withoutItem(list, "a").choreographies, [{ _id: "b" }]);
  assert.equal(withoutItem(list, "없음"), list);
  assert.equal(findItem(list, "b"), list.choreographies[1]);
  assert.equal(findItem(list, "없음"), null);
  assert.equal(findItem(undefined, "a"), null);
});

test("겹치지 않는 이름: 번호를 붙이고, 긴 이름도 번호가 잘리지 않는다", () => {
  const items = (...titles) => titles.map((title) => ({ title }));
  assert.equal(uniqueTitle("새 대형", items("다른 이름")), "새 대형");
  assert.equal(uniqueTitle("새 대형", items("새 대형")), "새 대형 2");
  assert.equal(uniqueTitle("새 대형", items("새 대형", "새 대형 2")), "새 대형 3");
  const long = "가".repeat(TITLE_MAX);
  assert.equal(uniqueTitle(long, items(long)), `${"가".repeat(TITLE_MAX - 2)} 2`);
});
