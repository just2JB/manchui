const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  isRangeFree,
  findOtherTimes,
  isRecommended,
  splitByCapacity,
  compareRooms,
  slotsFromReservations,
  roomCode,
  capacityFromName,
  mergeRooms,
} = require("./roomFinder");
const { STUDIO_PRESETS } = require("./studioPresets");

/** 한 시간짜리 칸. busy 에 적은 시(hour)만 찼다 */
const day = (busy = [], from = 0, to = 24) =>
  Array.from({ length: to - from }, (_, i) => ({ start: (from + i) * 60, free: !busy.includes(from + i) }));

test("연습 시간이 전부 비어 있어야 빈 방", () => {
  assert.equal(isRangeFree(day([18, 21]), 19 * 60, 21 * 60), true);
  assert.equal(isRangeFree(day([20]), 19 * 60, 21 * 60), false);
  assert.equal(isRangeFree(day([], 0, 24), 22 * 60, 24 * 60), true);
});

test("시간표에 없는 시간(영업 전 · 후)은 빈 시간이 아니다", () => {
  assert.equal(isRangeFree(day([], 10, 22), 21 * 60, 23 * 60), false);
  assert.equal(isRangeFree([], 19 * 60, 20 * 60), false);
});

test("중간 칸이 빠진 시간표: 빠진 시간을 빈 시간으로 보지 않는다", () => {
  const slots = [10, 12, 14].map((hour) => ({ start: hour * 60, free: true }));
  assert.equal(isRangeFree(slots, 10 * 60, 12 * 60), false);
  assert.equal(isRangeFree(slots, 12 * 60, 13 * 60), true);
});

test("30분 단위 시간표: 중간 30분이 차 있으면 안 된다", () => {
  const slots = Array.from({ length: 48 }, (_, i) => ({ start: i * 30, free: i !== 39 })); // 19:30 만 참
  assert.equal(isRangeFree(slots, 19 * 60, 20 * 60), false);
  assert.equal(isRangeFree(slots, 20 * 60, 22 * 60), true);
});

test("다른 시간은 같은 길이로, 가까운 순으로, 지난 시간은 빼고", () => {
  const slots = day([19, 20, 21]);
  assert.deepEqual(findOtherTimes(slots, { startHour: 19, endHour: 21, earliestHour: 17 }), [
    { startHour: 17, endHour: 19 },
    { startHour: 22, endHour: 24 },
  ]);
});

test("정원이 모자란 방과 꺼 둔 방은 빼고, 정원을 모르는 방은 남긴다", () => {
  const studio = {
    rooms: [
      { name: "작은 방", capacity: 3, enabled: true },
      { name: "큰 방", capacity: 15, enabled: true },
      { name: "모름", capacity: null, enabled: true },
      { name: "합주실", capacity: 30, enabled: false },
    ],
  };
  const { fit, tooSmall } = splitByCapacity([studio], 10);
  assert.deepEqual(fit.map(({ room }) => room.name), ["큰 방", "모름"]);
  assert.equal(tooSmall, 1);
});

test("예시 연습실: 10명이면 E2 · E10 과 정원을 모르는 803 이 남는다", () => {
  const { fit } = splitByCapacity(STUDIO_PRESETS, 10);
  assert.deepEqual(fit.map(({ room }) => room.name), ["E2", "E10", "803", "Blanc"]);
});

test("순서: 빈 방(작은 방 먼저) → 다른 시간이 있는 방 → 확인 못 한 방 → 하루 종일 찬 방", () => {
  const room = (place, status, capacity, otherTimes = []) => ({ place, status, capacity, hourlyRate: 7000, otherTimes });
  const sorted = [
    room("꽉 참", "busy", 5),
    room("연결 안 됨", "unlinked", 5),
    room("큰 방", "free", 30),
    room("다른 시간", "busy", 5, [{ startHour: 17, endHour: 19 }]),
    room("작은 방", "free", 8),
    room("실패", "unknown", 5),
  ].sort(compareRooms);
  assert.deepEqual(sorted.map((r) => r.place), ["작은 방", "큰 방", "다른 시간", "실패", "연결 안 됨", "꽉 참"]);
});

