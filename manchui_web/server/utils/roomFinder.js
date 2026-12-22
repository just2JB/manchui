/** 연습 시간 · 인원에 맞는 방 고르기 (순수 계산) */
const HOUR = 60;

/**
 * 시간표 한 칸의 길이(분). 응답에 따로 없어서 칸 사이 간격 중 가장 짧은 것으로 본다.
 * 중간 칸이 빠져 간격이 벌어져도 빠진 시간을 빈 시간으로 보지 않게 한 시간을 넘기지 않는다.
 */
function slotLength(slots) {
  // 칸이 하나뿐이면 길이를 알 수 없다: 가장 짧은 30분으로 봐서 안 보이는 시간을 빈 시간으로 보지 않는다
  if (slots.length < 2) return HOUR / 2;
  let gap = HOUR;
  for (let i = 1; i < slots.length; i += 1) {
    const diff = slots[i].start - slots[i - 1].start;
    if (diff > 0) gap = Math.min(gap, diff);
  }
  return gap;
}

/** 시작~끝(분)을 빈틈없이 예약할 수 있는지 */
function isRangeFree(slots, start, end, length = slotLength(slots)) {
  let at = start;
  while (at < end) {
    const now = at;
    const slot = slots.find((s) => s.start <= now && now < s.start + length);
    if (!slot?.free) return false;
    at = slot.start + length;
  }
  return true;
}

/** 같은 길이로 비어 있는 다른 시간. 원래 시간에서 가까운 순으로 */
function findOtherTimes(slots, { startHour, endHour, earliestHour = 0, limit = 3 }) {
  const length = slotLength(slots);
  const hours = endHour - startHour;
  const found = [];
  for (let hour = earliestHour; hour + hours <= 24; hour += 1) {
    if (hour === startHour) continue;
    if (isRangeFree(slots, hour * HOUR, (hour + hours) * HOUR, length)) {
      found.push({ startHour: hour, endHour: hour + hours });
    }
  }
  return found
    .sort((a, b) => Math.abs(a.startHour - startHour) - Math.abs(b.startHour - startHour) || a.startHour - b.startHour)
    .slice(0, limit);
}

/** 동아리방 예약(정시 칸의 시작 시각 목록) → 하루 시간표 */
function slotsFromReservations(reservations) {
  const busy = new Set(reservations.flatMap(({ time }) => time.map(Number)));
  return Array.from({ length: 24 }, (_, hour) => ({ start: hour * HOUR, free: !busy.has(hour) }));
}

/** 관리자가 이 인원에 추천한 방인가 */
function isRecommended({ recommendFrom, recommendTo }, people) {
  if (!recommendFrom && !recommendTo) return false;
  return people >= (recommendFrom || 1) && people <= (recommendTo || Infinity);
}

/** 켜 둔 방을 인원으로 나눈다. 정원을 모르는 방은 버리지 않고 뒤에 보여 준다. 추천한 인원이면 정원보다 많아도 남긴다 */
function splitByCapacity(studios, people) {
  const fit = [];
  let tooSmall = 0;
  for (const studio of studios) {
    for (const room of studio.rooms) {
      if (!room.enabled) continue;
      if (room.capacity && room.capacity < people && !isRecommended(room, people)) tooSmall += 1;
      else fit.push({ studio, room });
    }
  }
  return { fit, tooSmall };
}

const STATUS_ORDER = { free: 0, busy: 1, unknown: 2, unlinked: 3 };

/** 비어 있는 방 먼저, 그 안에서는 추천한 방 → 동아리방(무료) → 인원에 꼭 맞는(작은) 방 → 싼 방 순 */
function compareRooms(a, b) {
  const rank = (room) => STATUS_ORDER[room.status] + (room.status === "busy" && room.otherTimes.length === 0 ? 3 : 0);
  return (
    rank(a) - rank(b) ||
    Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)) ||
    Number(b.source === "club") - Number(a.source === "club") ||
    (a.capacity || Infinity) - (b.capacity || Infinity) ||
    (a.hourlyRate || Infinity) - (b.hourlyRate || Infinity) ||
    a.place.localeCompare(b.place, "ko")
  );
}

/** 이름에서 방 번호: "E2 댄스연습실(대형룸)" → "E2" */
function roomCode(name) {
  return String(name ?? "").match(/(?:^|[^A-Za-z0-9])([A-Za-z]{1,2}-?\d{1,3})(?![A-Za-z0-9])/)?.[1].replace("-", "").toUpperCase() ?? null;
}

/** 이름에 적힌 정원: "15인실", "최대 20명". 없으면 null */
function capacityFromName(name) {
  const counts = [...String(name ?? "").matchAll(/(\d{1,3})\s*(?:인|명)/g)].map((m) => Number(m[1]));
  return counts.length ? Math.max(...counts) : null;
}

/**
 * 네이버 방 목록을 저장된 방에 잇는다. 이미 이어진 방 → 방 번호가 같은 방 → 새 방 순.
 * 관리자가 고친 정원 · 요금 · 사용 여부는 그대로 둔다.
 */
function mergeRooms(rooms, items) {
  const next = rooms.map((room) => ({ ...room }));
  const listed = new Set(items.map((item) => item.bizItemId));
  // 네이버에서 없어진 방은 연결만 끊는다
  for (const room of next) if (room.bizItemId && !listed.has(room.bizItemId)) room.bizItemId = null;

  for (const item of items) {
    if (next.some((room) => room.bizItemId === item.bizItemId)) continue;
    const code = roomCode(item.name);
    const match = code && next.find((room) => !room.bizItemId && roomCode(room.name) === code);
    if (match) {
      match.bizItemId = item.bizItemId;
      continue;
    }
    const taken = next.some((room) => code && roomCode(room.name) === code);
    next.push({
      name: item.name.slice(0, 40),
      bizItemId: item.bizItemId,
      capacity: capacityFromName(item.name),
      hourlyRate: 0,
      note: "",
      enabled: !taken && !item.closed && /댄스|무용|안무|dance/i.test(item.name),
    });
  }
  return next;
}

module.exports = {
  slotsFromReservations,
  isRangeFree,
  findOtherTimes,
  isRecommended,
  splitByCapacity,
  compareRooms,
  roomCode,
  capacityFromName,
  mergeRooms,
};
