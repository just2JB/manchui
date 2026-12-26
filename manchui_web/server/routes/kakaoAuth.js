const express = require("express");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const { sendLogin, cookieOptions, verifyAccessToken } = require("../utils/tokens");
const { getAccessToken } = require("../utils/getToken");

const requireAuth = require("../middleware/requireAuth");
const { kakaoSignupLimiter } = require("../middleware/rateLimits");
const { normalizeEmail } = require("../utils/emailAddress");
const { spendTicket } = require("../utils/oneTimeTicket");
const { PROFILE_TOO_LONG, asString, isProfileTooLong } = require("../utils/profileInput");

function getSignupSecret() {
  return process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
}

function getClientUrl() {
  return (process.env.CLIENT_URL || "").replace(/\/$/, "");
}

function getKakaoRedirectUri() {
  return (
    process.env.KAKAO_REDIRECT_URI ||
    `${(process.env.SERVER_URL || "").replace(/\/$/, "")}/api/auth/kakao/callback`
  );
}

const router = express.Router();

/** 로그인 뒤 돌아갈 경로: 같은 사이트 안의 경로만 (https://site.com@evil.com 같은 리디렉션 방지) */
function safeFromPath(raw, fallback = "/club") {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  if (value.length > 300 || /[\u0000-\u001f\\]/.test(value)) return fallback;
  return value;
}

/** → { state, nonce }. nonce 는 state 안에도 넣고, 시작한 브라우저의 쿠키에도 둔다 (콜백에서 둘을 맞춰 본다) */
function signOAuthState({ fromPath, purpose = "kakao_oauth", userId, remember = true }) {
  const nonce = crypto.randomBytes(16).toString("hex");
  const state = jwt.sign(
    {
      purpose,
      nonce,
      from: safeFromPath(fromPath),
      remember,
      ...(userId ? { userId: String(userId) } : {}),
    },
    getSignupSecret(),
    { expiresIn: "10m" },
  );
  return { state, nonce };
}

/* 카카오 로그인 · 연동 요청을 시작한 브라우저에 묶는다 (OAuth CSRF 방지) */
const OAUTH_NONCE_COOKIE = "kakaoOAuthNonce";
const OAUTH_NONCE_PATH = "/api/auth/kakao";
const OAUTH_NONCE_MS = 10 * 60 * 1000;

function setOAuthNonce(res, nonce) {
  res.cookie(OAUTH_NONCE_COOKIE, nonce, cookieOptions(OAUTH_NONCE_MS, OAUTH_NONCE_PATH));
}

function clearOAuthNonce(res) {
  res.clearCookie(OAUTH_NONCE_COOKIE, cookieOptions(undefined, OAUTH_NONCE_PATH));
}

function oauthNonceMatches(req, nonce) {
  const got = Buffer.from(String(req.cookies?.[OAUTH_NONCE_COOKIE] || ""));
  const want = Buffer.from(String(nonce || ""));
  return got.length > 0 && got.length === want.length && crypto.timingSafeEqual(got, want);
}

function buildKakaoAuthorizeUrl(state) {
  const apiKey = (process.env.KAKAO_REST_API_KEY || "").trim();
  const params = new URLSearchParams({
    client_id: apiKey,
    redirect_uri: getKakaoRedirectUri(),
    response_type: "code",
    state,
    scope: "profile_nickname account_email",
  });
  return `https://kauth.kakao.com/oauth/authorize?${params.toString()}`;
}

