import { apiClient } from "./apiClient";

const commentUrl = (id, commentId) => `/api/choreography/${id}/comments/${commentId}`;
const BLOCKS = "/api/formation-moderation/blocks";

/** 신고한 댓글은 나에게 바로 안 보이고, 운영자가 확인한다 */
export async function reportFormationComment(id, commentId) {
  await apiClient.post(`${commentUrl(id, commentId)}/report`);
}

/** 이 댓글을 쓴 사람 차단: 그 사람의 댓글이 어느 대형에서도 보이지 않는다 */
export async function blockCommentAuthor(id, commentId) {
  await apiClient.post(`${commentUrl(id, commentId)}/block`);
}

export async function fetchBlocks() {
  const { data } = await apiClient.get(BLOCKS);
  return data.blocks; // [{ _id, name }]
}

export async function unblock(blockId) {
  await apiClient.delete(`${BLOCKS}/${blockId}`);
}
