import test from "node:test";
import assert from "node:assert/strict";
import { costSavedMessage, isUnsetPlace, periodParams, placeSavedMessage, savedCounts } from "./adminPracticeModel.js";

test("미정 판별: 비었거나 '미확정'", () => {
  assert.equal(isUnsetPlace(""), true);
  assert.equal(isUnsetPlace("  미확정 "), true);
  assert.equal(isUnsetPlace(null), true);
  assert.equal(isUnsetPlace("동방"), false);
});

test("서버에 보낼 기간: 날짜 모양인 쪽만, 비운 쪽은 열어 둔다", () => {
  assert.deepEqual(periodParams({ from: "2026-12-25" }), { from: "2026-12-25" });
  assert.deepEqual(periodParams({ from: "2026-12-01", to: "2026-12-31" }), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(periodParams({ from: "", to: "2026-12-31" }), { to: "2026-12-31" });
  assert.deepEqual(periodParams({ from: "2026-12", to: undefined }), {});
  assert.deepEqual(periodParams(undefined), {});
});

test("저장 응답 건수: 찾은 수 · 바뀐 수, 예전 서버는 보낸 수로", () => {
  assert.deepEqual(savedCounts({ matchedCount: 2, updatedCount: 1 }, 3), { matched: 2, updated: 1 });
  assert.deepEqual(savedCounts({ updatedCount: 1 }, 3), { matched: 3, updated: 1 });
  assert.deepEqual(savedCounts({ placeCost: 1000 }, 1), { matched: 1, updated: 1 });
  assert.deepEqual(savedCounts(undefined, 2), { matched: 2, updated: 2 });
});

test("연습실 배정 알림: 찾은 수로 세고, 지워진 연습은 덧붙인다", () => {
  assert.equal(placeSavedMessage({ place: "동방", sent: 3, matched: 3, updated: 3 }), "동방 · 3건 배정했어요");
  assert.equal(
    placeSavedMessage({ place: "동방", sent: 3, matched: 2, updated: 2 }),
    "동방 · 2건 배정했어요 (지워진 연습 1건 빠짐)",
  );
  assert.equal(placeSavedMessage({ place: "동방", sent: 1, matched: 0, updated: 0 }), "그사이 지워진 연습이에요");
});

test("미정으로 되돌리기 알림: 이미 미정이던 것은 바뀐 수에서 빠진다", () => {
  assert.equal(placeSavedMessage({ place: "미확정", sent: 3, matched: 3, updated: 2 }), "2건을 미정으로 되돌렸어요");
  assert.equal(placeSavedMessage({ place: "", sent: 2, matched: 2, updated: 0 }), "이미 미정이에요");
  assert.equal(
    placeSavedMessage({ place: "미확정", sent: 3, matched: 2, updated: 2 }),
    "2건을 미정으로 되돌렸어요 (지워진 연습 1건 빠짐)",
  );
  assert.equal(placeSavedMessage({ place: "미확정", sent: 1, matched: 0, updated: 0 }), "그사이 지워진 연습이에요");
});

test("금액 저장 알림은 덜 찾았을 때만", () => {
  assert.equal(costSavedMessage({ sent: 1, matched: 1 }), "");
  assert.equal(costSavedMessage({ sent: 1, matched: 0 }), "그사이 지워진 연습이에요");
  assert.equal(costSavedMessage({ sent: 3, matched: 2 }), "2건 저장했어요 (지워진 연습 1건 빠짐)");
});
