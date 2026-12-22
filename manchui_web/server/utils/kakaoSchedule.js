/**
 * 카카오톡 채널 소식에 글로 적은 주간 예약표 해석 (순수 계산).
 *
 *   제목: "👟 803 👟 12/21 - 12/27 스케줄"
 *   본문: "[ 21일 월요일 ]\n13-15시 김** 님\n15-16시 이** 님\n\n[ 22일 화요일 ]\n…"
 *
 * 적힌 시간은 예약이 있는 시간이다. 사람이 손으로 쓰는 글이라, 읽지 못한 줄이 있거나
 * 날짜 · 요일이 맞지 않으면 빈 시간으로 짐작하지 않고 오류로 끝낸다.
 * 예약자 이름은 결과나 오류에 담지 않는다.
 */
const { RoomSourceError } = require("./roomSourceError");

const WEEK = "일월화수목금토";
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_MIN = 24 * 60;
const SLOT = 30;
/** 전날 글이 없으면 이 시각 전은 자정을 넘긴 예약이 있는지 알 수 없다 */
const NIGHT_END = 6 * 60;
const TITLE_RANGE = /(\d{1,2})\s*\/\s*(\d{1,2})\s*[-~–]\s*(\d{1,2})\s*\/\s*(\d{1,2})/;
const DAY_HEAD = /^\[\s*(\d{1,2})\s*일\s*([일월화수목금토])(?:요일)?\s*\]$/;
const BOOKING = /^(\d{1,2})(?::(\d{2}))?\s*시?\s*[-~–]\s*(\d{1,2})(?::(\d{2}))?\s*시(?!\s*(?:\d|반))/;
/** 첫 시간 뒤에 또 적힌 시간: "13-15시, 17-19시" */
const MORE_TIME = /\d\s*(?:시\s*)?[-~–]\s*\d|\d\s*시|\d:\d{2}/;
const UNREADABLE = "소식에 읽지 못한 예약이 있어요. 채널에서 직접 확인해 주세요.";

/** 채널 주소 → 채널 id (아니면 null). id 만 쓰고 받은 주소로 접속하지 않는다 */
function parseChannelUrl(raw) {
  let url;
  try {
    url = new URL(String(raw ?? "").trim());
  } catch {
    return null;
  }
  if (url.hostname !== "pf.kakao.com") return null;
  return url.pathname.match(/^\/(_[A-Za-z0-9]{1,20})(?:\/|$)/)?.[1] ?? null;
}

const buildChannelUrl = (channelId) => (channelId ? `https://pf.kakao.com/${channelId}/posts` : "");

/** 소식 목록 응답 → [{ title, body, updatedAt }] */
function parsePosts(payload) {
  if (!Array.isArray(payload?.items)) {
    throw new RoomSourceError("format", "카카오톡 채널 소식 형식이 바뀌었습니다.");
  }
  return payload.items.map((item) => ({
    title: String(item?.title ?? ""),
    body: (Array.isArray(item?.contents) ? item.contents : [])
      .filter((part) => part?.t === "text")
      .map((part) => String(part.v ?? ""))
      .join(""),
    updatedAt: Number(item?.updated_at ?? item?.published_at) || null,
  }));
}

const toTime = (dateKey) => Date.parse(`${dateKey}T00:00:00Z`);

/** 제목의 "12/28 - 1/3" 이 그 날짜를 담는지. 연도가 없어서 앞뒤 해로 맞춰 본다 */
function titleCovers(title, dateKey) {
  const match = title.match(TITLE_RANGE);
  if (!match) return false;
  const [startMonth, startDay, endMonth, endDay] = match.slice(1).map(Number);
  const time = toTime(dateKey);
  const year = Number(dateKey.slice(0, 4));
  return [year - 1, year].some((startYear) => {
    const endYear = endMonth < startMonth ? startYear + 1 : startYear;
    return time >= Date.UTC(startYear, startMonth - 1, startDay) && time <= Date.UTC(endYear, endMonth - 1, endDay);
  });
}