function verifyOAuthState(state) {
  const decoded = jwt.verify(state, getSignupSecret(), { algorithms: ["HS256"] });
  const purpose = decoded.purpose || "kakao_oauth";
  if (!["kakao_oauth", "kakao_link"].includes(purpose)) {
    throw new Error("Invalid OAuth purpose");
  }
  return { ...decoded, purpose };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeKakaoId(kakaoId) {
  return String(kakaoId ?? "").trim();
}

function kakaoIdsEqual(left, right) {
  return normalizeKakaoId(left) === normalizeKakaoId(right);
}

async function findUserByKakaoId(kakaoId) {
  const normalized = normalizeKakaoId(kakaoId);
  if (!normalized) return null;

  const direct = await User.findOne({ kakaoId: normalized });
  if (direct) return direct;

  // legacy/타입 불일치(number·string) 대비
  return User.findOne({
    $expr: { $eq: [{ $toString: "$kakaoId" }, normalized] },
  });
}

async function resolveKakaoOAuthLogin(kakaoId, email) {
  const normalizedKakaoId = normalizeKakaoId(kakaoId);
  if (!normalizedKakaoId) return null;

  let user = await findUserByKakaoId(normalizedKakaoId);
  if (user) return user;

  const trimmedEmail = (email || "").trim();
  if (!trimmedEmail) return null;

  const emailUser = await findUserByEmail(trimmedEmail);
  if (!emailUser) return null;

  if (emailUser.kakaoId) {
    if (kakaoIdsEqual(emailUser.kakaoId, normalizedKakaoId)) {
      return emailUser;
    }

    user = await findUserByKakaoId(normalizedKakaoId);
    if (user) return user;

    // 이메일이 같아도 이미 다른 카카오 계정과 연동된 계정에는 로그인시키지 않는다
    throw new Error(
      "이 이메일의 계정은 다른 카카오 계정과 연동되어 있습니다. 연동한 카카오 계정으로 로그인해 주세요.",
    );
  }

  user = await findUserByKakaoId(normalizedKakaoId);
  if (user) return user;

  const { user: linkedUser } = await linkKakaoToUser(
    emailUser,
    normalizedKakaoId,
    trimmedEmail,
  );
  return linkedUser;
}

async function findUserByEmail(email) {
  const trimmed = (email || "").trim();
  if (!trimmed) return null;
  return User.findOne({
    email: { $regex: new RegExp(`^${escapeRegExp(trimmed)}$`, "i") },
  });
}

/** 표마다 다른 값. 쓴 표를 이 값으로 적어 둔다 (utils/oneTimeTicket.js) */
const ticketNonce = () => crypto.randomBytes(12).toString("hex");

function signKakaoSignupToken({ kakaoId, email, nickname, remember }) {
  return jwt.sign(
    { purpose: "kakao_signup", kakaoId, email, nickname, remember, nonce: ticketNonce() },
    getSignupSecret(),
    { expiresIn: "5m" },
  );
}

function verifyKakaoSignupToken(token) {
  const decoded = jwt.verify(token, getSignupSecret(), { algorithms: ["HS256"] });
  if (decoded.purpose !== "kakao_signup" || !decoded.nonce) {
    throw new Error("Invalid signup token");
  }
  return decoded;
}

function signKakaoLoginTicket(userId, remember) {
  return jwt.sign(
    {
      purpose: "kakao_login_ticket",
      userId: String(userId),
      remember,
      nonce: ticketNonce(),
    },
    getSignupSecret(),
    { expiresIn: "3m" },
  );
}

function verifyKakaoLoginTicket(ticket) {
  const decoded = jwt.verify(ticket, getSignupSecret(), { algorithms: ["HS256"] });
  if (decoded.purpose !== "kakao_login_ticket" || !decoded.userId || !decoded.nonce) {
    throw new Error("Invalid login ticket");
  }
  return decoded;
}

async function exchangeKakaoCode(code) {
  const clientId = (process.env.KAKAO_REST_API_KEY || "").trim();
  const clientSecret = (process.env.KAKAO_CLIENT_SECRET || "").trim();

  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    redirect_uri: getKakaoRedirectUri(),
    code,
  });

  if (clientSecret) {
    params.set("client_secret", clientSecret);
  }

  const response = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Kakao token exchange failed: ${err}`);
  }

  return response.json();
}

async function fetchKakaoProfile(accessToken) {
  const body = new URLSearchParams({
    property_keys: JSON.stringify([
      "kakao_account.profile",
      "kakao_account.email",
      "kakao_account.name",
      "properties",
    ]),
  });

  const response = await fetch("https://kapi.kakao.com/v2/user/me", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Kakao profile fetch failed: ${err}`);
  }

  return response.json();
}

function extractKakaoNickname(profile) {
  return (
    profile.kakao_account?.profile?.nickname?.trim() ||
    profile.kakao_account?.name?.trim() ||
    profile.properties?.nickname?.trim() ||
    ""
  );
}

function redirectWithError(res, message) {
  const clientUrl = getClientUrl();
  const params = new URLSearchParams({ error: message });
  return res.redirect(`${clientUrl}/club/login?${params.toString()}`);
}

function redirectWithLinkResult(res, { fromPath, success, error, emailUpdated }) {
  const clientUrl = getClientUrl();
  const path = fromPath || "/club/mypage/profile";
  const params = new URLSearchParams();
  if (success) {
    params.set("kakaoLink", emailUpdated ? "success-email-updated" : "success");
  }
  if (error) params.set("kakaoLinkError", error);
  const query = params.toString();
  return res.redirect(`${clientUrl}${path}${query ? `?${query}` : ""}`);
}

