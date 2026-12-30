const mongoose = require("mongoose");

const refreshTokenSchema = new mongoose.Schema(
  {
    /** 만취 계정(User) 또는 대형 앱 계정(FormationAccount)의 _id. 쿠키 이름이 서로 달라 섞이지 않는다 */
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    /** 같은 기기에서 이어진 토큰 묶음. 로그아웃은 이 묶음만 지운다 (예전 토큰에는 없음) */
    familyId: {
      type: String,
      default: null,
      index: true,
    },
    /**
     * 동아리방에서 대형 웹으로 넘어와 생긴 로그인이면, 그 동아리방 로그인의 familyId.
     * 동아리방에서 로그아웃하면 함께 끝나고, 만취 쪽 로그인으로는 쓸 수 없다 (utils/formation/session.js)
     */
    parentFamily: {
      type: String,
      default: null,
      index: true,
    },
    /** 로그인 유지를 골랐는지. 아니면 브라우저를 닫을 때 끝난다 */
    remember: {
      type: Boolean,
      default: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    /** 새 토큰으로 바꾼 시각. 응답을 못 받은 기기를 위해 바로 지우지 않고 남겨 둔다 */
    rotatedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true },
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshToken = mongoose.model("RefreshToken", refreshTokenSchema);
module.exports = RefreshToken;
