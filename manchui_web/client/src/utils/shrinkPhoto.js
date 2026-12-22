import { loadAvatarSource } from "./avatarImage";

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/** 사진 파일을 긴 쪽 maxSide 이하로 줄여 WebP(안 되면 JPEG)로. 촬영 위치 같은 정보도 함께 빠진다 */
export async function shrinkPhoto(file, maxSide = 1280) {
  const { image, url } = await loadAvatarSource(file);
  try {
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const webp = await toBlob(canvas, "image/webp", 0.82);
    if (webp?.type === "image/webp") return webp;
    const jpeg = await toBlob(canvas, "image/jpeg", 0.82);
    if (!jpeg) throw new Error("사진을 만들지 못했어요.");
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}