async function linkKakaoToUser(user, kakaoId, kakaoEmail) {
  const normalizedKakaoId = normalizeKakaoId(kakaoId);

  if (user.kakaoId) {
    if (kakaoIdsEqual(user.kakaoId, normalizedKakaoId)) {
      return { user, emailUpdated: false, alreadyLinked: true };
    }
    const owner = await findUserByKakaoId(normalizedKakaoId);
    if (owner) {
      return { user: owner, emailUpdated: false, alreadyLinked: true };
    }
    const err = new Error("ALREADY_LINKED");
    err.message = "이미 카카오가 연동되어 있습니다.";
    throw err;
  }

  const existingKakaoUser = await findUserByKakaoId(normalizedKakaoId);
  if (existingKakaoUser && String(existingKakaoUser._id) !== String(user._id)) {
    return {
      user: existingKakaoUser,
      emailUpdated: false,
      alreadyLinked: true,
    };
  }

  let emailUpdated = false;
  const trimmedKakaoEmail = (kakaoEmail || "").trim();
  if (trimmedKakaoEmail) {
    const currentEmail = (user.email || "").trim();
    const emailsDiffer =
      !currentEmail ||
      currentEmail.toLowerCase() !== trimmedKakaoEmail.toLowerCase();

    if (emailsDiffer) {
      const emailTaken = await findUserByEmail(trimmedKakaoEmail);
      if (emailTaken && String(emailTaken._id) !== String(user._id)) {
        const err = new Error("EMAIL_IN_USE");
        err.message =
          "카카오 이메일로 가입된 다른 계정이 있어 이메일을 변경할 수 없습니다. 해당 계정으로 로그인해 주세요.";
        throw err;
      }
      user.email = normalizeEmail(trimmedKakaoEmail);
      emailUpdated = Boolean(currentEmail);
    }
  }

  user.kakaoId = normalizedKakaoId;
  user.authProvider =
    !user.authProvider || user.authProvider === "local" ? "both" : user.authProvider;
  await user.save();
  return { user, emailUpdated, alreadyLinked: false };
}

async function loginExistingUser(res, user, fromPath, remember = true) {
  const clientUrl = getClientUrl();
  if (!clientUrl) {
    throw new Error("CLIENT_URL is not configured");
  }
  const ticket = signKakaoLoginTicket(user._id, remember);
  const params = new URLSearchParams({
    from: fromPath || "/club",
    kakaoTicket: ticket,
  });
  return res.redirect(
    `${clientUrl}/club/auth/kakao/callback?${params.toString()}`,
  );
}

async function loginKakaoOwnerIfExists(res, kakaoId, fromPath) {
  const owner = await findUserByKakaoId(kakaoId);
  if (!owner) return null;
  return loginExistingUser(res, owner, fromPath);
}

router.get("/kakao", (req, res) => {
  const apiKey = (process.env.KAKAO_REST_API_KEY || "").trim();
  if (!apiKey || apiKey === "...") {
    return res.status(500).json({ message: "카카오 로그인이 설정되지 않았습니다." });
  }

  const from = typeof req.query.from === "string" ? req.query.from : "/club";
  const { state, nonce } = signOAuthState({
    fromPath: from,
    purpose: "kakao_oauth",
    remember: req.query.remember !== "0",
  });

  setOAuthNonce(res, nonce);
  return res.redirect(buildKakaoAuthorizeUrl(state));
});

router.post("/kakao/exchange", async (req, res) => {
  try {
    const ticket = String(req.body?.kakaoTicket || "").trim();
    if (!ticket) {
      return res.status(400).json({ message: "카카오 로그인 정보가 없습니다." });
    }

    const expired = () =>
      res.status(401).json({ message: "카카오 로그인이 만료되었습니다. 다시 시도해 주세요." });
    let login;
    try {
      login = verifyKakaoLoginTicket(ticket);
    } catch {
      return expired();
    }

    const user = await User.findById(login.userId);
    if (!user) {
      return res.status(401).json({ message: "사용자를 찾을 수 없습니다." });
    }
    // 표는 주소에 적혀 오므로 한 번만 받는다
    if (!(await spendTicket(login))) return expired();

    await sendLogin(res, user, { remember: login.remember !== false });
  } catch (error) {
    console.error("Kakao exchange error:", error.message);
    res.status(500).json({ message: "카카오 로그인 처리 중 오류가 발생했습니다." });
  }
});

