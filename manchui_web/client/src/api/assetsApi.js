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

/** 대형 하나에 붙은 음원 목록 */
export async function fetchChoreoAudios(choreoId) {
  const { data } = await apiClient.get(`/api/assets/choreography/${choreoId}`);
  return data; // { assets, canEdit, limits, storageReady }
}

/**
 * teamId 또는 choreographyId 중 하나
 * @param {{ teamId?: string, choreographyId?: string, file: File, title?: string, onProgress?: (ratio: number) => void, signal?: AbortSignal }} params
 */
export async function uploadTeamAudio({ teamId, choreographyId, file, title, onProgress, signal }) {
  const { data: intent } = await apiClient.post(
    "/api/assets/upload-intents",
    { ...(choreographyId ? { choreographyId } : { teamId }), fileName: file.name, size: file.size, title },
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

/** 음원 파일 내려받기: 저장용 주소를 받아 바로 연다 (첨부 파일로 와서 페이지는 그대로) */
export async function downloadAudio(assetId) {
  const { data } = await apiClient.get(`/api/assets/${assetId}/url`, { params: { download: 1 } });
  const link = document.createElement("a");
  link.href = data.url;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function renameTeamAudio(assetId, title) {
  const { data } = await apiClient.patch(`/api/assets/${assetId}`, { title });
  return data.asset;
}

export async function deleteTeamAudio(assetId) {
  await apiClient.delete(`/api/assets/${assetId}`);
}
