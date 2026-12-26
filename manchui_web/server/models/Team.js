const mongoose = require("mongoose");

const teamSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  leaderId: {
    type: String,
  },
  coLeaderIds: {
    type: [String],
    default: [],
  },
  members: {
    type: Array,
  },
  comment: {
    type: String,
    default: "작성해 주세요.",
  },
  /** 예전 일정 요청 날짜. 새로 쌓이지 않고 관리자 화면(활동 여부)에서만 읽는다 */
  requestSchedules: {
    type: Array,
    default: [],
  },
  teamColor: {
    type: String,
    default: "#ffffff",
  },
  /** 대형 편집 권한: leaders(곡장·부곡장만) / members(팀원 모두) */
  formationEditPolicy: {
    type: String,
    enum: ["leaders", "members"],
    default: "leaders",
  },
  /** 대형 휴지통 보관 기간 (일). 지나면 완전 삭제. 곡장·부곡장이 정함 */
  formationTrashDays: {
    type: Number,
    enum: [7, 14, 30],
    default: 30,
  },
  /**
   * 초대 링크에 들어가는 값 (utils/teamInvite.js). 이 값을 아는 사람은 팀에 들어올 수 있으므로
   * 따로 고르지 않으면 조회에 나오지 않는다. 팀을 돌려주는 응답에 섞이지 않게 새 팀에도 미리 만들지 않는다
   */
  inviteCode: {
    type: String,
    select: false,
  },
});

teamSchema.index({ members: 1 });

const Team = mongoose.model("Team", teamSchema);
module.exports = Team;