router.post("/kakao/link/start", requireAuth, (req, res) => {
  const apiKey = (process.env.KAKAO_REST_API_KEY || "").trim();
  if (!apiKey || apiKey === "...") {
    return res.status(500).json({ message: "카카오 로그인이 설정되지 않았습니다." });
  }

  const from =
    typeof req.body?.from === "string" ? req.body.from : "/club/mypage/profile";
  const { state } = signOAuthState({
    fromPath: from,
    purpose: "kakao_link",
    userId: req.userId,
  });

  // 쿠키는 주소창 이동(아래 link/go)에서 둔다: fetch 응답 쿠키는 iOS Safari 가 막을 수 있다
  res.json({ startPath: `/api/auth/kakao/link/go?${new URLSearchParams({ state })}` });
});

/** 연동 시작 (주소창 이동): 로그인한 그 사람의 브라우저인지 확인하고 nonce 쿠키를 둔 뒤 카카오로 */
router.get("/kakao/link/go", (req, res) => {
  const state = typeof req.query.state === "string" ? req.query.state : "";
  let statePayload;
  try {
    statePayload = verifyOAuthState(state);
  } catch {
    return redirectWithError(res, "카카오 연동 시간이 지났습니다. 다시 시도해 주세요.");
  }
  if (statePayload.purpose !== "kakao_link") {
    return redirectWithError(res, "카카오 연동 정보가 올바르지 않습니다.");
  }

  let viewerId = null;
  try {
    const token = getAccessToken(req);
    if (token) viewerId = verifyAccessToken(token).userId;
  } catch {
    viewerId = null;
  }
  if (!viewerId || String(viewerId) !== String(statePayload.userId)) {
    return redirectWithLinkResult(res, {
      fromPath: statePayload.from,
      error: "로그인 상태를 확인하지 못했습니다. 새로고침한 뒤 다시 연동해 주세요.",
    });
  }

  setOAuthNonce(res, statePayload.nonce);
  return res.redirect(buildKakaoAuthorizeUrl(state));
});

router.get("/kakao/callback", async (req, res) => {
  try {
    const { code, state, error, error_description: errorDescription } = req.query;

    let statePayload = null;
    if (state) {
      try {
        statePayload = verifyOAuthState(state);
      } catch (_) {
        if (!error) {
          return redirectWithError(res, "카카오 로그인 상태가 만료되었습니다.");
        }
      }
    }

    if (error) {
      const message =
        errorDescription || error || "카카오 로그인이 취소되었습니다.";
      if (statePayload?.purpose === "kakao_link") {
        return redirectWithLinkResult(res, {
          fromPath: statePayload.from,
          error: message,
        });
      }
      return redirectWithError(res, message);
    }

    if (!code || !state) {
      return redirectWithError(res, "카카오 인증 정보가 올바르지 않습니다.");
    }

    if (!statePayload) {
      return redirectWithError(res, "카카오 로그인 상태가 만료되었습니다.");
    }

    // 이 브라우저에서 시작한 요청인지 (쿠키의 nonce 와 state 의 nonce)
    const sameBrowser = oauthNonceMatches(req, statePayload.nonce);
    clearOAuthNonce(res);
    if (!sameBrowser) {
      const message = "카카오 로그인을 시작한 브라우저에서 다시 시도해 주세요.";
      if (statePayload.purpose === "kakao_link") {
        return redirectWithLinkResult(res, { fromPath: statePayload.from, error: message });
      }
      return redirectWithError(res, message);
    }

    const tokenData = await exchangeKakaoCode(code);
    const profile = await fetchKakaoProfile(tokenData.access_token);
    const kakaoId = String(profile.id);
    // 카카오가 인증했다고 알려 준 이메일만 계정 연결에 쓴다
    const kakaoAccount = profile.kakao_account || {};
    const email =
      kakaoAccount.is_email_valid && kakaoAccount.is_email_verified
        ? kakaoAccount.email?.trim() || ""
        : "";
    const nickname = extractKakaoNickname(profile);

    const fromPath = safeFromPath(statePayload.from);
    const remember = statePayload.remember !== false;

    if (statePayload.purpose === "kakao_link") {
      const user = await User.findById(statePayload.userId);
      if (!user) {
        return redirectWithLinkResult(res, {
          fromPath,
          error: "연동할 계정을 찾을 수 없습니다.",
        });
      }

      if (!email) {
        return redirectWithLinkResult(res, {
          fromPath,
          error:
            "카카오 이메일 동의가 필요합니다. 카카오 계정 설정에서 이메일 제공에 동의한 뒤 다시 시도해 주세요.",
        });
      }

      try {
        const { emailUpdated, user: linkedUser } = await linkKakaoToUser(
          user,
          kakaoId,
          email,
        );
        if (String(linkedUser._id) !== String(user._id)) {
          return loginExistingUser(res, linkedUser, fromPath);
        }
        return redirectWithLinkResult(res, {
          fromPath,
          success: true,
          emailUpdated,
        });
      } catch (linkErr) {
        const loggedIn = await loginKakaoOwnerIfExists(res, kakaoId, fromPath);
        if (loggedIn) return loggedIn;
        return redirectWithLinkResult(res, {
          fromPath,
          error: linkErr.message || "카카오 연동에 실패했습니다.",
        });
      }
    }

    try {
      const kakaoOwner = await resolveKakaoOAuthLogin(kakaoId, email);
      if (kakaoOwner) {
        return loginExistingUser(res, kakaoOwner, fromPath, remember);
      }
    } catch (loginErr) {
      return redirectWithError(
        res,
        loginErr.message || "카카오 로그인에 실패했습니다.",
      );
    }

    if (!email) {
      return redirectWithError(
        res,
        "카카오 이메일 동의가 필요합니다. 카카오 계정 설정에서 이메일 제공에 동의해 주세요.",
      );
    }

    const signupToken = signKakaoSignupToken({ kakaoId, email, nickname, remember });
    const clientUrl = getClientUrl();
    const params = new URLSearchParams({
      kakaoSignup: "1",
      signupToken,
      from: fromPath,
    });
    return res.redirect(`${clientUrl}/club/login?${params.toString()}`);
  } catch (err) {
    console.error("Kakao callback error:", err.message);
    return redirectWithError(res, "카카오 로그인 처리 중 오류가 발생했습니다.");
  }
});

