/**
 * 네이버 예약 조회가 실제로 되는지 확인한다. DB 는 쓰지 않고 예약도 하지 않는다.
 *   node scripts/checkNaverBooking.js "<네이버 예약 페이지 주소>" [YYYY-MM-DD]
 */
const { naverBooking } = require("../services/naverBookingClient");
const { parseBookingUrl } = require("../utils/naverBooking");

const hh = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

async function main() {
  const [url, date = new Date(Date.now() + 33 * 60 * 60 * 1000).toISOString().slice(0, 10)] = process.argv.slice(2);
  const studio = parseBookingUrl(url);
  if (!studio) {
    console.error('사용법: node scripts/checkNaverBooking.js "https://m.booking.naver.com/booking/…/bizes/…" [날짜]');
    process.exitCode = 1;
    return;
  }
  const rooms = await naverBooking.fetchRooms(studio);
  console.log(`✓ 방 ${rooms.length}개`);
  for (const room of rooms) console.log(`  ${room.bizItemId}  ${room.name}${room.closed ? " (예약 닫힘)" : ""}`);

  const first = rooms.find((room) => !room.closed);
  if (!first) return;
  const slots = await naverBooking.fetchSchedule(studio, first.bizItemId, date);
  console.log(`✓ ${first.name} ${date} 시간표 ${slots.length}칸`);
  console.log(`  빈 시간: ${slots.filter((slot) => slot.free).map((slot) => hh(slot.start)).join(" ") || "없음"}`);
}

main().catch((error) => {
  console.error(`✗ ${error.message}${error.kind ? ` [${error.kind}]` : ""}`);
  process.exitCode = 1;
});
