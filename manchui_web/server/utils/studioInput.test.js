const { test } = require("node:test");
const assert = require("node:assert/strict");
const Studio = require("../models/Studio");
const { readRoomInput, readStudioInput } = require("./studioInput");
const { photoVersionOf } = require("./studioPhoto");

test("비밀번호와 관리자 메모는 따로 고르지 않으면 DB 에서 읽히지 않는다", () => {
  for (const field of ["password", "adminMemo"]) {
    assert.equal(Studio.schema.path(field).options.select, false);
  }
});

test("연습실 정보: 보내지 않은 칸은 저장된 값을 지우지 않는다", () => {
  const old = readStudioInput({ name: "연습실", rooms: [] }).value;
  for (const field of ["bookingText", "address", "indoorShoes", "password", "adminMemo"]) assert.equal(field in old, false);

  const { value } = readStudioInput({
    name: "연습실",
    address: " 한양대학로 1 ",
    indoorShoes: "yes",
    password: " 현관 1234\nE2 5678 ",
    adminMemo: "",
  });
  assert.equal(value.address, "한양대학로 1");
  assert.equal(value.indoorShoes, "yes");
  assert.equal(value.password, "현관 1234\nE2 5678");
  assert.equal(value.adminMemo, "");
  assert.equal(readStudioInput({ name: "연습실", indoorShoes: "?" }).value.indoorShoes, null);
});

test("사진 경로에서 버전만 뽑는다", () => {
  const version = "11111111-2222-3333-4444-555555555555";
  assert.equal(photoVersionOf(`studios/abc/photo/${version}.webp`), version);
  assert.equal(photoVersionOf(`users/abc/avatar/${version}.webp`), null);
  assert.equal(photoVersionOf(null), null);
});

test("방에서 보내지 않은 칸은 빼고, 보낸 칸은 정리한다", () => {
  const { value } = readStudioInput({ name: "지점", rooms: [{ key: "a", name: " E7 ", enabled: false }] });
  assert.deepEqual(value.rooms, [{ key: "a", name: "E7", enabled: false }]);
  assert.deepEqual(readRoomInput({ capacity: "12", indoorShoes: "몰라요", password: " 12* ", photoKey: "남의 사진", key: "b" }), {
    capacity: 12,
    indoorShoes: null,
    password: "12*",
  });
});

test("인원별 요금은 빈 칸을 버리고 인원 순으로 저장한다", () => {
  const tiers = [{ people: "10", hourlyRate: "20000" }, { people: 4, hourlyRate: 14000 }, { people: "", hourlyRate: 1 }, { people: 7 }, null];
  assert.deepEqual(readRoomInput({ tiers }), { tiers: [{ people: 4, hourlyRate: 14000 }, { people: 10, hourlyRate: 20000 }] });
  assert.deepEqual(readRoomInput({ tiers: [] }), { tiers: [] });
});

test("시간대별 요금: 시간대만 적으면 모든 인원, 시간이 덜 적히면 모든 시간", () => {
  const { tiers } = readRoomInput({
    tiers: [
      { startHour: "22", endHour: 6, people: null, hourlyRate: 15000 },
      { startHour: 0, endHour: 9, people: 3, hourlyRate: 6000 },
      { startHour: 18, endHour: null, people: 2, hourlyRate: 9000 },
      { startHour: 5, endHour: 5, people: null, hourlyRate: 1000 },
    ],
  });
  assert.deepEqual(tiers, [
    { people: 2, hourlyRate: 9000 },
    { people: 3, startHour: 0, endHour: 9, hourlyRate: 6000 },
    { people: 1, startHour: 22, endHour: 6, hourlyRate: 15000 },
  ]);
});

test("요일별 요금: 요일만 적으면 모든 인원, 모르는 요일은 매일", () => {
  const { tiers } = readRoomInput({
    tiers: [
      { days: "weekend", people: null, hourlyRate: 9000 },
      { days: "weekday", people: null, hourlyRate: 8500 },
      { days: "holiday", people: 2, hourlyRate: 7000 },
      { days: "weekend", people: 1, startHour: 22, endHour: 24, hourlyRate: 12000 },
    ],
  });
  assert.deepEqual(tiers, [
    { people: 2, hourlyRate: 7000 },
    { people: 1, days: "weekday", hourlyRate: 8500 },
    { people: 1, days: "weekend", hourlyRate: 9000 },
    { people: 1, days: "weekend", startHour: 22, endHour: 24, hourlyRate: 12000 },
  ]);
});

test("추천 인원: 숫자로 바꾸고, 거꾸로 적으면 바로잡고, 보내지 않으면 건드리지 않는다", () => {
  const read = (body) => {
    const { recommendFrom, recommendTo } = readRoomInput(body);
    return [recommendFrom, recommendTo];
  };
  assert.deepEqual(read({ recommendFrom: "5", recommendTo: 8 }), [5, 8]);
  assert.deepEqual(read({ recommendFrom: 8, recommendTo: 5 }), [5, 8]);
  assert.deepEqual(read({ recommendFrom: null, recommendTo: 4 }), [null, 4]);
  assert.deepEqual(read({ recommendFrom: null, recommendTo: null }), [null, null]);
  assert.equal("recommendFrom" in readRoomInput({ note: "x" }), false);
});

test("제휴 가격: 숫자로 바꾸고 빈칸은 없는 것으로", () => {
  assert.equal(readRoomInput({ partnerRate: "8000" }).partnerRate, 8000);
  assert.equal(readRoomInput({ partnerRate: null }).partnerRate, 0);
});

test("추가 인원 요금: 숫자로 바꾸고 빈칸은 없는 것으로", () => {
  const room = readRoomInput({ basePeople: "4", extraRate: "1000" });
  assert.deepEqual([room.basePeople, room.extraRate], [4, 1000]);
  const empty = readRoomInput({ basePeople: null, extraRate: "" });
  assert.deepEqual([empty.basePeople, empty.extraRate], [null, 0]);
  assert.equal("basePeople" in readRoomInput({ name: "E2" }), false);
});
