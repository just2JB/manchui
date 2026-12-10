import { test } from "node:test";
import assert from "node:assert/strict";
import { buildShareFile, parseShareFile, safeFileName, sheetPages } from "./formationShare.js";
import { createInitialDoc } from "./formationModel.js";

test("데이터 파일: 댄서 이름은 번호로, 팀원 연결·음원은 빼고 다시 읽힌다", () => {
  const doc = {
    ...createInitialDoc("곡", [{ name: "민수", memberId: "m1" }, { name: "지수", memberId: "m2" }]),
    audioAssetId: "a1",
  };
  doc.formations[0].note = "A 발옆발";
  const file = buildShareFile(doc);
  assert.deepEqual(file.dancers.map((d) => d.name), ["댄서 1", "댄서 2"]);
  assert.ok(!JSON.stringify(file).includes("m1"));
  assert.ok(!("audioAssetId" in file));
  const back = parseShareFile(JSON.stringify(file));
  assert.equal(back.audioAssetId, null);
  assert.equal(back.formations[0].note, "A 발옆발");
  assert.ok(back.dancers.every((d) => d.memberId === null));
});

test("대형 파일이 아니면 거절", () => {
  assert.throws(() => parseShareFile("{}"), /대형 파일이 아니에요/);
  assert.throws(() => parseShareFile("not json"), /대형 파일이 아니에요/);
});

test("파일 이름 정리", () => {
  assert.equal(safeFileName('a/b:c*?"<>|'), "abc");
  assert.equal(safeFileName("  "), "대형");
});

test("정리표 장 나누기: 12개까지 한 장, 넘치면 고르게", () => {
  const sizes = (n) => sheetPages(n).map((r) => r.to - r.from);
  assert.deepEqual(sizes(12), [12]);
  assert.deepEqual(sizes(13), [7, 6]);
  assert.deepEqual(sizes(25), [9, 8, 8]);
});
