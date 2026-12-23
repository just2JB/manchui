const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hasBadWords } = require("./badWords");

test("심한 욕설과 음란한 말은 받지 않는다", () => {
  for (const text of ["씨발 뭐야", "아 시발", "병신같네", "개새끼야", "좆같다", "FUCK you", "what a bitch"]) {
    assert.ok(hasBadWords(text), text);
  }
});

test("연습 이야기에 나오는 멀쩡한 말은 받는다", () => {
  const fine = [
    "다시 발을 맞춰요",
    "다시발끝부터 해요",
    "역시발동작이 중요해요",
    "시발점은 왼쪽 앞이에요",
    "보지 말고 앞을 봐요",
    "자지 말고 연습 나와요",
    "개 새 자리로 옮겨요",
    "새끼손가락까지 펴요",
    "2열 간격이 좁아요",
    "Scunthorpe assassin",
  ];
  for (const text of fine) assert.ok(!hasBadWords(text), text);
});
