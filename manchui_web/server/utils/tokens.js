const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const RefreshToken = require("../models/RefreshToken");
const { avatarVersionOf } = require("./avatarFiles");
const { createKeyedQueue } = require("./serialQueue");
const {
  sessionLifetimeMs,
  isRemembered,
  familyIdOf,
  decideRefresh,
} = require("./refreshPolicy");

/**
 * 같은 토큰으로 온 refresh · 로그아웃은 한 번에 하나씩 (서버 1대 전제).
 * 겹치면 한쪽이 새 토큰을 만드는 사이 다른 쪽이 접기(reissue)를 해서 살아 있는 토큰이 둘 남을 수 있다
 */
const oneRefreshAtATime = createKeyedQueue();

const ACCESS_TOKEN_EXPIRY = "15m";
const ACCESS_TOKEN_MS = 15 * 60 * 1000;

function getAccessSecret() {
  return process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function generateRefreshToken() {
  return crypto.randomBytes(48).toString("hex");
}

function signAccessToken(user) {
  return jwt.sign(
    { userId: user._id, email: user.email, type: "access" },
    getAccessSecret(),
    { expiresIn: ACCESS_TOKEN_EXPIRY },
  );
}

function verifyAccessToken(token) {
  const decoded = jwt.verify(token, getAccessSecret(), { algorithms: ["HS256"] });
  // 같은 비밀키로 서명될 수 있는 다른 용도의 토큰(카카오 티켓·이메일 인증 등)은 거절
  if (!decoded || decoded.type !== "access" || !decoded.userId) {
    throw new Error("Not an access token");
  }
  return decoded;
}

/** maxAge 를 안 주면 브라우저를 닫을 때 지워지는 쿠키가 된다 */
function cookieOptions(maxAge, path) {
  const sameSite = (process.env.COOKIE_SAME_SITE || "none").toLowerCase();
  const opts = {
    httpOnly: true,
    secure: sameSite === "none" ? true : process.env.NODE_ENV === "production",
    sameSite,
  };
  if (maxAge !== undefined) opts.maxAge = maxAge;

  const domain = (process.env.COOKIE_DOMAIN || "").trim();
  if (domain) {
    opts.domain = domain;
  }
  if (path) {
    opts.path = path;
  }

  return opts;
}

/**
 * 로그인 쿠키. 로그인 유지를 고른 경우만 기간을 주고, 아니면 브라우저를 닫을 때 지워지게 한다.
 * expiresAt: refresh 토큰이 실제로 끝나는 시각 (쿠키가 토큰보다 오래 남지 않게)
 */
function setAuthCookies(res, { accessToken, refreshToken, remember, expiresAt }) {
  const refreshMs = remember ? Math.max(0, expiresAt.getTime() - Date.now()) : undefined;
  const accessMs = remember ? ACCESS_TOKEN_MS : undefined;
  res.cookie("accessToken", accessToken, cookieOptions(accessMs));
  res.cookie("refreshToken", refreshToken, cookieOptions(refreshMs));
  // 전환 기간: 일부 클라이언트/프록시 호환
  res.cookie("token", accessToken, cookieOptions(accessMs));
}

function clearAuthCookies(res) {
  const opts = cookieOptions();
  res.clearCookie("accessToken", opts);
  res.clearCookie("refreshToken", opts);
  res.clearCookie("token", opts);
}

async function createRefreshToken({ userId, remember, familyId, parentFamily = null }) {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + sessionLifetimeMs(remember));
  await RefreshToken.create({
    userId,
    tokenHash: hashToken(refreshToken),
    familyId: familyId || crypto.randomUUID(),
    parentFamily,
    remember,
    expiresAt,
  });
  return { refreshToken, remember, expiresAt };
}

/** 새로 로그인: 이 기기의 세션을 하나 만든다 → setAuthCookies 에 그대로 넣는다 */
async function issueTokenPair(user, { remember = true } = {}) {
  const session = await createRefreshToken({ userId: user._id, remember });
  return { accessToken: signAccessToken(user), ...session };
}

