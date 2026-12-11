const mongoose = require("mongoose");

/**
 * 안무(대형) 백업. 안무 문서와 따로 두어 평소 불러오기에 영향이 없게 한다.
 *
 * kind:
 *   auto   — 저장할 때 10분에 한 번, 바뀌기 전 모습을 남긴다. 최근 10개만 보관
 *   manual — 사용자가 "지금 버전 저장"으로 이름 붙여 남긴 것. 지울 때까지 보관 (안무당 최대 50개)
 *
 * snapshot: { title, stage, dancers, formations, audioAssetId, bpm, beatOffsetMs, tempoChanges }
 */
const choreographyBackupSchema = new mongoose.Schema(
  {
    choreographyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Choreography",
      required: true,
    },
    /** 팀 대형이면 팀, 개인 대형이면 null */
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    kind: { type: String, enum: ["auto", "manual"], required: true },
    label: { type: String, default: "" },
    version: { type: Number, default: 0 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false },
);

choreographyBackupSchema.index({ choreographyId: 1, kind: 1, createdAt: -1 });

module.exports = mongoose.model("ChoreographyBackup", choreographyBackupSchema);
