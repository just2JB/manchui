/**
 * 부원에게 보여 주는 주변 연습실 목록: 켜 둔 방의 이용 정보만.
 * 비밀번호 · 메모 · 예약 문자 양식은 임원진만 보므로 여기에 넣지 않는다.
 */
const { buildChannelUrl } = require("./kakaoSchedule");
const { buildBookingUrl } = require("./naverBooking");
const { photoVersionOf } = require("./studioPhoto");
const { roomsOf } = require("./studioRooms");

/** 어디로 예약하는지. text 는 임원진이 문자로 예약하는 곳, null 은 모름 */
function bookingOf(studio) {
  if (studio.kakaoChannelId) return { source: "kakao", bookingUrl: buildChannelUrl(studio.kakaoChannelId) };
  if (studio.businessId) return { source: "naver", bookingUrl: buildBookingUrl(studio) };
  return { source: studio.bookingText ? "text" : null, bookingUrl: "" };
}

const toRoom = (room) => ({
  key: room.key,
  name: room.name,
  capacity: room.capacity ?? null,
  hourlyRate: room.hourlyRate ?? 0,
  tiers: room.tiers ?? [],
  basePeople: room.basePeople ?? null,
  extraRate: room.extraRate ?? 0,
  partnerRate: room.partnerRate ?? 0,
  recommendFrom: room.recommendFrom ?? null,
  recommendTo: room.recommendTo ?? null,
  note: room.note ?? "",
  photoVersion: photoVersionOf(room.photoKey),
  indoorShoes: room.indoorShoes ?? null,
});

/** 저장된 지점들 → 목록. 켜 둔 방이 없는 지점은 뺀다 */
function listStudios(studios) {
  return studios
    .map((studio) => ({
      _id: String(studio._id),
      name: studio.name,
      ...bookingOf(studio),
      address: studio.address ?? "",
      indoorShoes: studio.indoorShoes ?? null,
      photoVersion: photoVersionOf(studio.photoKey),
      rooms: roomsOf(studio)
        .filter((room) => room.enabled !== false)
        .map(toRoom),
    }))
    .filter(({ rooms }) => rooms.length > 0);
}

module.exports = { listStudios };
