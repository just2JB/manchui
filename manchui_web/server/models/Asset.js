const mongoose = require("mongoose");

/**
 * 저장소(R2)에 올린 파일의 정보. 파일 자체는 R2 에, 여기엔 메타데이터만 둔다.
 * 서명 URL 은 만료되므로 저장하지 않는다.
 *
 * status: pending(주소 발급, 업로드 전) → ready(검증 완료) / failed / deleted
 */
const assetSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["audio"], required: true },
    scope: { type: String, enum: ["team"], required: true },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
      index: true,
    },
    objectKey: { type: String, required: true, unique: true },
    originalName: { type: String, required: true, maxlength: 200 },
    title: { type: String, default: "", maxlength: 100 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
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
