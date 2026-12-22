/**
 * 예시로 넣어 둔 연습실. 방 이름 · 정원 · 요금은 스페이스클라우드 소개 글 기준 (2026-12-21 확인).
 * 댄스스튜디오803 은 카카오톡 채널 소식 기준 (2026-12-22 확인). 요금이 인원마다 다르다(tiers: 몇 명부터 얼마).
 * 이젠스튜디오는 제휴라 문자로 예약한다(bookingText: 예약 문자 양식).
 * 음악실 · 합주실은 춤 연습에 안 맞아 꺼 둔다. 바뀌면 관리자 화면에서 고친다.
 */
const dance = (name, capacity, hourlyRate, note = "") => ({ name, capacity, hourlyRate, note, enabled: true });
/** [[몇 명부터, 시간당 요금], …] */
const tiers = (list) => list.map(([people, hourlyRate]) => ({ people, hourlyRate }));
const other = (name, capacity, hourlyRate, note) => ({ name, capacity, hourlyRate, note, enabled: false });

const STUDIO_PRESETS = [
  {
    name: "이젠스튜디오 한대앞점",
    shortName: "이젠 한대앞",
    bookingText: "{날짜} {시간} 한대앞 {방} {인원}명",
    rooms: [
      dance("E2", 15, 10000, "대형룸, 춤은 8~10명 권장"),
      dance("E3", 3, 7000, "다목적실"),
      dance("E4", 3, 7000, "다목적실"),
      other("E5", 4, 7000, "음악연습실"),
      other("E6", 4, 7000, "음악연습실"),
    ],
  },
  {
    name: "이젠스튜디오 중앙점",
    shortName: "이젠 중앙",
    bookingText: "{날짜} {시간} 중앙 {방} {인원}명",
    rooms: [
      dance("E7", 5, 7000),
      dance("E8", 5, 7000),
      dance("E9", 8, 9000),
      dance("E10", 30, 18000, "영상 촬영은 추가 요금"),
      other("E11", 5, 7000, "미디실"),
      other("E12", 5, 7000, "음악실"),
      other("E13", 6, 7000, "음악실"),
      other("E15", 10, 19000, "합주실"),
      other("E16", 10, 19000, "합주실, 5명 넘으면 추가 요금"),
    ],
  },
  {
    name: "댄스스튜디오803",
    shortName: "댄스스튜디오803",
    kakaoChannelId: "_YivuK",
    // 방 이름은 소식 글 제목에 적힌 그대로여야 한다
    rooms: [
      { ...dance("803", null, 0, "기본 2시간"), tiers: tiers([[2, 12000], [4, 14000], [7, 17000], [10, 20000]]) },
      { ...dance("Blanc", null, 0, "기본 2시간"), tiers: tiers([[2, 13000], [4, 15000], [7, 18000], [10, 20000]]) },
    ],
  },
];

module.exports = { STUDIO_PRESETS };
