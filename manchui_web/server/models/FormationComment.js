const mongoose = require("mongoose");

/**
 * 대형 댓글. 안무 문서와 따로 두어 저장 충돌(version)과 상관없이 팀원 누구나 남긴다.
 * formationId: 안무 안 대형 id (대형을 지우면 화면에서만 안 보인다)
 */
const formationCommentSchema = new mongoose.Schema(
  {
    choreographyId: { type: mongoose.Schema.Types.ObjectId, ref: "Choreography", required: true },
    /** 팀 대형이면 팀, 개인 대형이면 null */
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    formationId: { type: String, required: true },
    text: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

formationCommentSchema.index({ choreographyId: 1, createdAt: 1 });

module.exports = mongoose.model("FormationComment", formationCommentSchema);
