const jwt = require("jsonwebtoken");
const {
  getAccessSecret,
  cookieOptions,
  createRefreshToken,
  continueSession,
  isSessionOf,
  revokeOtherSessions,
  revokeRefreshToken,
} = require("../tokens");

/**
 * 대형 앱 계정의 로그인. 세션을 잇는 규칙은 만취 계정과 같고(tokens.js), 토큰 종류와 쿠키는 따로다:
 * 액세스 토큰의 type 이 달라서 만취 전용 API(requireAuth)는 이 토큰을 받지 않는다.
 */
const TYPE = "formation_access";
const COOKIE = "formationRefreshToken";
const COOKIE_PATH = "/api/formation-auth";

function signFormationToken(accountId) {
  return jwt.sign({ accountId: String(accountId), type: TYPE }, getAccessSecret(), { expiresIn: "15m" });
}

/** 대형 앱 계정의 토큰이 아니면 null */
function readFormationToken(token) {
  try {
    const decoded = jwt.verify(token, getAccessSecret(), { algorithms: ["HS256"] });
    return decoded.type === TYPE && decoded.accountId ? decoded : null;
  } catch {
    return null;
  }
}

function setCookie(res, { refreshToken, expiresAt }) {
  res.cookie(COOKIE, refreshToken, cookieOptions(Math.max(0, expiresAt.getTime() - Date.now()), COOKIE_PATH));
}
const clearFormationCookie = (res) => res.clearCookie(COOKIE, cookieOptions(undefined, COOKIE_PATH));

/** 새로 로그인: 쿠키를 두고 액세스 토큰을 돌려준다 */
async function startFormationSession(res, accountId) {
  setCookie(res, await createRefreshToken({ userId: accountId, remember: true }));
  return signFormationToken(accountId);
}

/** 쿠키로 로그인을 잇는다 → { accountId, commit } 또는 null. commit(res): 쿠키를 새로 두고 액세스 토큰을 준다 */
async function resumeFormationSession(req) {
  const session = await continueSession(req.cookies?.[COOKIE]);
  if (!session) return null;
  return {
    accountId: session.userId,
    commit: (res) => {
      setCookie(res, session);
      return signFormationToken(session.userId);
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
  readFormationToken,
  startFormationSession,
  resumeFormationSession,
  hasFormationSession,
  endOtherFormationSessions,
  endFormationSession,
  clearFormationCookie,
};
