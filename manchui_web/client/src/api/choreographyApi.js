import { apiClient } from "./apiClient";

/** 팀 안무(대형) API */

export async function fetchTeamChoreographies(teamId) {
  const { data } = await apiClient.get(`/api/choreography/team/${teamId}`);
  return data; // { choreographies, canEdit, editPolicy }
}

export async function createChoreography(teamId, payload) {
  const { data } = await apiClient.post(`/api/choreography/team/${teamId}`, payload);
  return data.choreography;
}

/** 대형 서비스가 쓰는 팀 정보 { _id, name, teamColor, members: [{ _id, username }] } */
export async function fetchFormationTeam(teamId) {
  const { data } = await apiClient.get(`/api/choreography/team/${teamId}/info`);
  return data.team;
}

export async function fetchChoreography(id) {
  const { data } = await apiClient.get(`/api/choreography/${id}`);
  return data; // { choreography, canEdit }
}

/** version 이 서버와 다르면 409 (다른 사람이 먼저 저장) */
export async function saveChoreography(id, payload) {
  const { data } = await apiClient.put(`/api/choreography/${id}`, payload);
  return data; // { version, updatedAt }
}

/** 내 대형 (개인) */
export async function fetchPersonalChoreographies() {
  const { data } = await apiClient.get("/api/choreography/personal");
  return data; // { choreographies }
}

export async function createPersonalChoreography(payload) {
  const { data } = await apiClient.post("/api/choreography/personal", payload);
  return data.choreography;
}

/** 링크 공유 켜기 · 끄기 (개인 대형 주인만) */
export async function setChoreographyShare(id, enabled) {
  const { data } = await apiClient.put(`/api/choreography/${id}/share`, { enabled });
  return data; // { shareKey }
}

/** 통째로 복사 (음원까지). teamId 없으면 내 대형으로 */
export async function copyChoreography(id, { teamId = null, title } = {}) {
  const { data } = await apiClient.post(`/api/choreography/${id}/copy`, { ...(teamId ? { teamId } : {}), title });
  return data.choreography;
}

export async function deleteChoreography(id) {
  await apiClient.delete(`/api/choreography/${id}`);
}

/* ───────── 휴지통 ───────── */

/** { personal: { days, items }, teams: [{ _id, name, teamColor, days, canSetDays, items }], dayOptions } */
export async function fetchTrash() {
  const { data } = await apiClient.get("/api/choreography/trash");
  return data;
}

/** teamId 없으면 내 휴지통 보관 기간 */
export async function setTrashDays({ days, teamId = null }) {
  const { data } = await apiClient.put("/api/choreography/trash/days", { days, ...(teamId ? { teamId } : {}) });
  return data;
}

export async function restoreChoreography(id) {
  const { data } = await apiClient.post(`/api/choreography/${id}/restore`);
  return data;
}

export async function purgeChoreography(id) {
  await apiClient.delete(`/api/choreography/${id}/purge`);
}

/** policy: "leaders" | "members" */
export async function updateFormationEditPolicy(teamId, policy) {
  const { data } = await apiClient.put(`/api/choreography/team/${teamId}/policy`, { policy });
  return data.editPolicy;
}

/* ───────── 댓글 ───────── */

export async function fetchFormationComments(id) {
  const { data } = await apiClient.get(`/api/choreography/${id}/comments`);
  return data.comments; // [{ _id, formationId, text, createdAt, authorId, authorName, authorAvatarVersion, mine, canDelete }]
}

export async function addFormationComment(id, formationId, text) {
  const { data } = await apiClient.post(`/api/choreography/${id}/comments`, { formationId, text });
  return data.comment;
}

export async function deleteFormationComment(id, commentId) {
  await apiClient.delete(`/api/choreography/${id}/comments/${commentId}`);
}

/* ───────── 백업 ───────── */

export async function fetchChoreographyBackups(id) {
  const { data } = await apiClient.get(`/api/choreography/${id}/backups`);
  return data.backups; // [{ _id, kind, label, createdAt, createdByName, dancerCount, formationCount }]
}

/** 지금 서버에 저장된 모습을 이름 붙여 보관 */
export async function createChoreographyBackup(id, label) {
  const { data } = await apiClient.post(`/api/choreography/${id}/backups`, { label });
  return data.backup;
}

export async function deleteChoreographyBackup(id, backupId) {
  await apiClient.delete(`/api/choreography/${id}/backups/${backupId}`);
}

/** 이 백업 시점으로 되돌리기. version 이 다르면 409 */
export async function restoreChoreographyBackup(id, backupId, version) {
  const { data } = await apiClient.post(`/api/choreography/${id}/backups/${backupId}/restore`, { version });
  return data.choreography;
}

