const mongoose = require("mongoose");

/**
 * 저장소(R2)에 올린 파일의 정보. 파일 자체는 R2 에, 여기엔 메타데이터만 둔다.
 * 서명 URL 은 만료되므로 저장하지 않는다.
 *
 * status: pending(주소 발급, 업로드 전) → ready(검증 완료) / failed / deleted
 */
const assetSchema = new mongoose.Schema(
  {
    /** audio: 음원, image: 프로필 · 연습실 사진 */
    kind: { type: String, enum: ["audio", "image"], required: true },
    /**
     * team: 팀 파일(teamId 필수, 예전 팀 음원), user: 본인 파일(uploadedBy 가 주인),
     * choreography: 대형 하나에 붙은 음원(choreographyId 필수) — 그 대형을 볼 수 있으면 듣고, 고칠 수 있으면 바꾼다,
     * studio: 연습실 사진(studioId 필수) — 임원진이 올린다
     */
    scope: { type: String, enum: ["team", "user", "choreography", "studio"], required: true },
    choreographyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Choreography",
      default: null,
      index: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: function requireTeamId() {
        return this.scope === "team";
      },
      index: true,
    },
    studioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Studio",
      required: function requireStudioId() {
        return this.scope === "studio";
      },
    },
    /** 연습실 방 하나의 사진이면 그 방의 key. 지점 사진이면 null */
    roomKey: { type: String, default: null },
    objectKey: { type: String, required: true, unique: true },
    originalName: { type: String, required: true, maxlength: 200 },
    title: { type: String, default: "", maxlength: 100 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    /** 만취 계정, 또는 연동하지 않은 대형 앱 계정 */
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "ready", "failed", "deleted"],
      default: "pending",
      index: true,
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Asset", assetSchema);