test("동아리방: 예약된 시간만 차고, 비어 있으면 맨 앞", () => {
  const slots = slotsFromReservations([{ time: [19, 20] }, { time: ["22"] }]);
  assert.equal(isRangeFree(slots, 18 * 60, 20 * 60), false);
  assert.equal(isRangeFree(slots, 21 * 60, 22 * 60), true);
  assert.equal(isRangeFree(slots, 22 * 60, 23 * 60), false);
  assert.equal(isRangeFree(slotsFromReservations([]), 0, 24 * 60), true);
  const room = (place, status, source) => ({ place, status, source, capacity: null, hourlyRate: 0, otherTimes: [] });
  const sorted = [room("가", "free", "naver"), room("동방", "free", "club"), room("나", "busy", "club")].sort(compareRooms);
  assert.deepEqual(sorted.map((r) => r.place), ["동방", "가", "나"]);
});

test("추천 인원: 범위 안이면 추천하고, 정원보다 많아도 남기고, 빈 방 가운데 맨 앞에 둔다", () => {
  const between = { recommendFrom: 5, recommendTo: 8 };
  assert.deepEqual([4, 5, 8, 9].map((n) => isRecommended(between, n)), [false, true, true, false]);
  assert.equal(isRecommended({ recommendTo: 4 }, 1), true);
  assert.equal(isRecommended({ recommendFrom: 10 }, 40), true);
  assert.equal(isRecommended({}, 5), false);

  const rooms = [{ name: "작은 추천", capacity: 3, enabled: true, ...between }, { name: "작은 방", capacity: 3, enabled: true }];
  assert.deepEqual(splitByCapacity([{ rooms }], 5).fit.map(({ room }) => room.name), ["작은 추천"]);

  const room = (place, status, extra) => ({ place, status, capacity: 10, hourlyRate: 7000, otherTimes: [], ...extra });
  const sorted = [
    room("동방", "free", { source: "club" }),
    room("찬 추천", "busy", { recommended: true }),
    room("추천", "free", { recommended: true }),
  ].sort(compareRooms);
  assert.deepEqual(sorted.map((r) => r.place), ["추천", "동방", "찬 추천"]);
});

test("방 번호와 정원을 이름에서 읽는다", () => {
  assert.equal(roomCode("E2 댄스연습실(대형룸)"), "E2");
  assert.equal(roomCode("[한대앞] e-10호 댄스실"), "E10");
  assert.equal(roomCode("댄스연습실"), null);
  assert.equal(capacityFromName("댄스실 (8~15인)"), 15);
  assert.equal(capacityFromName("E2 댄스연습실"), null);
});

test("네이버 방 목록을 이어도 관리자가 고친 값은 남는다", () => {
  const rooms = [
    { name: "E2", bizItemId: null, capacity: 12, hourlyRate: 9000, enabled: true },
    { name: "E1", bizItemId: "9", capacity: 4, hourlyRate: 0, enabled: true },
  ];
  const items = [
    { bizItemId: "21", name: "E2 댄스연습실", closed: false },
    { bizItemId: "22", name: "E2 댄스연습실 패키지", closed: false },
    { bizItemId: "10", name: "E10 댄스실 30인", closed: false },
  ];
  const merged = mergeRooms(rooms, items);
  assert.equal(merged[0].bizItemId, "21");
  assert.equal(merged[0].capacity, 12);
  assert.equal(merged[1].bizItemId, null); // 네이버에서 없어진 방
  assert.deepEqual(merged.slice(2).map((r) => [r.name, r.capacity, r.enabled]), [
    ["E2 댄스연습실 패키지", null, false],
    ["E10 댄스실 30인", 30, true],
  ]);
  assert.deepEqual(mergeRooms(merged, items), merged);
});

test("칸이 하나뿐이면 30분으로 보고, 그 뒤 시간을 빈 것으로 보지 않는다", () => {
  const slots = [{ start: 23 * 60, free: true }];
  assert.equal(isRangeFree(slots, 23 * 60, 23 * 60 + 30), true);
  assert.equal(isRangeFree(slots, 23 * 60, 24 * 60), false);
});
