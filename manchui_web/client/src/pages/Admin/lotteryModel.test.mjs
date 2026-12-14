import test from "node:test";
import assert from "node:assert/strict";
import { drawProblem, mergeParticipants, parseParticipantText, resultsByPrize, resultsText, weightOf } from "./lotteryModel.js";

test("붙여넣기: 줄마다 이름, 같은 이름은 횟수로 합친다", () => {
  assert.deepEqual(parseParticipantText("김민서\n공지민\n김민서\n\n 유하정 "), [
    { name: "김민서", entries: 2 },
    { name: "공지민", entries: 1 },
    { name: "유하정", entries: 1 },
  ]);
});

test("붙여넣기: 횟수 적는 여러 방식", () => {
  assert.deepEqual(parseParticipantText("김민서 3\n공지민 x2\n유하정 4회\n이영현, 2\n김기빈\t3"), [
    { name: "김민서", entries: 3 },
    { name: "공지민", entries: 2 },
    { name: "유하정", entries: 4 },
    { name: "이영현", entries: 2 },
    { name: "김기빈", entries: 3 },
  ]);
  assert.deepEqual(parseParticipantText("김민서, 공지민, 유하정"), [
    { name: "김민서", entries: 1 },
    { name: "공지민", entries: 1 },
    { name: "유하정", entries: 1 },
  ]);
  assert.deepEqual(parseParticipantText("민서2"), [{ name: "민서2", entries: 1 }]);
});

test("목록에 더하기 · 가중치 · 추첨 막는 이유", () => {
  assert.deepEqual(mergeParticipants([{ name: "a", entries: 1 }], [{ name: "a", entries: 2 }, { name: "b", entries: 1 }]), [
    { name: "a", entries: 3 },
    { name: "b", entries: 1 },
  ]);
  assert.equal(weightOf(5, 3), 3);
  assert.equal(weightOf(2, 3), 2);
  assert.match(drawProblem([{ label: "치킨", winnerCount: 3 }], [{ name: "a", entries: 1 }]), /적어요/);
  assert.equal(drawProblem([{ label: "치킨", winnerCount: 1 }], [{ name: "a", entries: 1 }]), "");
});

test("결과는 상품 순서대로 묶고 복사용 글로", () => {
  const groups = resultsByPrize(
    [{ name: "유하정", prize: "커피" }, { name: "김민서", prize: "치킨" }, { name: "공지민", prize: "커피" }],
    [{ label: "치킨" }, { label: "커피" }],
  );
  assert.deepEqual(groups.map((g) => [g.prize, g.winners.map((w) => w.name)]), [["치킨", ["김민서"]], ["커피", ["공지민", "유하정"]]]);
  assert.equal(resultsText("MT", groups), "[MT] 추첨 결과\n치킨: 김민서\n커피: 공지민, 유하정");
});
