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

export async function fetchChoreography(id) {
  const { data } = await apiClient.get(`/api/choreography/${id}`);
  return data; // { choreography, canEdit }
}

/** version 이 서버와 다르면 409 (다른 사람이 먼저 저장) */
export async function saveChoreography(id, payload) {
  const { data } = await apiClient.put(`/api/choreography/${id}`, payload);
  return data; // { version, updatedAt }
}

export async function deleteChoreography(id) {
  await apiClient.delete(`/api/choreography/${id}`);
}

/** policy: "leaders" | "members" */
export async function updateFormationEditPolicy(teamId, policy) {
  const { data } = await apiClient.put(`/api/choreography/team/${teamId}/policy`, { policy });
  return data.editPolicy;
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

/* ───────── 대형 댓글 ───────── */

export async function fetchFormationComments(id) {
  const { data } = await apiClient.get(`/api/choreography/${id}/comments`);
  return data.comments; // [{ _id, formationId, text, createdAt, authorName, mine, canDelete }]
}

export async function addFormationComment(id, formationId, text) {
  const { data } = await apiClient.post(`/api/choreography/${id}/comments`, { formationId, text });
  return data.comment;
}

export async function deleteFormationComment(id, commentId) {
  await apiClient.delete(`/api/choreography/${id}/comments/${commentId}`);
}
