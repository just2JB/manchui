import { deleteChoreography } from "../api/choreographyApi";
import { findItem, withItem, withoutItem } from "../pages/ClubRoom/Team/Formation/model/choreoList";
import { summarize } from "../pages/ClubRoom/Team/Formation/model/choreoSummary";
import { clubKeys } from "./clubQueryKeys";

/**
 * 팀 화면에 있는 대형 목록의 캐시.
 * 바뀐 것은 목록을 다시 받기 전에 바로 반영하고, 맞는지는 뒤에서 서버에 확인한다.
 */
const lists = { predicate: ({ queryKey: [area, kind, , part] }) => area === "club" && kind === "team" && part === "choreographies" };

/** 어느 목록에든 있는 요약 */
export function peekSummary(client, id) {
  for (const [, list] of client.getQueriesData(lists)) {
    const item = findItem(list, id);
    if (item) return item;
  }
  return null;
}

/** 새로 만든 대형을 팀의 목록에 넣는다 */
export function putCreated(client, choreography) {
  const { _id, teamId, shareKey, updatedAt } = choreography;
  if (!teamId) return;
  const item = { _id, teamId, shareKey, updatedAt, ...summarize(choreography) };
  client.setQueryData(clubKeys.teamChoreographies(teamId), (list) => list && withItem(list, item));
  void client.invalidateQueries(lists);
}

/** 휴지통으로 보낸다. 목록에서 먼저 빼고, 실패하면 되돌려 놓은 뒤 오류를 던진다 */
export async function dropChoreo(client, id) {
  await client.cancelQueries(lists);
  const before = client.getQueriesData(lists);
  client.setQueriesData(lists, (list) => (findItem(list, id) ? withoutItem(list, id) : undefined));
  try {
    await deleteChoreography(id);
  } catch (error) {
    for (const [queryKey, list] of before) {
      const item = findItem(list, id);
      if (item) client.setQueryData(queryKey, (now) => now && withItem(now, item));
    }
    throw error;
  } finally {
    void client.invalidateQueries(lists);
  }
}
