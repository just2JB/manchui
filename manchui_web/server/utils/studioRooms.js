const crypto = require("crypto");

/** 임원진에게만 보내는 칸까지 읽을 때 select 에 넣는다 */
const STUDIO_ADMIN_FIELDS = "+password +adminMemo +rooms.password +rooms.adminMemo";

/**
 * key 가 없던 예전 방에 key 를 붙인다. 저장하기 전까지는 읽을 때마다 새로 붙이므로
 * 언제 읽어도 같은 값이 나오게 지점과 이름으로 만든다.
 */
function withRoomKeys(studioId, rooms) {
  const seen = new Map();
  return rooms.map((room) => {
    const nth = (seen.get(room.name) ?? 0) + 1;
    seen.set(room.name, nth);
    if (room.key) return room;
    const key = crypto.createHash("sha1").update(`${studioId}|${room.name}|${nth}`).digest("hex").slice(0, 24);
    return { ...room, key };
  });
}

/** 저장된 지점의 방 목록 (평범한 객체, key 포함) */
const roomsOf = (studio) =>
  withRoomKeys(
    studio._id,
    studio.rooms.map((room) => (typeof room.toObject === "function" ? room.toObject() : room)),
  );

/** 새로 생긴 방에 key 를 붙인다 */
const withNewKeys = (rooms) => rooms.map((room) => (room.key ? room : { ...room, key: crypto.randomUUID() }));

/**
 * 화면에서 온 방 목록을 저장된 방에 맞춘다. 보내지 않은 칸(사진 · 비밀번호 …)은 저장된 값을 지킨다.
 * key 를 모르는 예전 화면이 보낸 방은 네이버 번호나 이름으로 찾는다.
 * → { rooms, removedKeys }
 */
function attachRooms(saved, incoming) {
  const left = new Map(saved.map((room) => [room.key, room]));
  // key 가 맞는 방부터 잡아 두어, 이름으로 찾는 방이 가로채지 않게 한다
  const matched = incoming.map(({ key }) => {
    const room = key ? left.get(key) : null;
    if (room) left.delete(key);
    return room ?? null;
  });
  const rooms = incoming.map(({ key, ...patch }, index) => {
    let room = matched[index];
    if (!room && !key) {
      const rest = [...left.values()];
      room =
        rest.find((item) => patch.bizItemId && item.bizItemId === patch.bizItemId) ??
        rest.find((item) => item.name === patch.name);
      if (room) left.delete(room.key);
    }
    return { ...room, ...patch, key: room?.key };
  });
  return { rooms: withNewKeys(rooms), removedKeys: [...left.keys()] };
}

/** 배정할 때 적는 이름. "댄스스튜디오803" 의 803 처럼 지점 이름에 방 이름이 있으면 겹쳐 적지 않는다 */
const placeName = ({ shortName }, { name }) =>
  (shortName.endsWith(name) ? shortName : `${shortName} ${name}`).slice(0, 40);

module.exports = { STUDIO_ADMIN_FIELDS, placeName, withRoomKeys, roomsOf, withNewKeys, attachRooms };
