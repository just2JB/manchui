const FormationAccount = require("../../models/FormationAccount");
const User = require("../../models/User");
const Choreography = require("../../models/Choreography");
const { providers } = require("../../services/socialLogin");
const { HttpError } = require("../http");
const { createSerialQueue } = require("../serialQueue");
const { revokeAllRefreshTokens } = require("../tokens");
const { markOf } = require("./appReturn");
const { handOver } = require("./handOver");
const { deleteUserChoreographies } = require("./remove");
const { clubUrl } = require("./webUrl");

/** 사용자에게 그대로 보여 줄 수 있는 오류. 대형 앱 · 대형 웹에도 나오므로 만취라는 이름을 쓰지 않는다 */
class AccountError extends HttpError {
  constructor(message, extra) {
    super(409, message, extra);
  }
}
const EXPIRED = "시간이 지났어요. 처음부터 다시 해 주세요.";
const noAccount = () => new HttpError(401, "계정을 찾을 수 없어요.");

/**
 * 계정을 합치고 · 떼고 · 지우는 일은 한 번에 하나씩 (서버 1대 전제).
 * 두 기기에서 서로를 합치면 둘 다 지워지고, 지우는 중인 계정에 합치면 넘겨받은 대형의 주인이 없어진다
 */
const oneAtATime = createSerialQueue();

const isDuplicate = (error) => error?.code === 11000;
const providersOf = (account) => Object.keys(providers).filter((name) => account[`${name}Id`]);
const labelOf = (provider) => providers[provider].label;

/** 그 회사가 알려 준 것. 회사가 하나뿐이면 계정에 적힌 것이 곧 그 회사의 것이다 (예전 계정에는 그것만 있다) */
function loginOf(account, provider) {
  const own = providersOf(account).length === 1 ? account : {};
  return {
    email: account[`${provider}Email`] ?? own.email ?? null,
    name: account[`${provider}Name`] ?? own.name ?? null,
  };
}

/** 표를 받을 때의 로그인(who: 그 회원번호의 지문)이 아직 이 계정의 것인지. 표를 받은 뒤에 연결을 풀었을 수 있다 */
const hasLogin = (account, provider, who) => markOf(account[`${provider}Id`] ?? "") === who;

/** 연결하다 그만두면 만들어 둔 계정이 저절로 지워지는 때. 연결할 표의 시간(10분)보다 길어야 한다 */
const connectDeadline = () => new Date(Date.now() + 60 * 60 * 1000);

/** 이 이메일로 이미 가입한 계정. 여러 회사를 연결했으면 그 회사들의 이메일까지 본다 */
const accountWithEmail = (email) =>
  FormationAccount.findOne({
    connectUntil: null,
    $or: ["email", ...Object.keys(providers).map((name) => `${name}Email`)].map((field) => ({ [field]: email })),
  });

