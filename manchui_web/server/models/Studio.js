const mongoose = require("mongoose");

/** 연습실 지점과 방. 빈 방 찾기에 쓴다 */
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
    syncedAt: { type: Date, default: null },
    rooms: {
      type: [
        {
          _id: false,
          name: { type: String, required: true },
          bizItemId: { type: String, default: null },
          capacity: { type: Number, default: null },
          hourlyRate: { type: Number, default: 0 },
          note: { type: String, default: "" },
          enabled: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Studio", studioSchema);
