/**
 * 네이버 예약 응답 해석 (순수 계산).
 *
 * 공식 공개 API 가 아니라 예약 페이지가 쓰는 주소라서 형식이 바뀔 수 있다.
 * 형식이 다르면 "빈 방"이나 "마감"으로 짐작하지 않고 반드시 오류로 끝낸다.
 * 요청 · 응답 형식 참고: github.com/cronoth/naver-booking-slot-watch (MIT)
 */
class NaverBookingError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

const BOOKING_HOSTS = new Set(["booking.naver.com", "m.booking.naver.com"]);

/** 예약 페이지 주소 → { businessTypeId, businessId, bizItemId } (아니면 null). 번호만 쓰고 주소로 접속하지 않는다 */
function parseBookingUrl(raw) {
  let url;
  try {
    url = new URL(String(raw ?? "").trim());
  } catch {
    return null;
  }
  if (!BOOKING_HOSTS.has(url.hostname)) return null;
  const match = url.pathname.match(/^\/booking\/(\d{1,4})\/bizes\/(\d{1,12})(?:\/items\/(\d{1,12}))?/);
  if (!match) return null;
  return { businessTypeId: Number(match[1]), businessId: match[2], bizItemId: match[3] ?? null };
}

function buildBookingUrl({ businessTypeId, businessId }, bizItemId) {
  if (!businessId) return "";
  const base = `https://m.booking.naver.com/booking/${businessTypeId}/bizes/${businessId}`;
  return bizItemId ? `${base}/items/${bizItemId}` : base;
}

function readData(payload, path) {
  if (payload?.errors?.length) throw new NaverBookingError("rejected", "네이버가 요청을 거절했습니다.");
  let node = payload?.data;
  for (const key of path) node = node?.[key];
  if (!Array.isArray(node)) throw new NaverBookingError("format", "네이버 응답 형식이 바뀌었습니다.");
  return node;
}

/** 방(상품) 목록 */
function parseBizItems(payload) {
  return readData(payload, ["bizItems"]).map((item) => {
    const id = String(item?.bizItemId ?? "");
    if (!/^\d+$/.test(id) || typeof item?.name !== "string") {
      throw new NaverBookingError("format", "네이버 방 목록 형식이 바뀌었습니다.");
    }
    return { bizItemId: id, name: item.name.trim(), closed: item.isClosedBooking === true };
  });
}

/** 하루 시간표 → [{ start(자정부터 분), free }] 시작 시간 순 */
function parseSchedule(payload, date) {
  const hourly = readData(payload, ["schedule", "bizItemSchedule", "hourly"]);
  const slots = [];
  for (const raw of hourly) {
    const match = String(raw?.unitStartTime ?? "").match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/);
    if (
      !match ||
      !Number.isInteger(raw.unitStock) ||
      !Number.isInteger(raw.unitBookingCount) ||
      typeof raw.isUnitSaleDay !== "boolean" ||
      typeof raw.isUnitBusinessDay !== "boolean"
    ) {
      throw new NaverBookingError("format", "네이버 시간표 형식이 바뀌었습니다.");
    }
    if (match[1] !== date) continue;
    slots.push({
      start: Number(match[2]) * 60 + Number(match[3]),
      free:
        raw.isUnitSaleDay &&
        raw.isUnitBusinessDay &&
        raw.unitStock - raw.unitBookingCount > 0,
    });
  }
  // 예약이 안 열린 날이나 없어진 방: 다 찬 것과 다르므로 마감으로 보지 않는다
  if (slots.length === 0) throw new NaverBookingError("empty", "이 날짜의 시간표가 없는 방이 있어요.");
  return slots.sort((a, b) => a.start - b.start);
}

module.exports = { NaverBookingError, parseBookingUrl, buildBookingUrl, parseBizItems, parseSchedule };
