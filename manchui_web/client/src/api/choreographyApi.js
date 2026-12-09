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
