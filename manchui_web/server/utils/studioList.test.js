const { test } = require("node:test");
const assert = require("node:assert/strict");
const { listStudios } = require("./studioList");

const PHOTO = "11111111-2222-3333-4444-555555555555";
/** 모든 칸을 채운 지점 */
const full = {
  _id: "64b000000000000000000001",
  name: "지점",
  shortName: "짧은이름",
  businessId: "777",
  businessTypeId: 10,
  bookingText: "문자양식",
  syncedAt: new Date(0),
  photoKey: `studios/1/photo/${PHOTO}.webp`,
  address: "어느 길 1",
  indoorShoes: "yes",
  password: "지점비번",
  adminMemo: "지점메모",
  rooms: [
    {
      key: "a",
      name: "E2",
      bizItemId: "888",
      capacity: 15,
      hourlyRate: 10000,
      tiers: [{ people: 2, hourlyRate: 12000 }],
      partnerRate: 8000,
      recommendFrom: 8,
      note: "대형룸",
      enabled: true,
      photoKey: `studios/1/photo/${PHOTO}.webp`,
      indoorShoes: "no",
      password: "방비번",
      adminMemo: "방메모",
    },
    { key: "b", name: "꺼둔방", enabled: false },
  ],
};

test("비밀번호 · 메모 · 예약 문자와 꺼 둔 방은 내보내지 않는다", () => {
  const sent = JSON.stringify(listStudios([full]));
  for (const secret of ["지점비번", "지점메모", "방비번", "방메모", "문자양식", "꺼둔방"]) {
    assert.ok(!sent.includes(secret), secret);
  }
});

test("이용 정보는 그대로 보낸다", () => {
  const [studio] = listStudios([full]);
  assert.deepEqual([studio.name, studio.address, studio.indoorShoes, studio.photoVersion], ["지점", "어느 길 1", "yes", PHOTO]);
  assert.deepEqual(studio.rooms, [
    {
      key: "a",
      name: "E2",
      capacity: 15,
      hourlyRate: 10000,
      tiers: [{ people: 2, hourlyRate: 12000 }],
      basePeople: null,
      extraRate: 0,
      partnerRate: 8000,
      recommendFrom: 8,
      recommendTo: null,
      note: "대형룸",
      photoVersion: PHOTO,
      indoorShoes: "no",
    },
  ]);
});

test("예약하는 곳을 알려 준다: 카카오톡 채널 → 네이버 예약 → 문자", () => {
  const of = (patch) => {
    const [{ source, bookingUrl }] = listStudios([{ ...full, ...patch }]);
    return [source, bookingUrl];
  };
  assert.deepEqual(of({ kakaoChannelId: "_abc" }), ["kakao", "https://pf.kakao.com/_abc/posts"]);
  assert.deepEqual(of({}), ["naver", "https://m.booking.naver.com/booking/10/bizes/777"]);
  assert.deepEqual(of({ businessId: null }), ["text", ""]);
  assert.deepEqual(of({ businessId: null, bookingText: "" }), [null, ""]);
});

test("켜 둔 방이 없는 지점은 빠진다", () => {
  assert.deepEqual(listStudios([{ ...full, rooms: [full.rooms[1]] }, { ...full, rooms: [] }]), []);
});
