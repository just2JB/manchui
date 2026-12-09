import axios from "axios";
import { apiClient, serverUrl } from "./apiClient";

/** <img src> 주소. 사진이 없으면 null */
export function avatarSrc(user) {
  const id = user?._id;
  const version = user?.avatarVersion;
  if (!id || !version) return null;
  return `${serverUrl}/api/avatar/${id}/${version}`;
}

/**
 * 잘라 둔 사진(renderAvatar 결과)을 올리고 프로필 사진으로 지정한다.
 * @param {Blob} blob image/webp 또는 image/jpeg
 * @returns {Promise<string>} 새 avatarVersion
 */
export async function uploadAvatar(blob) {
  const { data: intent } = await apiClient.post("/api/avatar/upload-intent", {
    mimeType: blob.type,
    size: blob.size,
  });
  // 저장소로 가는 요청: 로그인 토큰을 붙이지 않도록 axios 기본 인스턴스
  await axios.put(intent.uploadUrl, blob, { headers: intent.headers });
  const { data } = await apiClient.post(`/api/avatar/${intent.assetId}/complete`);
  return data.avatarVersion;
}

export async function deleteAvatar() {
  await apiClient.delete("/api/avatar");
}