router.post("/kakao/complete-signup", kakaoSignupLimiter, async (req, res) => {
  try {
    const signupToken = asString(req.body?.signupToken);
    const nickname = asString(req.body?.nickname).trim();
    const Identification = asString(req.body?.Identification).trim();

    if (!signupToken) {
      return res.status(400).json({ message: "카카오 가입 세션이 없습니다." });
    }

    if (!Identification) {
      return res.status(400).json({ message: "아이디를 입력해 주세요." });
    }
    if (isProfileTooLong(nickname, Identification)) {
      return res.status(400).json({ message: PROFILE_TOO_LONG });
    }

    const expired = () =>
      res.status(401).json({
        message: "카카오 가입 세션이 만료되었습니다. 다시 카카오 로그인을 시도해 주세요.",
      });
    let payload;
    try {
      payload = verifyKakaoSignupToken(signupToken);
    } catch (_) {
      return expired();
    }

    const { kakaoId, email, nickname: kakaoNickname } = payload;
    const remember = payload.remember !== false;
    const finalUsername = nickname || (kakaoNickname || "").trim();
    /** 가입 표로도 로그인은 한 번만. 아이디가 겹쳐 다시 적는 동안에는 표를 쓰지 않은 것으로 둔다 */
    const loginOnce = async (account) =>
      (await spendTicket(payload)) ? sendLogin(res, account, { remember }) : expired();

    if (!finalUsername) {
      return res.status(400).json({ message: "닉네임을 입력해 주세요." });
    }

    const existingKakao = await findUserByKakaoId(kakaoId);
    if (existingKakao) {
      return await loginOnce(existingKakao);
    }

    const existingEmail = await findUserByEmail(email);
    if (existingEmail) {
      try {
        const { user: linkedUser } = await linkKakaoToUser(
          existingEmail,
          kakaoId,
          email,
        );
        return await loginOnce(linkedUser);
      } catch (linkErr) {
        const owner = await findUserByKakaoId(kakaoId);
        if (owner) {
          return await loginOnce(owner);
        }
        return res.status(409).json({
          message: linkErr.message || "카카오 연동에 실패했습니다.",
        });
      }
    }

    const existingIdentification = await User.findOne({ Identification });
    if (existingIdentification) {
      return res.status(409).json({ message: "중복되는 아이디 입니다." });
    }

    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    const user = new User({
      username: finalUsername,
      Identification,
      email: normalizeEmail(email),
      password: hashedPassword,
      kakaoId,
      authProvider: "kakao",
      emailVerified: true,
    });
    if (!(await spendTicket(payload))) return expired();
    await user.save();

    await sendLogin(res, user, { remember, status: 201 });
  } catch (error) {
    console.error("Kakao complete-signup error:", error.message);
    res.status(500).json({ message: "회원가입 처리 중 오류가 발생했습니다." });
  }
});

module.exports = router;
