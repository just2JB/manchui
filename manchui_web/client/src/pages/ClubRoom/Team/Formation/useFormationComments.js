import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addFormationComment, deleteFormationComment, fetchFormationComments } from "../../../../api/choreographyApi";
import { blockCommentAuthor, reportFormationComment } from "../../../../api/formationModerationApi";

const commentsKey = (choreoId) => ["formationComments", choreoId];

/**
 * 대형 댓글 (앱 useComments.ts 와 같은 것). 문서와 따로 저장돼서 보기만 하는 사람도 남길 수 있다.
 * flushSave: 서버는 저장된 대형에만 댓글을 받으므로, 방금 만든 대형에도 남길 수 있게 먼저 저장한다
 */
export function useFormationComments(choreoId, { enabled, flushSave }) {
  const queryClient = useQueryClient();
  const { data, isError, error, refetch } = useQuery({
    queryKey: commentsKey(choreoId),
    queryFn: () => fetchFormationComments(choreoId),
    enabled,
    staleTime: 15_000,
  });
  const byFormation = useMemo(() => {
    const map = new Map();
    for (const c of data ?? []) map.set(c.formationId, [...(map.get(c.formationId) ?? []), c]);
    return map;
  }, [data]);

  return useMemo(() => {
    const change = async (work, apply) => {
      const result = await work();
      // 받는 중이던 옛 답이 방금 바꾼 것을 덮지 않게
      await queryClient.cancelQueries({ queryKey: commentsKey(choreoId) });
      queryClient.setQueryData(commentsKey(choreoId), (now) => apply(now ?? [], result));
    };
    /** 지우거나 신고한 댓글을 목록에서 뺀다 */
    const drop = (id, work) =>
      change(
        () => work(choreoId, id),
        (now) => now.filter((c) => c._id !== id),
      );
    return {
      loaded: Boolean(data),
      problem: isError ? (error.response?.data?.message ?? "댓글을 불러오지 못했어요.") : null,
      byFormation,
      reload: refetch,
      add: (formationId, text) =>
        change(
          async () => {
            await flushSave();
            return addFormationComment(choreoId, formationId, text);
          },
          (now, comment) => [...now, comment],
        ),
      remove: (id) => drop(id, deleteFormationComment),
      report: (id) => drop(id, reportFormationComment),
      /** 그 사람의 다른 댓글도 서버가 빼고 준다 */
      block: async (id) => {
        await drop(id, blockCommentAuthor);
        await refetch();
      },
    };
  }, [data, isError, error, byFormation, refetch, queryClient, choreoId, flushSave]);
}
