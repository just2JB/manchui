const FormationAccount = require("../models/FormationAccount");
const User = require("../models/User");
const Choreography = require("../models/Choreography");
const FormationBlock = require("../models/FormationBlock");
const FormationComment = require("../models/FormationComment");
const FormationReport = require("../models/FormationReport");
const { providers } = require("../services/socialLogin");
const { revokeAllRefreshTokens } = require("./tokens");
const { deleteUserChoreographies } = require("./teamAssets");

/** 사용자에게 그대로 보여 줄 수 있는 오류. 대형 앱 · 대형 웹에도 나오므로 만취라는 이름을 쓰지 않는다 */
class AccountError extends Error {}

const isDuplicate = (error) => error?.code === 11000;
const providersOf = (account) => Object.keys(providers).filter((name) => account[`${name}Id`]);

/** 로그인 회사에서 받은 사람의 계정. 처음이면 만든다 */
async function findOrCreateAccount(provider, profile) {
  const key = `${provider}Id`;
  // 로그인할 때마다 새로 오는 것
  const latest = {
    ...(profile.email && { email: profile.email }),
    ...(profile.refreshToken && { [`${provider}RefreshToken`]: profile.refreshToken }),
  };
  const found = await FormationAccount.findOne({ [key]: profile.id });
  if (found) return found.set(latest).save();
  // 다른 회사로 이미 가입한 사람이면 계정을 하나 더 만들지 않고 알려 준다
  const same = profile.email ? await FormationAccount.findOne({ email: profile.email }) : null;
  const other = same && providersOf(same)[0];
  if (other) {
    const { label } = providers[other];
    throw new AccountError(`이 이메일은 ${label}로 가입한 계정이에요. ${label}로 로그인해 주세요.`);
  }
  try {
    return await FormationAccount.create({ [key]: profile.id, name: profile.name, ...latest });
  } catch (error) {
    // 같은 사람의 요청 두 개가 함께 들어왔다: 먼저 만든 것을 쓴다
    const made = isDuplicate(error) ? await FormationAccount.findOne({ [key]: profile.id }) : null;
    if (made) return made;
    throw error;
  }
}

const TAKEN = "이 동아리 계정은 이미 다른 계정과 연동돼 있어요. 연동을 먼저 풀어 주세요.";

/** 이 만취 계정에 붙은 대형 앱 계정이 이미 있으면(accountId 말고) 멈춘다 */
async function assertFree(userId, accountId = null) {
  const linked = await FormationAccount.findOne({ manchuiUserId: userId }).select("_id").lean();
  if (linked && String(linked._id) !== String(accountId)) throw new AccountError(TAKEN);
}

/** 1:1 연동. 한쪽이라도 다른 계정과 연동돼 있으면 바꾸지 않고 알려 준다 */
async function linkAccounts(accountId, userId) {
  await assertFree(userId, accountId);
  if (!(await User.exists({ _id: userId }))) throw new AccountError("동아리 계정을 찾을 수 없어요.");
  try {
    const linked = await FormationAccount.findOneAndUpdate(
      { _id: accountId, $or: [{ manchuiUserId: { $exists: false } }, { manchuiUserId: userId }] },
      { $set: { manchuiUserId: userId } },
      { returnDocument: "after" },
    );
    if (!linked) throw new AccountError("이 계정은 이미 다른 동아리 계정과 연동돼 있어요. 연동을 먼저 풀어 주세요.");
    return linked;
  } catch (error) {
    if (isDuplicate(error)) throw new AccountError(TAKEN);
    throw error;
  }
}

const unlinkWhere = (filter) => FormationAccount.updateOne(filter, { $unset: { manchuiUserId: 1 } });

/** 대형 앱 계정 탈퇴: 올린 개인 대형과 음원, 남긴 댓글(신고된 내용 포함), 차단 목록까지 지운다. 연동한 만취 계정과 팀 대형은 그대로 둔다 */
async function deleteAccount(accountId) {
  const account = await FormationAccount.findById(accountId).select("+appleRefreshToken");
  if (!account) return;
  await deleteUserChoreographies(account._id);
  await FormationComment.deleteMany({ createdBy: account._id });
  await FormationReport.deleteMany({ authorId: account._id });
  await FormationBlock.deleteMany({ $or: [{ by: account._id }, { who: account._id }] });
  await revokeAllRefreshTokens(account._id);
  await account.deleteOne();
  for (const name of providersOf(account)) {
    await providers[name].unlink?.(account).catch((error) => console.error(`${name} unlink:`, error?.message));
  }
}

/** Apple 이 알려 준 계정 변경. 이메일 전달을 켜고 끈 것은 메일을 보내지 않으므로 할 일이 없다 */
async function onAppleNotice({ type, sub }) {
  const account = await FormationAccount.findOne({ appleId: sub });
  if (!account) return;
  if (type === "consent-revoked") {
    // 이 앱에서 Apple 로그인을 그만 쓴다: 모든 기기에서 로그아웃. 다시 로그인하면 이어서 쓴다
    await revokeAllRefreshTokens(account._id);
    await FormationAccount.updateOne({ _id: account._id }, { $unset: { appleRefreshToken: 1 } });
  } else if (type === "account-deleted") {
    // 이 계정으로는 다시 로그인할 수 없다. 만취 계정과 연동해 뒀으면 같은 사람이라 대형을 그쪽에 남긴다
    if (account.manchuiUserId) await Choreography.updateMany({ ownerId: account._id }, { ownerId: account.manchuiUserId });
    await deleteAccount(account._id);
  }
}

/** 화면에 보일 것만. linked: 연동한 만취 계정 */
async function describeAccount(account) {
  const user = account.manchuiUserId ? await User.findById(account.manchuiUserId).select("username Identification").lean() : null;
  return {
    _id: String(account._id),
    name: account.name,
    email: account.email,
    providers: providersOf(account),
    linked: user ? { name: user.username || user.Identification || "" } : null,
  };
}

module.exports = {
  AccountError,
  findOrCreateAccount,
  assertFree,
  linkAccounts,
  unlinkWhere,
  deleteAccount,
  onAppleNotice,
  describeAccount,
};
