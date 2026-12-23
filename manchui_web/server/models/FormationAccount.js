const mongoose = require("mongoose");

/**
 * 대형 앱 계정. 만취 계정(User)과 따로이고, 구글 · 카카오 · Apple 로만 로그인한다.
 * 앱에서 올린 개인 대형은 Choreography.ownerId 가 이 계정의 _id 다.
 *
 * 만취 계정과는 1:1 로 연동한다(manchuiUserId). 연동하면 두 계정을 한 사람으로 보고
 * (utils/formationActor.js) 서로의 개인 대형과 만취 팀 대형을 함께 쓴다. 대형의 주인은 바꾸지 않아서,
 * 연동을 풀면 각자 만든 것이 각자에게 남는다.
 */
const formationAccountSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    /** 로그인 회사가 확인했다고 알려 준 이메일 (소문자). 안 주면 null */
    email: { type: String, default: null, index: true },
    /** 그 회사 안의 회원번호. 쓰지 않는 쪽은 비워 둔다 (null 도 넣지 않는다: unique 에 걸린다) */
    googleId: { type: String, unique: true, sparse: true },
    kakaoId: { type: String, unique: true, sparse: true },
    appleId: { type: String, unique: true, sparse: true },
    /** 계정을 지울 때 Apple 쪽 연결을 끊는 데만 쓴다 */
    appleRefreshToken: { type: String, select: false },
    /** 연동한 만취 계정. 없으면 비워 둔다. unique 라 한 만취 계정에 하나만 붙는다 */
    manchuiUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
    /** 내 대형 휴지통 보관 기간 (일) */
    formationTrashDays: { type: Number, enum: [7, 14, 30], default: 30 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("FormationAccount", formationAccountSchema);
