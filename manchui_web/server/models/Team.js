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
  requestSchedules: {
    type: Array,
    default: [],
  },
  teamColor: {
    type: String,
    default: "#ffffff",
  },
  numberofPractice: {
    type: Number,
    default: 0,
  },
  goals: {
    type: Array,
    default: [],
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
});

const Team = mongoose.model("Team", teamSchema);
module.exports = Team;
