import axios from "axios";
import { apiClient } from "./apiClient";

/**
 * 팀 음원 API.
 * 파일은 서버를 거치지 않고 저장소(R2)에 바로 올린다:
 *   주소 발급 → R2 에 PUT → 서버에 완료 확인
 */

export async function fetchTeamAudios(teamId) {
  const { data } = await apiClient.get(`/api/assets/team/${teamId}`);
  return data; // { assets, limits, storageReady }
}

/**
 * @param {{ teamId: string, file: File, title?: string, onProgress?: (ratio: number) => void, signal?: AbortSignal }} params
 */
export async function uploadTeamAudio({ teamId, file, title, onProgress, signal }) {
  const { data: intent } = await apiClient.post(
    "/api/assets/upload-intents",
    { teamId, fileName: file.name, size: file.size, title },
    { signal },
  );

  // 저장소로 가는 요청: 로그인 토큰·쿠키를 붙이지 않도록 apiClient 대신 axios 기본 인스턴스
  await axios.put(intent.uploadUrl, file, {
    headers: intent.headers,
    signal,
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(e.loaded / e.total);
    },
  });

  const { data } = await apiClient.post(`/api/assets/${intent.assetId}/complete`, {}, { signal });
  return data.asset;
}

/** <audio src> 에 넣을 주소 (1시간 유효) */
export async function fetchAudioUrl(assetId) {
  const { data } = await apiClient.get(`/api/assets/${assetId}/url`);
  return data.url;
}

export async function renameTeamAudio(assetId, title) {
  const { data } = await apiClient.patch(`/api/assets/${assetId}`, { title });
  return data.asset;
}

export async function deleteTeamAudio(assetId) {
  await apiClient.delete(`/api/assets/${assetId}`);
}
