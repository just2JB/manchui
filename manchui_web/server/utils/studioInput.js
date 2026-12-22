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

const MAX_TIERS = 24;
const DAYS = ["weekday", "weekend"];

/** 0~24 의 정수만. 아니면 null */
const hour = (value) => (value !== null && value !== "" && Number.isInteger(Number(value)) && value >= 0 && value <= 24 ? Number(value) : null);

/** 시간대. 시작과 끝이 다 있어야 하고, 아니면 모든 시간 */
function readTierTime({ startHour, endHour }) {
  const start = hour(startHour);
  const end = hour(endHour);
  if (start === null || end === null || start === 24 || end === 0 || start === end) return {};
  return { startHour: start, endHour: end };
}

/** 요금표: 요금이 없는 줄은 버리고 요일 · 시간대 · 인원 순으로. 셋이 다 같은 줄이 두 번이면 뒤의 것 */
function readTiers(list) {
  const rows = new Map();
  for (const item of Array.isArray(list) ? list.slice(0, MAX_TIERS) : []) {
    const time = readTierTime(item ?? {});
    const days = DAYS.includes(item?.days) ? { days: item.days } : {};
    // 요일이나 시간대만 적은 줄은 모든 인원에 쓴다
    const people = whole(item?.people, 500) || (days.days || "startHour" in time ? 1 : 0);
    const hourlyRate = whole(item?.hourlyRate, 1_000_000);
    if (people && hourlyRate) rows.set(`${days.days}-${time.startHour}-${time.endHour}-${people}`, { people, ...days, ...time, hourlyRate });
  }
  const day = (row) => DAYS.indexOf(row.days);
  const start = (row) => row.startHour ?? -1;
  return [...rows.values()].sort((a, b) => day(a) - day(b) || start(a) - start(b) || (a.endHour ?? 0) - (b.endHour ?? 0) || a.people - b.people);
}

/** 방 하나. 보내지 않은 칸은 저장된 값을 지우지 않게 뺀다 */
function readRoomInput(body) {
  const room = {};
  if (body?.name !== undefined) room.name = text(body.name, 40);
  if (body?.capacity !== undefined) room.capacity = whole(body.capacity, 500) || null;
  if (body?.hourlyRate !== undefined) room.hourlyRate = whole(body.hourlyRate, 1_000_000);
  if (body?.tiers !== undefined) room.tiers = readTiers(body.tiers);
  if (body?.basePeople !== undefined) room.basePeople = whole(body.basePeople, 500) || null;
  if (body?.extraRate !== undefined) room.extraRate = whole(body.extraRate, 1_000_000);
  if (body?.partnerRate !== undefined) room.partnerRate = whole(body.partnerRate, 1_000_000);
  if (body?.recommendFrom !== undefined || body?.recommendTo !== undefined) {
    const from = whole(body.recommendFrom, 500) || null;
    const to = whole(body.recommendTo, 500) || null;
    // 거꾸로 적었으면 바로잡는다
    [room.recommendFrom, room.recommendTo] = from && to && from > to ? [to, from] : [from, to];
  }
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
