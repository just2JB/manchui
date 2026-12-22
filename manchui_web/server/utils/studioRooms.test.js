const { test } = require("node:test");
const assert = require("node:assert/strict");
const Studio = require("../models/Studio");
const { withRoomKeys, roomsOf, attachRooms } = require("./studioRooms");

test("방 비밀번호와 메모는 따로 고르지 않으면 DB 에서 읽히지 않는다", () => {
  const rooms = Studio.schema.path("rooms").schema;
  for (const field of ["password", "adminMemo"]) assert.equal(rooms.path(field).options.select, false);
});

test("key 가 없던 방은 언제 읽어도 같은 key 를 받는다", () => {
  const rooms = [{ name: "E7" }, { name: "E8", key: "있던-key" }, { name: "E7" }];
  const first = withRoomKeys("s1", rooms);
  assert.deepEqual(withRoomKeys("s1", rooms), first);
  assert.equal(first[1].key, "있던-key");
  assert.equal(new Set(first.map((room) => room.key)).size, 3);
  assert.notEqual(withRoomKeys("s2", rooms)[0].key, first[0].key);
  // 저장된 문서에서 읽어도 같다
  const doc = new Studio({ name: "지점", shortName: "지점", rooms: [{ name: "E7" }] });
  assert.equal(roomsOf(doc)[0].key, withRoomKeys(doc._id, [{ name: "E7" }])[0].key);
});

const saved = [
  { key: "a", name: "E7", bizItemId: "11", password: "1234", photoKey: "p/a" },
  { key: "b", name: "E8", bizItemId: null, password: "5678", photoKey: "p/b" },
];

test("보내지 않은 칸은 지키고, 이름을 바꿔도 같은 방으로 본다", () => {
  const { rooms, removedKeys } = attachRooms(saved, [
    { key: "b", name: "E9", enabled: false },
    { key: "a", name: "E7", password: "" },
  ]);
  assert.deepEqual(rooms[0], { ...saved[1], name: "E9", enabled: false });
  assert.equal(rooms[1].password, "");
  assert.equal(rooms[1].photoKey, "p/a");
  assert.deepEqual(removedKeys, []);
});

test("key 를 모르는 예전 화면은 네이버 번호나 이름으로 찾는다", () => {
  const { rooms } = attachRooms(saved, [{ name: "이름 바꿈", bizItemId: "11" }, { name: "E8" }]);
  assert.deepEqual(rooms.map((room) => [room.key, room.password]), [["a", "1234"], ["b", "5678"]]);
  // 다른 방이 쓰던 이름으로 바꿔도 번호가 먼저다
  assert.equal(attachRooms([saved[1], saved[0]], [{ name: "E8", bizItemId: "11" }]).rooms[0].key, "a");
});

test("빠진 방은 알려 주고, 새 방은 남의 정보를 이어받지 않는다", () => {
  const { rooms, removedKeys } = attachRooms(saved, [{ key: "a", name: "E8" }, { name: "새 방" }]);
  assert.equal(rooms[0].key, "a");
  assert.ok(rooms[1].key && !["a", "b"].includes(rooms[1].key));
  assert.equal(rooms[1].password, undefined);
  assert.deepEqual(removedKeys, ["b"]);
  // 없어진 key 로 온 방은 새 방이 된다
  assert.notEqual(attachRooms(saved, [{ key: "없음", name: "E8" }]).rooms[0].key, "b");
});
