const crypto = require("crypto");
const User = require("../../models/User");
const FormationAccount = require("../../models/FormationAccount");
const { signFor, readFor } = require("../purposeToken");
const { spendTicket } = require("../oneTimeTicket");
const { findSession } = require("../tokens");
const { familyIdOf, isRemembered } = require("../refreshPolicy");
const { HttpError } = require("../http");
const { EXPIRED, describeAccount, describeMember } = require("./accounts");
const { currentOwner, resumeFormationSession, startMemberSession, endFormationSession } = require("./session");
const { clubUrl } = require("./webUrl");

/**
 * 동아리방에서 대형 웹으로 바로 들어가기.
 *
 * 대형 웹은 다른 사이트라 동아리방의 로그인 쿠키가 실려 가지 않는다. 그래서 동아리방이 로그인한 사람의 표를 받아(giveTicket)
 * 대형 웹의 주소에 들려 보내고, 대형 웹이 그 표로 로그인한다(enter). 가입 없이 동아리 계정으로 쓰는 것이라 대형 앱 계정은 만들지 않는다.
 *
 * 표가 든 주소를 남에게 보내면 받은 사람이 보낸 사람의 계정으로 로그인하게 된다. 모르고 남의 계정에 대형을 만들지 않게,
 * 동아리방에서 바로 온 것이 아니면 누구의 계정인지 보여 주고 먼저 묻는다(ask).
 */
const PURPOSE = "formation_club";

/** 동아리방에 로그인한 이 브라우저의 표. 로그인한 브라우저에서 온 요청이 아니면 null */
async function giveTicket(userId, refreshToken) {
  const session = await findSession(refreshToken);
  if (!session || session.parentFamily || String(session.userId) !== String(userId)) return null;
  const data = { memberId: String(userId), family: familyIdOf(session), remember: isRemembered(session), nonce: crypto.randomUUID() };
  return signFor(PURPOSE, data, "2m");
}

const withoutWww = (origin) => origin.replace("://www.", "://");

/** 동아리방에서 바로 왔는지. from: 대형 웹이 받은 document.referrer */
function isFromClub(from, env = process.env) {
  const club = clubUrl(env);
  if (!club || typeof from !== "string" || !URL.canParse(from) || !URL.canParse(club)) return false;
  return withoutWww(new URL(from).origin) === withoutWww(new URL(club).origin);
}

/**
 * 이 브라우저에 로그인해 있는 사람 → { isSame: 들어오려는 사람과 같은 사람인지, keeps: 그 로그인을 그대로 써도 되는지, describe } 또는 null.
 * 동아리방에 새로 로그인했으면 같은 사람이라도 새로 만든다: 예전 것을 쓰면 동아리방에서 로그아웃해도 끝나지 않는다
 */
async function whoIsHere(req, { memberId, family }) {
  const owner = await currentOwner(req);
  if (owner?.memberId) {
    const user = await User.findById(owner.memberId).select("username Identification").lean();
    const isSame = owner.memberId === memberId;
    return user && { isSame, keeps: isSame && owner.family === family, describe: () => describeMember(user) };
  }
  const account = owner && (await FormationAccount.findById(owner.accountId));
  const isSame = String(account?.manchuiUserId) === memberId;
  return account && { isSame, keeps: isSame, describe: () => describeAccount(account) };
}

/**
 * 표로 들어간다 → { accessToken, account, club: 동아리방 사이트의 주소 }.
 * 먼저 물어봐야 하면 409 와 ask: { name: 들어가려는 사람, now: 지금 로그인해 있는 다른 사람 | null }. sure 를 넣어 다시 부르면 들어간다.
 * 연동해 둔 대형 앱 계정으로 이미 로그인해 있으면 같은 사람이라 그 로그인을 그대로 쓴다.
 */
async function enter(req, res) {
  const { ticket: raw, from, sure } = req.body || {};
  const ticket = readFor(PURPOSE, raw);
  const user = ticket && (await User.findById(ticket.memberId).select("username Identification").lean());
  if (!user) throw new HttpError(401, EXPIRED);

  const here = await whoIsHere(req, ticket);
  const other = here && !here.isSame ? await here.describe() : null;
  if (sure !== true && (other || !(here || isFromClub(from)))) {
    throw new HttpError(409, "어느 계정으로 들어갈지 골라 주세요.", {
      ask: { name: describeMember(user).name, now: other && (other.name || other.email || "") },
    });
  }
  if (!(await spendTicket(ticket))) throw new HttpError(401, EXPIRED);

  const session = here?.keeps ? await resumeFormationSession(req) : null;
  if (session) return { accessToken: session.commit(res), account: await here.describe(), club: clubUrl() };
  await endFormationSession(req, res);
  const accessToken = await startMemberSession(res, ticket);
  if (!accessToken) throw new HttpError(401, EXPIRED);
  return { accessToken, account: describeMember(user), club: clubUrl() };
}

module.exports = { giveTicket, isFromClub, enter };