/**
 * 세션 하나(같은 기기에서 이어진 토큰 전부)의 조회 조건. familyId 가 없는 예전 토큰은 _id 로도 찾는다.
 * 이 로그인으로 넘어가 생긴 대형 웹의 로그인(parentFamily)도 함께 끝난다
 */
function familyFilter(record) {
  const family = familyIdOf(record);
  return { $or: [{ _id: record._id }, { familyId: family }, { parentFamily: family }] };
}

/** 로그아웃: 이 기기의 세션만 끝낸다 */
async function revokeRefreshToken(refreshToken) {
  if (!refreshToken) return;
  // 같은 토큰으로 가던 refresh 가 끝난 뒤에 지운다 (그사이 만든 새 토큰까지 함께 지우게)
  await oneRefreshAtATime(hashToken(refreshToken), async () => {
    const record = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
    if (record) await RefreshToken.deleteMany(familyFilter(record));
  });
}

async function revokeAllRefreshTokens(userId) {
  await RefreshToken.deleteMany({ userId });
}

/** 살아 있는 로그인의 기록. 보기만 하고 잇지는 않는다. 없으면 null */
async function findSession(refreshToken) {
  if (!refreshToken) return null;
  return RefreshToken.findOne({ tokenHash: hashToken(refreshToken), expiresAt: { $gt: new Date() } });
}

/** 이 사람의 살아 있는 로그인인지 */
async function isSessionOf(refreshToken, userId) {
  const session = await findSession(refreshToken);
  return session !== null && String(session.userId) === String(userId);
}

/** 이 묶음의 로그인이 아직 끝나지 않았는지 */
async function isFamilyAlive(familyId) {
  return Boolean(await RefreshToken.exists({ familyId, expiresAt: { $gt: new Date() } }));
}

/** 비밀번호를 바꾸거나 로그인 방법을 뗀 뒤: 지금 기기만 남기고 다른 기기는 모두 로그아웃 */
async function revokeOtherSessions(userId, refreshToken) {
  const current = refreshToken
    ? await RefreshToken.findOne({ tokenHash: hashToken(refreshToken), userId })
    : null;
  if (!current) return revokeAllRefreshTokens(userId);
  const keep = current.familyId
    ? { familyId: { $ne: current.familyId }, parentFamily: { $ne: current.familyId } }
    : { _id: { $ne: current._id } };
  await RefreshToken.deleteMany({ userId, ...keep });
}

/** 바꾼 뒤에 나온 토큰이 한 번이라도 쓰였는지 */
async function successorWasUsed(record) {
  if (!record.rotatedAt) return false;
  return Boolean(
    await RefreshToken.exists({
      familyId: familyIdOf(record),
      createdAt: { $gte: record.rotatedAt },
      lastUsedAt: { $ne: null },
    }),
  );
}

/**
 * refresh 쿠키로 세션을 잇는다 → { userId, parentFamily, refreshToken, remember, expiresAt } 또는 null(로그인 필요).
 * 토큰은 하루에 한 번만 새 것으로 바꾼다. 바꾼 응답을 못 받은 기기가 옛 토큰을 다시 보내도 이어 준다.
 * 어떤 경우에 이어 주고 끊는지는 refreshPolicy.js 의 decideRefresh 참고.
 * child: 동아리방에서 대형 웹으로 넘어와 생긴 로그인(parentFamily)도 받는다. 대형 웹에서만 켠다
 */
async function continueSession(refreshToken, { child = false } = {}) {
  if (!refreshToken) return null;
  return oneRefreshAtATime(hashToken(refreshToken), () => continueSessionNow(refreshToken, child));
}

