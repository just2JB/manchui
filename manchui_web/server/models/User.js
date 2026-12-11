const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
    select: false,
  },
  Identification: {
    type: String,
  },
  kakaoId: {
    type: String,
    sparse: true,
    unique: true,
  },
  authProvider: {
    type: String,
    enum: ["local", "kakao", "both"],
    default: "local",
  },
  emailVerified: {
    type: Boolean,
    default: true,
  },
  /** 내 대형 휴지통 보관 기간 (일). 지나면 완전 삭제 */
  formationTrashDays: {
    type: Number,
    enum: [7, 14, 30],
    default: 30,
  },
  position: {
    type: String,
    default: "댄서",
  },
  /** null이면 사이트 기본 예약 건수 제한 적용 */
  reservationLimit: {
    type: Number,
    default: null,
    min: 0,
    max: 99,
  },
  /** 프로필 사진의 R2 경로 (users/{id}/avatar/{버전}.webp). 없으면 null */
  avatarKey: {
    type: String,
    default: null,
  },
  recommendationLikes: [
    { type: mongoose.Schema.Types.ObjectId, ref: "SongRecommendation" },
  ],
  recommendationScraps: [
    { type: mongoose.Schema.Types.ObjectId, ref: "SongRecommendation" },
  ],
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
module.exports = User;
