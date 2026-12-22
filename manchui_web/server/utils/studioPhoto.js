/**
 * 연습실 사진: 브라우저에서 줄여 올린 WebP(또는 JPEG) 한 장.
 * 파일은 R2 studios/{studioId}/photo/{버전}.{확장자}, Studio.photoKey 에 경로를 둔다.
 */
const { AVATAR_TYPES: PHOTO_TYPES, createAvatarUrl: createPhotoUrl } = require("./avatarFiles");

const MAX_PHOTO_BYTES = 1024 * 1024; // 긴 쪽 1280px WebP 는 보통 100~300KB

/** studios/{id}/photo/{버전}.webp → 버전 */
function photoVersionOf(photoKey) {
  return /\/photo\/([0-9a-f-]{36})\.[a-z]+$/i.exec(String(photoKey || ""))?.[1] ?? null;
}

module.exports = { MAX_PHOTO_BYTES, PHOTO_TYPES, createPhotoUrl, photoVersionOf };
