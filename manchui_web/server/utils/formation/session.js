const jwt = require("jsonwebtoken");
const {
  getAccessSecret,
  cookieOptions,
  createRefreshToken,
  continueSession,
  findSession,
  isFamilyAlive,
  isSessionOf,
  revokeOtherSessions,
  revokeRefreshToken,
} = require("../tokens");

/**
 * 대형 서비스의 로그인. 세션을 잇는 규칙은 만취 계정과 같고(tokens.js), 토큰 종류와 쿠키는 따로다:
 * 액세스 토큰의 type 이 달라서 만취 전용 API(requireAuth)는 이 토큰을 받지 않는다.
 *
 * 로그인한 사람은 둘 중 하나다.
 *   대형 앱 계정  토큰에 accountId
 *   동아리 계정    토큰에 memberId. 동아리방에서 대형 웹으로 넘어온 사람이고(clubEntry.js), 동아리방에서 로그아웃하면 함께 끝난다
 */
const TYPE = "formation_access";
const COOKIE = "formationRefreshToken";
const COOKIE_PATH = "/api/formation-auth";

const sign = (owner) => jwt.sign({ ...owner, type: TYPE }, getAccessSecret(), { expiresIn: "15m" });
const signFormationToken = (accountId) => sign({ accountId: String(accountId) });
const signMemberToken = (memberId) => sign({ memberId: String(memberId) });

/** 대형 서비스의 토큰이 아니면 null → { accountId } 또는 { memberId } */
function readFormationToken(token) {
  try {
    const decoded = jwt.verify(token, getAccessSecret(), { algorithms: ["HS256"] });
    return decoded.type === TYPE && (decoded.accountId || decoded.memberId) ? decoded : null;
  } catch {
    return null;
  }
}

/** remember 가 아니면 브라우저를 닫을 때 지워진다 */
function setCookie(res, { refreshToken, remember, expiresAt }) {
  const maxAge = remember ? Math.max(0, expiresAt.getTime() - Date.now()) : undefined;
  res.cookie(COOKIE, refreshToken, cookieOptions(maxAge, COOKIE_PATH));
}
const clearFormationCookie = (res) => res.clearCookie(COOKIE, cookieOptions(undefined, COOKIE_PATH));

/** 새로 로그인: 쿠키를 두고 액세스 토큰을 돌려준다 */
async function startFormationSession(res, accountId) {
  setCookie(res, await createRefreshToken({ userId: accountId, remember: true }));
  return signFormationToken(accountId);
}

/**
 * 동아리방에서 넘어온 사람의 로그인. family · remember: 그 동아리방 로그인의 것
 * 그사이 동아리방에서 로그아웃했으면 null: 만든 뒤에 확인해야 로그아웃이 놓치는 것이 없다
 */
async function startMemberSession(res, { memberId, family, remember }) {
  const session = await createRefreshToken({ userId: memberId, remember, parentFamily: family });
  if (!(await isFamilyAlive(family))) {
    await revokeRefreshToken(session.refreshToken);
    return null;
  }
  setCookie(res, session);
  return signMemberToken(memberId);
}

/** 로그인의 주인: { accountId } 또는 { memberId } */
const ownerOf = ({ userId, parentFamily }) => (parentFamily ? { memberId: String(userId) } : { accountId: String(userId) });

/** 이 브라우저에 로그인해 있는 사람. 없으면 null. family: 동아리방에서 넘어온 로그인이면 그 동아리방 로그인 */
async function currentOwner(req) {
  const session = await findSession(req.cookies?.[COOKIE]);
  return session && { ...ownerOf(session), family: session.parentFamily ?? null };
}

/** 쿠키로 로그인을 잇는다 → { accountId 또는 memberId, commit } 또는 null. commit(res): 쿠키를 새로 두고 액세스 토큰을 준다 */
async function resumeFormationSession(req) {
  const session = await continueSession(req.cookies?.[COOKIE], { child: true });
  if (!session) return null;
  const owner = ownerOf(session);
  return {
    ...owner,
    commit: (res) => {
      setCookie(res, session);
      return sign(owner);
    },
  };
}

/** 로그인한 그 기기에서 온 요청인지. 액세스 토큰만 새어 나가서는 로그인 방법을 바꾸지 못하게 한다 */
const hasFormationSession = (req, accountId) => isSessionOf(req.cookies?.[COOKIE], accountId);

/** 이 기기만 남기고 로그아웃 */
const endOtherFormationSessions = (req, accountId) => revokeOtherSessions(accountId, req.cookies?.[COOKIE]);

async function endFormationSession(req, res) {
  await revokeRefreshToken(req.cookies?.[COOKIE]);
  clearFormationCookie(res);
}

module.exports = {
  signFormationToken,
  signMemberToken,
  readFormationToken,
  startFormationSession,
  startMemberSession,
  currentOwner,
  resumeFormationSession,
  hasFormationSession,
  endOtherFormationSessions,
  endFormationSession,
  clearFormationCookie,
};