async function continueSessionNow(refreshToken, child) {
  const now = new Date();
  let record = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
  if (record?.parentFamily && !child) return null;
  let action = decideRefresh(record, { now, successorUsed: record ? await successorWasUsed(record) : false });

  if (action === "rotate") {
    // 두 요청이 같이 들어와도 한 번만 바뀐 것으로 적는다. 진 쪽은 방금 바뀐 토큰으로 보고 이어 준다
    const claimed = await RefreshToken.findOneAndUpdate(
      { _id: record._id, rotatedAt: null },
      { $set: { rotatedAt: now, lastUsedAt: now, familyId: familyIdOf(record) } },
      { returnDocument: "after" },
    );
    if (!claimed) {
      record = await RefreshToken.findById(record._id);
      action = decideRefresh(record, { now: new Date(), successorUsed: false });
    }
  }

  switch (action) {
    case "keep": {
      // 읽은 뒤 그 사이 로그아웃 · 비밀번호 변경으로 지워졌으면 이어 주지 않는다
      const { matchedCount } = await RefreshToken.updateOne(
        { _id: record._id },
        { $set: { lastUsedAt: now } },
      );
      if (matchedCount === 0) return null;
      return {
        userId: record.userId,
        parentFamily: record.parentFamily ?? null,
        refreshToken,
        remember: isRemembered(record),
        expiresAt: record.expiresAt,
      };
    }
    case "rotate":
    case "reissue": {
      if (action === "reissue") {
        // 앞서 준 토큰은 못 받은 것으로 보고 접는다. 누가 갖고 있다가 쓰면 옛 토큰이 다시 온 것과 똑같이 걸린다
        await RefreshToken.updateMany(
          {
            familyId: familyIdOf(record),
            createdAt: { $gte: record.rotatedAt },
            rotatedAt: null,
            lastUsedAt: null,
          },
          { $set: { rotatedAt: now } },
        );
      }
      const next = await createRefreshToken({
        userId: record.userId,
        remember: isRemembered(record),
        familyId: familyIdOf(record),
        parentFamily: record.parentFamily ?? null,
      });
      // 새 토큰을 만드는 사이 로그아웃했으면 로그인이 되살아나지 않게 새 토큰도 지운다
      if (!(await RefreshToken.exists({ _id: record._id }))) {
        await RefreshToken.deleteMany({ familyId: familyIdOf(record) });
        return null;
      }
      return { userId: record.userId, parentFamily: record.parentFamily ?? null, ...next };
    }
    case "revoke":
      // 이미 새 토큰을 쓰고 있는데 옛 토큰이 또 왔다: 새어 나갔을 수 있으니 이 세션만 끊는다
      await RefreshToken.deleteMany(familyFilter(record));
      return null;
    default:
      return null;
  }
}

function sanitizeUser(user) {
  if (!user) return null;
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.schedule;
  delete obj.recommendationLikes;
  delete obj.recommendationScraps;
  // 사진은 R2 경로 대신 버전만 (주소는 /api/avatar/{id}/{버전})
  obj.avatarVersion = avatarVersionOf(obj.avatarKey);
  delete obj.avatarKey;
  return obj;
}

/** refresh 토큰은 httpOnly 쿠키로만 준다 (본문에 넣으면 스크립트가 읽을 수 있다) */
function buildAuthResponse(user, { accessToken, remember }) {
  return {
    user: sanitizeUser(user),
    accessToken,
    token: accessToken,
    remember,
  };
}

/** 로그인 성공 응답: 새 세션을 만들고 쿠키와 본문을 보낸다 */
async function sendLogin(res, user, { remember = true, status = 200 } = {}) {
  const session = await issueTokenPair(user, { remember });
  setAuthCookies(res, session);
  return res.status(status).json(buildAuthResponse(user, session));
}

module.exports = {
  createRefreshToken,
  signAccessToken,
  verifyAccessToken,
  setAuthCookies,
  clearAuthCookies,
  issueTokenPair,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  findSession,
  isSessionOf,
  isFamilyAlive,
  revokeOtherSessions,
  continueSession,
  sanitizeUser,
  buildAuthResponse,
  sendLogin,
  hashToken,
  getAccessSecret,
  cookieOptions,
};
