import { apiClient } from "./apiClient";

/** 연습실(지점 · 방)과 빈 방 찾기. findRooms 말고는 임원진 전용 */
/** → { studios, presets(한 번에 넣을 수 있는 예시 이름) } */
export const fetchStudios = () => apiClient.get("/api/studio").then((res) => res.data);

export const addPresetStudios = () => apiClient.post("/api/studio/presets").then((res) => res.data.studios);

/** _id 가 있으면 고치고, 없으면 새로 만든다 */
export const saveStudio = (studio) =>
  (studio._id ? apiClient.put(`/api/studio/${studio._id}`, studio) : apiClient.post("/api/studio", studio)).then(
    (res) => res.data.studio,
  );

export const deleteStudio = (id) => apiClient.delete(`/api/studio/${id}`);

/** 네이버 예약에서 방 목록 받아 오기 → { studio, found } */
export const syncStudio = (id) => apiClient.post(`/api/studio/${id}/sync`).then((res) => res.data);

/** { date, startHour, endHour(끝나는 시각), people } → { rooms, tooSmall, studioCount } */
export const findRooms = (query, signal) =>
  apiClient.post("/api/studio/find", query, { signal }).then((res) => res.data);
