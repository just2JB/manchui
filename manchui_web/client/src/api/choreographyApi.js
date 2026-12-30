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

/** 통째로 복사 (음원까지). teamId 없으면 내 대형으로 */
export async function copyChoreography(id, { teamId = null, title } = {}) {
  const { data } = await apiClient.post(`/api/choreography/${id}/copy`, { ...(teamId ? { teamId } : {}), title });
  return data.choreography;
}

export async function deleteChoreography(id) {
  await apiClient.delete(`/api/choreography/${id}`);
}

/* ───────── 휴지통 ───────── */

/** policy: "leaders" | "members" */
export async function updateFormationEditPolicy(teamId, policy) {
  const { data } = await apiClient.put(`/api/choreography/team/${teamId}/policy`, { policy });
  return data.editPolicy;
}

/* ───────── 백업 ───────── */

