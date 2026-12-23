const mongoose = require("mongoose");

/**
 * 예전에 팀원들이 대형에 남긴 글. 이제 새로 남기거나 보여 주지 않고, 남은 것을 안무와 함께 지우려고 둔다 (utils/teamAssets.js).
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