/** 로그인 회사에서 받은 사람의 계정. 처음이면 만든다. connecting: 곧 다른 계정에 합칠 것이라 이메일이 같아도 된다 */
async function findOrCreateAccount(provider, profile, { connecting = false } = {}) {
  const key = `${provider}Id`;
  // 로그인할 때마다 새로 오는 것
  const latest = {
    ...(profile.email && { [`${provider}Email`]: profile.email }),
    ...(profile.refreshToken && { [`${provider}RefreshToken`]: profile.refreshToken }),
  };
  const found = await FormationAccount.findOne({ [key]: profile.id });
  if (found?.connectUntil && !connecting) {
    // 연결하다 그만둔 것이라 아직 가입한 사람이 아니다. 남겨 두면 빈 계정으로 로그인된다
    await found.deleteOne();
    // 애플은 이름을 맨 처음 한 번만 준다
    profile = { ...profile, name: found.name };
  } else if (found) {
    // 계정의 이메일은 이 회사의 것일 때만 따라 바꾼다
    const isOurs = !found.email || found.email === loginOf(found, provider).email;
    return found
      .set({
        ...latest,
        ...(profile.email && isOurs && { email: profile.email }),
        ...(found.connectUntil && { connectUntil: connectDeadline() }),
      })
      .save();
  }
  // 다른 회사로 이미 가입한 사람이면 계정을 하나 더 만들지 않고 알려 준다
  const same = profile.email && !connecting ? await accountWithEmail(profile.email) : null;
  const other = same && (providersOf(same).find((name) => loginOf(same, name).email === profile.email) ?? providersOf(same)[0]);
  if (other) {
    throw new AccountError(`이 이메일은 ${labelOf(other)}로 가입한 계정이에요. ${labelOf(other)}로 로그인해 주세요.`);
  }
  try {
    const { id, name, email } = profile;
    return await FormationAccount.create({
      [key]: id,
      name,
      email,
      [`${provider}Name`]: name,
      ...latest,
      ...(connecting && { connectUntil: connectDeadline() }),
    });
  } catch (error) {
    // 같은 사람의 요청 두 개가 함께 들어왔다: 먼저 만든 것을 찾아 쓴다
    if (isDuplicate(error)) return findOrCreateAccount(provider, profile, { connecting });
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

/* ───────── 로그인 방법: 한 계정에 여러 회사를 연결한다 ───────── */

/** 계정에 적을 모습. 회사가 둘이 되면 어느 회사의 이메일이었는지 알 수 없어, 합치기 전에 모두 적는다 */
const loginFields = (account) =>
  Object.assign(
    {},
    ...providersOf(account).map((name) => {
      const { email, name: who } = loginOf(account, name);
      const token = account[`${name}RefreshToken`];
      return {
        [`${name}Id`]: account[`${name}Id`],
        [`${name}Email`]: email ?? undefined,
        [`${name}Name`]: who ?? undefined,
        ...(token && { [`${name}RefreshToken`]: token }),
      };
    }),
  );

/** 합칠 수 없는 까닭. 없으면 null. provider: 지금 연결하려는 회사 */
function connectRefusal(mine, other, provider) {
  if (mine[`${provider}Id`]) return `이미 다른 ${labelOf(provider)} 계정이 연결돼 있어요. 연결을 먼저 풀어 주세요.`;
  const both = providersOf(mine).find((name) => other[`${name}Id`]);
  if (both) {
    return `${labelOf(provider)}로 쓰던 계정에도 ${labelOf(both)} 로그인이 연결돼 있어 합칠 수 없어요. 그 계정에서 ${labelOf(both)} 연결을 먼저 풀어 주세요.`;
  }
  if (mine.manchuiUserId && other.manchuiUserId) {
    return "두 계정이 서로 다른 동아리 계정과 연동돼 있어 합칠 수 없어요. 한쪽 연동을 먼저 풀어 주세요.";
  }
  return null;
}

/** 묻지 않고 합치면 안 되는 계정이면 그 까닭: 대형 수 · 동아리 계정 연동. 새로 만들어 비어 있으면 null */
async function whatIsIn(account) {
  const [count, any] = await Promise.all([
    Choreography.countDocuments({ ownerId: account._id, deletedAt: null }),
    Choreography.exists({ ownerId: account._id }),
  ]);
  const linked = Boolean(account.manchuiUserId);
  return any || linked || providersOf(account).length > 1 ? { count, linked } : null;
}

/**
 * 방금 provider 로 로그인한 계정(otherId)을 지금 계정(mineId)에 합친다. 그 회사로도 지금 계정에 로그인하게 된다.
 * 쓰던 계정이면 merge 를 받아야 합친다: 그 전에는 무엇이 들었는지(other)를 오류에 실어 화면이 먼저 묻게 한다.
 * 대형을 옮기고 지우므로 되돌릴 수 없다. deleteAccount 는 대형과 회사 연결까지 없애므로 여기에 쓰지 않는다.
 */
const connectAccounts = (mineId, { provider, otherId, who }, { merge = false } = {}) =>
  oneAtATime(async () => {
    const [mine, other] = await Promise.all(
      [mineId, otherId].map((id) => FormationAccount.findById(id).select("+appleRefreshToken")),
    );
    if (!mine) throw noAccount();
    if (mine._id.equals(otherId)) return mine;
    if (!other) {
      // 같은 요청이 두 번 왔다: 앞의 것이 합쳤다
      if (mine[`${provider}Id`]) return mine;
      throw new AccountError(EXPIRED);
    }
    if (!hasLogin(other, provider, who)) throw new AccountError(EXPIRED);
    const refusal = connectRefusal(mine, other, provider);
    if (refusal) throw new AccountError(refusal);
    const inside = merge ? null : await whatIsIn(other);
    if (inside) throw new AccountError(`${labelOf(provider)}로 쓰던 계정이 따로 있어요.`, { other: inside });

    await handOver(other._id, mine._id);
    // 회원번호와 연동은 한 계정에만 있을 수 있어서(unique) 먼저 지운다. 여기서 끊겨도 대형은 옮겨졌고, 다시 연결하면 된다
    await other.deleteOne();
    await mine
      .set({
        ...loginFields(mine),
        ...loginFields(other),
        email: mine.email ?? other.email,
        ...(other.manchuiUserId && { manchuiUserId: other.manchuiUserId }),
        // 연결하려고 방금 만든 계정은 쓰던 기기가 없다
        ...(!other.connectUntil && { mergedIds: [...(mine.mergedIds ?? []), ...(other.mergedIds ?? []), other._id] }),
      })
      .save();
    // 그사이 저장한 것까지
    await handOver(other._id, mine._id);
    return mine;
  });

/** 회사 하나를 뗀다. 남은 회사가 있을 때만 부른다 */
function removeLogin(account, provider) {
  const { email } = loginOf(account, provider);
  const left = providersOf(account).filter((name) => name !== provider);
  const next = left.map((name) => loginOf(account, name).email).find(Boolean) ?? null;
  const gone = ["Id", "Email", "Name", "RefreshToken"].map((part) => [`${provider}${part}`, undefined]);
  return account.set({ ...Object.fromEntries(gone), ...(account.email === email && { email: next }) }).save();
}

const unlinkAt = (provider, account) =>
  providers[provider].unlink?.(account).catch((error) => console.error(`${provider} unlink:`, error?.message));

/** 연결 풀기. 하나 남은 것은 풀 수 없다: 다시 들어올 길이 없어진다 */
async function disconnectProvider(accountId, provider) {
  const { account, before } = await oneAtATime(async () => {
    const found = await FormationAccount.findById(accountId).select("+appleRefreshToken");
    if (!found) throw noAccount();
    if (!found[`${provider}Id`]) return { account: found };
    if (providersOf(found).length === 1) throw new AccountError("로그인 방법이 하나는 있어야 해요.");
    return { before: found.toObject(), account: await removeLogin(found, provider) };
  });
  if (before) await unlinkAt(provider, before);
  return account;
}

/* ───────── 탈퇴 ───────── */

/** 대형 앱 계정 탈퇴: 올린 개인 대형과 음원까지 지운다. 연동한 만취 계정과 팀 대형은 그대로 둔다 */
async function deleteAccount(accountId) {
  await deleteUserChoreographies(accountId);
  const account = await oneAtATime(() => FormationAccount.findByIdAndDelete(accountId).select("+appleRefreshToken"));
  if (!account) return;
  // 대형을 지우는 사이 다른 기기에서 저장했거나 합친 것까지
  await deleteUserChoreographies(accountId);
  await revokeAllRefreshTokens(accountId);
  for (const name of providersOf(account)) await unlinkAt(name, account);
}

/** Apple 이 알려 준 계정 변경. 이메일 전달을 켜고 끈 것은 메일을 보내지 않으므로 할 일이 없다 */
async function onAppleNotice({ type, sub }) {
  if (type === "consent-revoked") {
    // 이 앱에서 Apple 로그인을 그만 쓴다: 모든 기기에서 로그아웃. 다시 로그인하면 이어서 쓴다
    const account = await FormationAccount.findOne({ appleId: sub }).select("_id").lean();
    if (!account) return;
    await revokeAllRefreshTokens(account._id);
    await FormationAccount.updateOne({ _id: account._id }, { $unset: { appleRefreshToken: 1 } });
  } else if (type === "account-deleted") {
    // Apple 로는 다시 로그인할 수 없다. 다른 로그인 방법이 있으면 Apple 만 뗀다.
    // 차례가 온 뒤에 찾는다: 같은 알림이 또 왔거나 그사이 Apple 을 뗐으면, 남은 계정까지 지우게 된다
    const account = await oneAtATime(async () => {
      const found = await FormationAccount.findOne({ appleId: sub });
      if (!found || providersOf(found).length === 1) return found;
      await removeLogin(found, "apple");
      return null;
    });
    if (!account) return;
    // 만취 계정과 연동해 뒀으면 같은 사람이라 대형을 그쪽에 남긴다
    if (account.manchuiUserId) {
      await Choreography.updateMany({ ownerId: account._id }, { ownerId: account.manchuiUserId }, { timestamps: false });
    }
    await deleteAccount(account._id);
  }
}

/** 화면에 보일 것만. logins: 연결한 회사마다 어느 계정인지 (이메일, 없으면 이름) · linked: 연동한 만취 계정 · merged: 합쳐져 없어진 계정들의 _id */
async function describeAccount(account) {
  const user = account.manchuiUserId ? await User.findById(account.manchuiUserId).select("username Identification").lean() : null;
  const names = providersOf(account);
  return {
    _id: String(account._id),
    name: account.name,
    email: account.email,
    providers: names,
    // 예전에 깔린 앱은 읽지 않는다
    logins: Object.fromEntries(
      names.map((name) => {
        const login = loginOf(account, name);
        return [name, login.email || login.name || ""];
      }),
    ),
    linked: user ? { name: user.username || user.Identification || "" } : null,
    merged: (account.mergedIds ?? []).map(String),
  };
}

/** 동아리방에서 넘어온 사람. 대형 앱 계정이 아니라 로그인 방법 · 연동 · 탈퇴가 없다. home: 돌아갈 동아리방 */
const describeMember = (user) => ({
  _id: String(user._id),
  name: user.username || user.Identification || "",
  member: true,
  home: `${clubUrl()}/club`,
});

module.exports = {
  AccountError,
  EXPIRED,
  hasLogin,
  findOrCreateAccount,
  assertFree,
  linkAccounts,
  unlinkWhere,
  connectRefusal,
  connectAccounts,
  disconnectProvider,
  deleteAccount,
  onAppleNotice,
  describeAccount,
  describeMember,
};
