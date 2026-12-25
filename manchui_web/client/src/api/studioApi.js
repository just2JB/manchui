import axios from "axios";
import { apiClient, serverUrl } from "./apiClient";

/** 연습실(지점 · 방)과 빈 방 찾기. fetchNearbyStudios · findRooms 말고는 임원진 전용 */

/** 부원이 보는 연습실 목록: 켜 둔 방의 이용 정보만 */
export const fetchNearbyStudios = () => apiClient.get("/api/studio/rooms").then((res) => res.data.studios);

/** → { studios, presets(한 번에 넣을 수 있는 예시 이름) } */
export const fetchStudios = () => apiClient.get("/api/studio").then((res) => res.data);

export const addPresetStudios = () => apiClient.post("/api/studio/presets").then((res) => res.data.studios);

/** _id 가 있으면 고치고, 없으면 새로 만든다 */
export const saveStudio = (studio) =>
  (studio._id ? apiClient.put(`/api/studio/${studio._id}`, studio) : apiClient.post("/api/studio", studio)).then(
    (res) => res.data.studio,
  );

/** 방 하나만 고친다. patch 에 넣은 칸만 바뀐다 → 지점 전체 */
export const saveStudioRoom = (id, roomKey, patch) =>
  apiClient.patch(`/api/studio/${id}/rooms/${roomKey}`, patch).then((res) => res.data.studio);

export const deleteStudio = (id) => apiClient.delete(`/api/studio/${id}`);

/** <img src> 주소. 사진이 없으면 null */
export const studioPhotoSrc = ({ _id, photoVersion }) =>
  photoVersion ? `${serverUrl}/api/studio/photo/${_id}/${photoVersion}` : null;

/** 사진 주소 앞부분. roomKey 가 있으면 방 사진, 없으면 지점 사진 */
const photoPath = (id, roomKey) => `/api/studio/${id}${roomKey ? `/rooms/${roomKey}` : ""}/photo`;

/** 줄여 둔 사진(shrinkPhoto 결과)을 올린다 → 새 photoVersion */
export async function uploadStudioPhoto(id, blob, roomKey) {
  const { data: intent } = await apiClient.post(`${photoPath(id, roomKey)}/upload-intent`, {
    mimeType: blob.type,
    size: blob.size,
  });
  // 저장소로 가는 요청: 로그인 토큰을 붙이지 않도록 axios 기본 인스턴스
  await axios.put(intent.uploadUrl, blob, { headers: intent.headers });
  const { data } = await apiClient.post(`${photoPath(id, roomKey)}/${intent.assetId}/complete`);
  return data.photoVersion;
}

export const deleteStudioPhoto = (id, roomKey) => apiClient.delete(photoPath(id, roomKey));

/** 네이버 예약에서 방 목록 받아 오기 → { studio, found } */
export const syncStudio = (id) => apiClient.post(`/api/studio/${id}/sync`).then((res) => res.data);

/** { date, startHour, endHour(끝나는 시각), people } → { rooms, tooSmall, studioCount } */
export const findRooms = (query, signal) =>
  apiClient.post("/api/studio/find", query, { signal }).then((res) => res.data);
