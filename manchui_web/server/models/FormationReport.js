const mongoose = require("mongoose");

const KEEP_SECONDS = 180 * 24 * 60 * 60;

/** 댓글 신고. 그 사이 댓글이 지워져도 확인할 수 있게 내용을 함께 남기고, 6개월 뒤 지운다 */
const formationReportSchema = new mongoose.Schema(
  {
    commentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    choreographyId: { type: mongoose.Schema.Types.ObjectId, required: true },
    text: { type: String, required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reporterId: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

formationReportSchema.index({ reporterId: 1, commentId: 1 }, { unique: true });
formationReportSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_SECONDS });

module.exports = mongoose.model("FormationReport", formationReportSchema);
