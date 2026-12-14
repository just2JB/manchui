const test = require("node:test");
const assert = require("node:assert/strict");
const { participationWeight, normalizeParticipants, normalizePrizes, drawProblem, runLotteryDraw } = require("./lotteryDraw");

test("가중치는 회차에서 정한 횟수까지만", () => {
  assert.equal(participationWeight(1, 3), 1);
  assert.equal(participationWeight(2, 3), 2);
  assert.equal(participationWeight(7, 3), 3);
  assert.equal(participationWeight(7, 5), 5);
  assert.equal(participationWeight(0, 3), 1);
});

test("같은 이름은 합치고, 빈 이름 · 빈 상품은 뺀다", () => {
  assert.deepEqual(
    normalizeParticipants([{ name: " 김민서 ", entries: 1 }, { name: "김민서", entries: 2 }, { name: "", entries: 3 }, { name: "이영현" }]),
    [{ name: "김민서", entries: 3 }, { name: "이영현", entries: 1 }],
  );
  assert.deepEqual(normalizePrizes([{ label: "치킨", winnerCount: "2" }, { label: " ", winnerCount: 1 }]), [{ label: "치킨", winnerCount: 2 }]);
});

test("추첨할 수 없는 이유", () => {
  assert.match(drawProblem([], [{ name: "a", entries: 1 }]), /상품/);
  assert.match(drawProblem([{ label: "x", winnerCount: 1 }], []), /참여자/);
  assert.match(drawProblem([{ label: "x", winnerCount: 3 }], [{ name: "a", entries: 1 }]), /적어요/);
  assert.equal(drawProblem([{ label: "x", winnerCount: 1 }], [{ name: "a", entries: 1 }]), "");
});

test("한 사람은 한 번만 당첨, 상품 수만큼 배정", () => {
  const prizes = [{ label: "치킨", winnerCount: 2 }, { label: "커피", winnerCount: 3 }];
  const people = Array.from({ length: 8 }, (_, i) => ({ name: `p${i}`, entries: (i % 4) + 1 }));
  for (let round = 0; round < 50; round++) {
    const results = runLotteryDraw(prizes, people, 3);
    assert.equal(results.length, 5);
    assert.equal(new Set(results.map((r) => r.name)).size, 5);
    assert.equal(results.filter((r) => r.prize === "치킨").length, 2);
    assert.equal(results.filter((r) => r.prize === "커피").length, 3);
  }
  assert.throws(() => runLotteryDraw(prizes, people.slice(0, 2)), (e) => e.status === 400);
});

test("가중치가 큰 사람이 더 자주 뽑힌다", () => {
  const counts = { heavy: 0, light: 0 };
  for (let i = 0; i < 3000; i++) {
    const [w] = runLotteryDraw([{ label: "x", winnerCount: 1 }], [{ name: "heavy", entries: 3 }, { name: "light", entries: 1 }], 3);
    counts[w.name] += 1;
  }
  assert.ok(counts.heavy > counts.light * 2, JSON.stringify(counts));
});
