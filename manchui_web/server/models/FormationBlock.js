const mongoose = require("mongoose");

/**
 * 댓글에서 사람 막기.
 *  by   막은 사람의 계정. 그 사람에게는 who 의 댓글이 보이지 않는다.
 *       null 이면 운영자가 신고를 보고 막은 것이라, who 는 어디에도 댓글을 남길 수 없다
 *  who  막힌 사람의 계정 (만취 계정이나 대형 앱 계정). 연동한 다른 계정은 볼 때마다 찾는다 (utils/formationModeration.js)
 */
const formationBlockSchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, default: null },
    who: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

formationBlockSchema.index({ by: 1, who: 1 }, { unique: true });
formationBlockSchema.index({ who: 1 });

module.exports = mongoose.model("FormationBlock", formationBlockSchema);
