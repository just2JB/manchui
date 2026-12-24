/**
 * 안무 데이터 검사 단위 테스트 (Node 기본 테스트 도구).
 * 실행: server 폴더에서 npm test
 */
const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { cleanChoreographyPayload, LIMITS } = require("./choreography");

const team = { members: ["u1", "u2"] };
const base = (patch = {}) => ({
  title: "공연",
  stage: { width: 10, depth: 8 },
  dancers: [{ id: "d1", name: "A", color: "#FF0000", memberId: "u1" }],
  formations: [{ id: "f1", name: "", holdMs: 4000, positions: { d1: { x: 3, y: 4 } } }],
  ...patch,
});
const clean = (patch) => cleanChoreographyPayload(base(patch), team);

describe("필수 값", () => {
  test("정상 입력은 통과", () => {
    const r = clean();
    assert.equal(r.ok, true);
    assert.deepEqual(r.value.formations[0].positions, { d1: { x: 3, y: 4 } });
    assert.equal(r.value.dancers[0].color, "#ff0000");
  });

  test("제목이 비면 거절", () => {
    assert.equal(clean({ title: "  " }).ok, false);
  });

  test("대형이 없으면 거절", () => {
    assert.equal(clean({ formations: [] }).ok, false);
  });

  test("인원·대형 개수 제한", () => {
    const dancers = Array.from({ length: LIMITS.dancers + 1 }, (_, i) => ({ id: `d${i}`, name: "x" }));
    assert.equal(clean({ dancers }).ok, false);
    const formations = Array.from({ length: LIMITS.formations + 1 }, (_, i) => ({ id: `f${i}` }));
    assert.equal(clean({ formations }).ok, false);
  });

  test("id 가 겹치거나 이상하면 거절", () => {
    assert.equal(clean({ dancers: [{ id: "d1" }, { id: "d1" }] }).ok, false);
    assert.equal(clean({ dancers: [{ id: "a b" }] }).ok, false);
    assert.equal(clean({ dancers: [{ id: "__proto__" }] }).ok, false);
    assert.equal(clean({ dancers: [{ id: "constructor" }] }).ok, false);
    assert.equal(clean({ formations: [{ id: "f1" }, { id: "f1" }] }).ok, false);
  });
});

