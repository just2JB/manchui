const mongoose = require("mongoose");

/** 연습실 지점과 방, 이용 정보. 빈 방 찾기에 쓴다 */
const studioSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    /** 배정할 때 장소로 적는 짧은 이름: "이젠 한대앞" → "이젠 한대앞 E2" */
    shortName: { type: String, required: true },
    /** 네이버 예약 번호 (예약 페이지 주소에서 뽑는다). 비어 있으면 빈 시간을 확인할 수 없다 */
    businessId: { type: String, default: null },
    businessTypeId: { type: Number, default: null },
    /** 네이버 예약 대신 카카오톡 채널 소식에 스케줄을 적는 곳의 채널 id ("_YivuK") */
    kakaoChannelId: { type: String, default: null },
    /** 문자로 예약하는 곳의 문자 양식 (utils/bookingMessage.js). 비어 있으면 예약 페이지로 예약한다 */
    bookingText: { type: String, default: "" },
    syncedAt: { type: Date, default: null },
    /** 사진 파일 경로 (R2). utils/studioPhoto.js */
    photoKey: { type: String, default: null },
    address: { type: String, default: "" },
    /** 실내화가 있는지. null 은 모름 */
    indoorShoes: { type: String, enum: ["yes", "no", null], default: null },
    /** 임원진만 보는 정보. 실수로 나가지 않게 STUDIO_ADMIN_FIELDS(utils/studioRooms.js) 로 고를 때만 읽힌다 */
    password: { type: String, default: "", select: false },
    adminMemo: { type: String, default: "", select: false },
    rooms: {
      type: [
        {
          _id: false,
          /** 방을 가리키는 값. 이름은 바뀔 수 있어서 따로 둔다. 예전 방은 비어 있다 (utils/studioRooms.js) */
          key: { type: String },
          name: { type: String, required: true },
          bizItemId: { type: String, default: null },
          capacity: { type: Number, default: null },
          /** 시간당 요금. 0 은 모름 */
          hourlyRate: { type: Number, default: 0 },
          /** 요일 · 시간대 · 인원마다 요금이 다를 때 (utils/roomRate.js). days 가 없으면 매일, startHour 가 없으면 모든 시간 */
          tiers: { type: [{ _id: false, people: Number, days: String, startHour: Number, endHour: Number, hourlyRate: Number }], default: [] },
          /** 기준 인원을 넘으면 1명마다 시간당 더 내는 요금 */
          basePeople: { type: Number, default: null },
          extraRate: { type: Number, default: 0 },
          /** 제휴로 정해진 시간당 가격. 있으면 위의 요금 대신 쓴다 */
          partnerRate: { type: Number, default: 0 },
          /** 추천 인원 (몇 명부터 · 몇 명까지). 한쪽만 있으면 그 위 · 아래 전부, 둘 다 없으면 추천 안 함 */
          recommendFrom: { type: Number, default: null },
          recommendTo: { type: Number, default: null },
          note: { type: String, default: "" },
          /** 쓰는 방. 꺼 두면 관리 화면과 빈 방 찾기에 나오지 않는다 */
          enabled: { type: Boolean, default: true },
          /** 비어 있으면 지점 사진 · 지점 실내화를 쓴다 */
          photoKey: { type: String, default: null },
          indoorShoes: { type: String, enum: ["yes", "no", null], default: null },
          /** 임원진만 보는 정보 (지점의 password 와 같은 규칙) */
          password: { type: String, default: "", select: false },
          adminMemo: { type: String, default: "", select: false },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Studio", studioSchema);
