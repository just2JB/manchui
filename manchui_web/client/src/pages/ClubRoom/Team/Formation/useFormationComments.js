import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchFormationComments } from "../../../../api/choreographyApi";

export const commentsKey = (choreoId) => ["formationComments", choreoId];

/** 안무의 대형 댓글 전체. byFormation: 대형 id → 댓글 목록 */
export function useFormationComments(choreoId) {
  const query = useQuery({
    queryKey: commentsKey(choreoId),
    queryFn: () => fetchFormationComments(choreoId),
    enabled: Boolean(choreoId),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });
  const byFormation = useMemo(() => {
    const map = new Map();
    for (const c of query.data ?? []) {
      if (!map.has(c.formationId)) map.set(c.formationId, []);
      map.get(c.formationId).push(c);
    }
    return map;
  }, [query.data]);
  return { ...query, byFormation };
}