describe("값 정리", () => {
  test("팀원이 아니거나 겹친 연결은 끊는다", () => {
    const r = clean({
      dancers: [
        { id: "d1", memberId: "u1" },
        { id: "d2", memberId: "u1" },
        { id: "d3", memberId: "stranger" },
      ],
    });
    assert.deepEqual(r.value.dancers.map((d) => d.memberId), ["u1", null, null]);
  });

  test("위치는 무대 범위 안으로, 없는 댄서 위치는 버린다", () => {
    const r = clean({
      formations: [{ id: "f1", positions: { d1: { x: -9, y: 99 }, ghost: { x: 1, y: 1 } } }],
    });
    assert.deepEqual(r.value.formations[0].positions, { d1: { x: 0, y: 8 } });
  });

  test("3D 방향 · 몸 높이: 범위 안으로, 기본값은 뺀다", () => {
    const r = clean({
      dancers: [
        { id: "d1", name: "A" },
        { id: "d2", name: "B" },
      ],
      formations: [
        {
          id: "f1",
          positions: { d1: { x: 1, y: 1, facing: -90, level: 9 }, d2: { x: 1, y: 1, facing: 360, level: 0 } },
        },
      ],
    });
    assert.deepEqual(r.value.formations[0].positions, {
      d1: { x: 1, y: 1, facing: 270, level: 3 },
      d2: { x: 1, y: 1 },
    });
  });

  test("사물(큐브 · 계단 …)은 크기 배율을 범위 안으로, 마킹은 크기 없음", () => {
    const r = clean({
      stage: {
        width: 10,
        depth: 8,
        marks: [
          { id: "m1", x: 1, y: 1, shape: "stairs", size: 9 },
          { id: "m2", x: 1, y: 1, shape: "cube", size: 1 },
          { id: "m3", x: 1, y: 1, shape: "t", size: 2 },
        ],
      },
    });
    const [m1, m2, m3] = r.value.stage.marks;
    assert.equal(m1.shape, "stairs");
    assert.equal(m1.size, 3);
    assert.equal(m2.size, undefined);
    assert.equal(m3.size, undefined);
  });

  test("대형 메모는 한 개, 길이 제한", () => {
    const r = clean({ formations: [{ id: "f1", positions: {}, note: "  a\r\nb" + "x".repeat(900) }] });
    assert.equal(r.value.formations[0].note.length, LIMITS.note);
    assert.ok(r.value.formations[0].note.startsWith("a\nb"));
  });

  test("무대 아래 공간·돌출 무대만큼 범위가 넓어진다", () => {
    const r = clean({
      stage: { width: 10, depth: 8, left: 2, front: 1, thrust: { width: 2, depth: 3 } },
      formations: [{ id: "f1", positions: { d1: { x: -9, y: 99 } } }],
    });
    assert.deepEqual(r.value.formations[0].positions.d1, { x: -2, y: 11 });
  });

  test("무대 크기·바닥 공간 범위", () => {
    const { stage } = clean({ stage: { width: 999, depth: "x", back: 50, thrust: { depth: 0 } } }).value;
    assert.equal(stage.width, LIMITS.stageMax);
    assert.equal(stage.depth, 8);
    assert.equal(stage.back, LIMITS.stageExtraMax);
    assert.equal(stage.thrust, null);
  });

  test("격자 한 칸: 기본 1m, 0.3~2m", () => {
    assert.equal(clean({ stage: { width: 10, depth: 8 } }).value.stage.grid, 1);
    assert.equal(clean({ stage: { width: 10, depth: 8, grid: 0.6 } }).value.stage.grid, 0.6);
    assert.equal(clean({ stage: { width: 10, depth: 8, grid: 0.01 } }).value.stage.grid, 0.3);
    assert.equal(clean({ stage: { width: 10, depth: 8, grid: null } }).value.stage.grid, 1);
  });

  test("마킹: 잘못된 항목은 빼고 값은 정리", () => {
    const { marks } = clean({
      stage: {
        width: 10,
        depth: 8,
        marks: [
          { id: "m1", x: 50, y: 2, shape: "star", color: "red", rot: -90 },
          { id: "m1", x: 1, y: 1 },
          { id: "<bad>", x: 1, y: 1 },
          { id: "m2", x: "nan", y: 1 },
        ],
      },
    }).value.stage;
    assert.deepEqual(marks, [{ id: "m1", x: 10, y: 2, shape: "t", color: "#facc15", rot: 270 }]);
  });

  test("센터는 실제 댄서 id 일 때만", () => {
    const r = clean({
      formations: [
        { id: "f1", centerId: "d1", positions: {} },
        { id: "f2", centerId: "ghost", positions: {} },
      ],
    });
    assert.deepEqual(r.value.formations.map((f) => f.centerId), ["d1", null]);
  });

  test("BPM 범위 밖이면 박자 없음", () => {
    assert.equal(clean({ bpm: 128 }).value.bpm, 128);
    assert.equal(clean({ bpm: 5 }).value.bpm, null);
    assert.equal(clean({ bpm: null }).value.bpm, null);
  });

  test("템포 구간: 범위 밖·너무 가까운 것은 버리고 시각 순으로", () => {
    const r = clean({
      bpm: 120,
      beatOffsetMs: 400,
      tempoChanges: [
        { atMs: 60000, bpm: 128 },
        { atMs: 30000, bpm: 100 },
        { atMs: 30200, bpm: 110 },
        { atMs: 50000, bpm: 999 },
        { atMs: 300, bpm: 90 },
        { atMs: -5, bpm: 90 },
      ],
    });
    assert.deepEqual(r.value.tempoChanges, [
      { atMs: 30000, bpm: 100, offsetMs: 30000 },
      { atMs: 60000, bpm: 128, offsetMs: 60000 },
    ]);
    assert.equal(clean({ bpm: 120, tempoChanges: [{ atMs: 9000, bpm: 100, offsetMs: 9250 }] }).value.tempoChanges[0].offsetMs, 9250);
    assert.deepEqual(clean({ bpm: null, tempoChanges: [{ atMs: 9000, bpm: 100 }] }).value.tempoChanges, []);
  });

  test("이름의 제어 문자는 지운다", () => {
    assert.equal(clean({ title: "공\u0000연\n" }).value.title, "공연");
  });
});
