/**
 * 프로필 사진 만들기: 사진을 열고(loadAvatarSource), 고른 영역만 256px 로 그려 WebP(안 되면 JPEG)로.
 * 결과는 보통 10~30KB.
 */
export const AVATAR_SIZE = 256;
const WEBP_QUALITY = 0.82;
const JPEG_QUALITY = 0.85;

/**
 * 사진 파일을 <img> 로 연다. 요즘 브라우저는 <img> 와 canvas 모두 폰 사진의 회전 정보(EXIF)를
 * 반영하므로, 화면에 보이는 모양 그대로 잘라 낼 수 있다.
 * @returns {Promise<{ image: HTMLImageElement, url: string }>} 다 쓰면 URL.revokeObjectURL(url)
 */
export async function loadAvatarSource(file) {
  if (!file || !String(file.type).startsWith("image/")) {
    throw new Error("사진 파일을 골라 주세요.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty");
    return { image, url };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("이 사진은 열 수 없어요. 다른 사진(JPG·PNG)으로 시도해 주세요.");
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * 사진의 정사각형 영역(원본 픽셀 기준)을 256px 프로필 사진으로.
 * @param {HTMLImageElement} image
 * @param {{ sx: number, sy: number, size: number }} area
 * @returns {Promise<Blob>} image/webp 또는 image/jpeg
 */
export async function renderAvatar(image, { sx, sy, size }) {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  // 투명한 PNG 는 JPEG 로 바뀔 때 검게 되지 않게 바탕을 깐다
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

  const webp = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
  if (webp && webp.type === "image/webp") return webp;
  // WebP 로 못 만드는 브라우저는 PNG 를 돌려주므로 JPEG 로
  const jpeg = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
  if (!jpeg) throw new Error("사진을 만들지 못했어요.");
  return jpeg;
}