/** 그 날짜 칸의 예약 [{ start, end }] (분, 자정을 넘으면 end > 1440). 칸이 없거나 요일이 다르면 null */
function readDay(body, dateKey) {
  const time = toTime(dateKey);
  const day = new Date(time).getUTCDate();
  const weekday = WEEK[new Date(time).getUTCDay()];
  let inside = false;
  let found = false;
  /** 그 날짜 칸이 구분선으로 끝난 뒤. 보통 안내 글이지만 예약이 또 적혀 있으면 놓치지 않는다 */
  let closed = false;
  const bookings = [];
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const head = line.match(DAY_HEAD);
    if (head) {
      inside = Number(head[1]) === day && head[2] === weekday;
      found ||= inside;
      closed = false;
      continue;
    }
    if (inside && /^[-─━=_]{3,}$/.test(line)) {
      inside = false;
      closed = true;
      continue;
    }
    if (closed && BOOKING.test(line)) throw new RoomSourceError("format", UNREADABLE);
    if (!inside || !line) continue;
    const match = line.match(BOOKING);
    const start = match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : NaN;
    let end = match ? Number(match[3]) * 60 + Number(match[4] ?? 0) : NaN;
    if (!(start < DAY_MIN && end <= DAY_MIN) || MORE_TIME.test(line.slice(match[0].length))) {
      throw new RoomSourceError("format", UNREADABLE);
    }
    if (end <= start) end += DAY_MIN;
    bookings.push({ start, end });
  }
  return found ? bookings : null;
}

/** 이름이 다른 글자 · 숫자에 붙지 않고 적혀 있는지 ("A" 가 "AB" 에, "803" 이 "1803" 에 맞지 않게) */
function namesRoom(text, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu").test(text);
}

/**
 * 방 이름이 제목에 있고 그 날짜를 담은 글에서 하루 예약을 읽는다.
 * 같은 연습실의 다른 방(otherRooms) 이름도 제목에 있으면 어느 방 글인지 알 수 없어 쓰지 않는다
 */
function findDay(posts, roomName, dateKey, otherRooms) {
  const others = otherRooms.filter((name) => name !== roomName && !namesRoom(roomName, name));
  for (const post of posts) {
    if (!titleCovers(post.title, dateKey)) continue;
    // 날짜 부분의 숫자를 방 이름으로 잘못 보지 않게 뺀다
    const title = post.title.replace(TITLE_RANGE, " ");
    if (!namesRoom(title, roomName) || others.some((name) => namesRoom(title, name))) continue;
    const bookings = readDay(post.body, dateKey);
    if (bookings) return { bookings, updatedAt: post.updatedAt };
  }
  return null;
}

/**
 * 하루 시간표 → { slots: [{ start, free }], updatedAt(글을 고친 때), unsureUntil }
 * unsureUntil: 전날 글이 없어서 예약이 있는지 알 수 없는 새벽의 끝 (분). 그 전은 비어 있다고 하지 않는다
 */
function readRoomDay(posts, roomName, dateKey, otherRooms = []) {
  const today = findDay(posts, roomName, dateKey, otherRooms);
  if (!today) throw new RoomSourceError("empty", "소식에 이 날짜의 스케줄이 없는 방이 있어요.");
  // 전날 밤에 시작해 자정을 넘긴 예약
  const before = findDay(posts, roomName, new Date(toTime(dateKey) - DAY_MS).toISOString().slice(0, 10), otherRooms);
  const unsureUntil = before ? 0 : NIGHT_END;
  const bookings = [
    ...today.bookings,
    ...(before?.bookings ?? []).map(({ start, end }) => ({ start: start - DAY_MIN, end: end - DAY_MIN })),
  ];
  const slots = Array.from({ length: DAY_MIN / SLOT }, (_, i) => {
    const start = i * SLOT;
    return { start, free: start >= unsureUntil && !bookings.some((b) => b.start < start + SLOT && start < b.end) };
  });
  return { slots, updatedAt: today.updatedAt, unsureUntil };
}

module.exports = { parseChannelUrl, buildChannelUrl, parsePosts, readRoomDay };
