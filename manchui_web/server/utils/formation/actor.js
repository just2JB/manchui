/**
 * 대형 API 를 부른 사람. 만취 계정(동아리방에서 온 사람)이나 대형 앱 계정으로 로그인하고, 연동한 두 계정은 한 사람으로 본다.
 *
 *  kind      어느 계정으로 로그인했나: "user" | "account"
 *  id        로그인한 계정의 _id. 새로 만드는 개인 대형의 주인
 *  memberId  만취 계정 _id. 팀은 이것으로 본다 (연동하지 않은 앱 계정은 null 이라 어느 팀에도 없다)
 *  accountId 대형 앱 계정 _id (없으면 null)
 *  ids       이 사람의 계정 전부: 개인 대형의 주인이 이 안에 있으면 내 것
 *  authorId  만든 사람 · 고친 사람으로 적을 _id
 */
function buildActor({ kind, userId = null, accountId = null }) {
  const memberId = userId ? String(userId) : null;
  const account = accountId ? String(accountId) : null;
  return {
    kind,
    id: kind === "user" ? memberId : account,
    memberId,
    accountId: account,
    ids: [memberId, account].filter(Boolean),
    authorId: memberId ?? account,
  };
}

/** 이 _id 가 이 사람의 계정인지 */
const isSelf = (actor, id) => Boolean(id) && actor.ids.includes(String(id));

module.exports = { buildActor, isSelf };
