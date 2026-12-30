const FormationAccount = require("../models/FormationAccount");
const { getAccessToken } = require("../utils/getToken");
const { verifyAccessToken } = require("../utils/tokens");
const { readFormationToken } = require("../utils/formation/session");
const { buildActor } = require("../utils/formation/actor");

/** 토큰의 주인. 없는 계정이면 null. 연동은 요청마다 다시 봐서 풀면 바로 막힌다 */
async function actorOf(token) {
  const own = readFormationToken(token);
  if (own?.accountId) {
    const account = await FormationAccount.findById(own.accountId).select("manchuiUserId").lean();
    return account && buildActor({ kind: "account", accountId: account._id, userId: account.manchuiUserId });
  }
  let userId = own?.memberId;
  try {
    userId ??= verifyAccessToken(token).userId;
  } catch {
    return null;
  }
  const linked = await FormationAccount.findOne({ manchuiUserId: userId }).select("_id").lean();
  return buildActor({ kind: "user", userId, accountId: linked?._id });
}

/** 대형 API 의 로그인: 만취 계정과 대형 앱 계정을 모두 받는다. req.actor 를 정한다 */
async function requireFormationAuth(req, res, next) {
  const token = getAccessToken(req);
  if (!token) return res.status(401).json({ message: "로그인이 필요합니다." });
  let actor;
  try {
    actor = await actorOf(token);
  } catch (e) {
    // DB 문제는 로그인 만료(401)가 아니다
    console.error("requireFormationAuth:", e?.message);
    return res.status(503).json({ message: "서버에 잠시 문제가 있습니다. 잠시 후 다시 시도해 주세요." });
  }
  if (!actor) return res.status(401).json({ message: "유효하지 않은 토큰입니다." });
  req.actor = actor;
  next();
}

/** 대형 앱 계정으로 로그인한 요청만 (requireFormationAuth 뒤에) */
function requireAppAccount(req, res, next) {
  if (req.actor.kind !== "account") return res.status(403).json({ message: "FormPlay 계정으로 로그인한 뒤 이용해 주세요." });
  next();
}

module.exports = requireFormationAuth;
module.exports.requireAppAccount = requireAppAccount;
