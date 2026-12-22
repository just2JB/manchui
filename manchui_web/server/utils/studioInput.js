const { parseBookingUrl } = require("./naverBooking");
const { parseChannelUrl } = require("./kakaoSchedule");

const MAX_ROOMS = 60;
const text = (value, max) => String(value ?? "").trim().slice(0, max);

function whole(value, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
}

const shoes = (value) => (["yes", "no"].includes(value) ? value : null);

/** 나중에 생긴 정보. 보내지 않은 칸(예전 화면)은 저장된 값을 지우지 않게 뺀다 */
function readStudioInfo(body) {
  const info = {};
  if (body?.bookingText !== undefined) info.bookingText = text(body.bookingText, 300);
  if (body?.address !== undefined) info.address = text(body.address, 100);
  if (body?.indoorShoes !== undefined) {
    info.indoorShoes = shoes(body.indoorShoes);
  }
  if (body?.password !== undefined) info.password = text(body.password, 200);
  if (body?.adminMemo !== undefined) info.adminMemo = text(body.adminMemo, 500);
  return info;
}

/** 인원별 요금: 빈 칸은 버리고 인원 순으로. 같은 인원이 두 번이면 뒤의 것 */
function readTiers(list) {
  const byPeople = new Map();
  for (const item of Array.isArray(list) ? list.slice(0, 20) : []) {
    const people = whole(item?.people, 500);
    const hourlyRate = whole(item?.hourlyRate, 1_000_000);
    if (people && hourlyRate) byPeople.set(people, { people, hourlyRate });
  }
  return [...byPeople.values()].sort((a, b) => a.people - b.people).slice(0, 8);
}

/** 방 하나. 보내지 않은 칸은 저장된 값을 지우지 않게 뺀다 */
function readRoomInput(body) {
  const room = {};
  if (body?.name !== undefined) room.name = text(body.name, 40);
  if (body?.capacity !== undefined) room.capacity = whole(body.capacity, 500) || null;
  if (body?.hourlyRate !== undefined) room.hourlyRate = whole(body.hourlyRate, 1_000_000);
  if (body?.tiers !== undefined) room.tiers = readTiers(body.tiers);
  if (body?.note !== undefined) room.note = text(body.note, 60);
  if (body?.enabled !== undefined) room.enabled = body.enabled !== false;
  if (body?.indoorShoes !== undefined) room.indoorShoes = shoes(body.indoorShoes);
  if (body?.password !== undefined) room.password = text(body.password, 200);
  if (body?.adminMemo !== undefined) room.adminMemo = text(body.adminMemo, 500);
  return room;
}

/** 화면에서 온 값 → 저장할 값. 문제가 있으면 { error } */
function readStudioInput(body) {
  const name = text(body?.name, 40);
  const shortName = text(body?.shortName, 20) || name.slice(0, 20);
  if (!name) return { error: "연습실 이름을 입력해 주세요." };

  const rawUrl = text(body?.bookingUrl, 500);
  const link = rawUrl ? parseBookingUrl(rawUrl) : null;
  const kakaoChannelId = rawUrl ? parseChannelUrl(rawUrl) : null;
  if (rawUrl && !link && !kakaoChannelId) {
    return {
      error:
        "네이버 예약이나 카카오톡 채널 주소가 아니에요. 페이지를 연 뒤 주소창의 booking.naver.com/booking/… 또는 pf.kakao.com/_… 주소를 넣어 주세요.",
    };
  }
  const rooms = (Array.isArray(body?.rooms) ? body.rooms : [])
    .slice(0, MAX_ROOMS)
    .map((room) => {
      const value = readRoomInput(room);
      if (room?.key) value.key = text(room.key, 40);
      if (room?.bizItemId !== undefined) {
        value.bizItemId = /^\d{1,12}$/.test(String(room.bizItemId ?? "")) ? String(room.bizItemId) : null;
      }
      return value;
    })
    .filter((room) => room.name);
  return {
    value: {
      name,
      shortName,
      businessId: link?.businessId ?? null,
      businessTypeId: link?.businessTypeId ?? null,
      kakaoChannelId,
      rooms,
      ...readStudioInfo(body),
    },
  };
}

module.exports = { MAX_ROOMS, whole, readRoomInput, readStudioInput };
