import { deleteChoreography, fetchChoreography } from "../api/choreographyApi";
import { findItem, withItem, withoutItem } from "../pages/ClubRoom/Team/Formation/model/choreoList";
import { summarize } from "../pages/ClubRoom/Team/Formation/model/choreoSummary";
import { clubKeys } from "./clubQueryKeys";

/**
 * 대형 문서와 목록의 캐시.
 * 대형은 내 대형 · 대형 홈의 팀 대형 · 팀 화면의 대형 탭, 세 목록에 보인다.
 * 바뀐 것은 목록을 다시 받기 전에 세 목록에 바로 반영하고, 맞는지는 뒤에서 서버에 확인한다.
 */
export const personalListKey = ["choreography", "personal"];
export const myTeamsKey = ["formation", "my-teams"];

const isList = ([area, kind, , part]) =>
  (area === "choreography" && kind === "personal") ||
  (area === "formation" && kind === "my-teams") ||
  (area === "club" && kind === "team" && part === "choreographies");
const lists = { predicate: ({ queryKey }) => isList(queryKey) };
const docKey = (id) => ["choreography", "doc", String(id)];

/**
 * 대형 하나 { choreography, canEdit }. 한 번 받은 것은 갖고 있다가 다시 열 때 바로 보여 주고 뒤에서 확인한다.
 * 편집하는 동안에는 다시 받지 않는다 (다른 사람이 먼저 저장했는지는 저장할 때 안다)
 */
export const choreoQuery = (id, shareKey = null) => ({
  queryKey: [...docKey(id), shareKey],
  queryFn: () => fetchChoreography(id),
  staleTime: 10_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  // 연결이 끊겼으면 기다리지 않고 바로 알린다
  networkMode: "always",
  retry: (count, error) => count < 1 && !error.response,
});

/** 어느 목록에든 있는 요약 */
export function peekSummary(client, id) {
  for (const [, list] of client.getQueriesData(lists)) {
    const item = findItem(list, id);
    if (item) return item;
  }
  return null;
}

/** 목록을 서버에 다시 확인한다 (안 보이는 목록은 다음에 볼 때) */
export const refreshLists = (client) => client.invalidateQueries(lists);

/** 새로 만든 대형: 바로 열 수 있게 담아 두고 목록에도 넣는다 */
export function putCreated(client, choreography) {
  client.setQueryData(choreoQuery(choreography._id).queryKey, { choreography, canEdit: true });
  const { _id, teamId, shareKey, updatedAt } = choreography;
  const item = { _id, teamId, shareKey, updatedAt, ...summarize(choreography) };
  const keys = teamId ? [myTeamsKey, clubKeys.teamChoreographies(teamId)] : [personalListKey];
  for (const queryKey of keys) client.setQueryData(queryKey, (list) => list && withItem(list, item));
  void refreshLists(client);
}

/** 저장한 대형. saved: { version, updatedAt } */
export function putSaved(client, id, doc, saved) {
  // 받는 중이던 것은 저장하기 전 모습이라 버린다
  void client.cancelQueries({ queryKey: docKey(id) });
  client.setQueriesData(
    { queryKey: docKey(id) },
    (kept) => kept && { ...kept, choreography: { ...kept.choreography, ...doc, ...saved } },
  );
  patchSummary(client, id, { ...summarize(doc), updatedAt: saved.updatedAt });
}

/** 목록에 있는 요약을 고친다 */
export function patchSummary(client, id, part) {
  void client.cancelQueries(lists);
  client.setQueriesData(lists, (list) => {
    const item = findItem(list, id);
    return item ? withItem(list, { ...item, ...part }) : undefined;
  });
  void refreshLists(client);
}

/** 휴지통으로 보낸다. 목록에서 먼저 빼고, 실패하면 되돌려 놓은 뒤 오류를 던진다 */
export async function dropChoreo(client, id) {
  await client.cancelQueries(lists);
  const before = client.getQueriesData(lists);
  client.setQueriesData(lists, (list) => (findItem(list, id) ? withoutItem(list, id) : undefined));
  try {
    await deleteChoreography(id);
    client.removeQueries({ queryKey: docKey(id), type: "inactive" });
  } catch (error) {
    for (const [queryKey, list] of before) {
      const item = findItem(list, id);
      if (item) client.setQueryData(queryKey, (now) => now && withItem(now, item));
    }
    throw error;
  } finally {
    void refreshLists(client);
  }
}
