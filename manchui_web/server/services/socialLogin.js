const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { ownWebUrl } = require("../utils/formation/webUrl");

/**
 * 대형 앱 계정의 구글 · 카카오 · Apple 로그인. 회원번호 · 이름 · 확인된 이메일만 받고, 받은 토큰은 저장하지 않는다.
 * Apple 만 계정을 지우거나 연결을 풀 때 그쪽 연결도 끊는 데 필요한 refresh 토큰을 남긴다.
 * (만취 웹의 카카오 로그인은 routes/kakaoAuth.js 로 따로다)
 */
const TIMEOUT_MS = 10000;
const NAME_MAX = 30;
const env = (key) => (process.env[key] || "").trim();

/** 만취 웹의 주소. 만취 웹의 카카오 로그인이 돌아오는 곳과 같다 */
function clubBase() {
  const kakao = env("KAKAO_REDIRECT_URI");
  return kakao ? new URL(kakao).origin : env("SERVER_URL").replace(/\/$/, "");
}
/**
 * 로그인을 마치고 돌아오는 주소. 세 회사의 콘솔에 등록한 것과 글자까지 같아야 한다.
 * 대형 웹을 따로 열었으면 로그인은 그 웹의 주소로 돌아온다: 로그인하는 사람에게 만취 주소가 보이지 않는다.
 * club: 만취 마이페이지에서 시작한 연동. 시작할 때 만취 웹에 남긴 쿠키를 맞춰 보므로 늘 만취 주소로 돌아온다
 */
const callbackUrl = (provider, club) => `${(!club && ownWebUrl()) || clubBase()}/api/formation-auth/${provider}/callback`;

async function postForm(url, params, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8", ...headers },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

const google = {
  label: "구글",
  /**
   * 결과를 주소가 아니라 POST 로 보낸다. 주소로 보내면 만취 웹을 앱으로 설치한 폰에서
   * 안드로이드 크롬이 로그인 창 대신 그 앱을 열어 로그인을 마치지 못한다 (utils/formation/once.js)
   */
  formPost: true,
  clientId: () => env("FORMATION_GOOGLE_CLIENT_ID"),
  isOpen: () => google.clientId() !== "",
  authorizeUrl({ state, nonce, club }) {
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: google.clientId(),
      redirect_uri: callbackUrl("google", club),
      response_type: "code",
      response_mode: "form_post",
      scope: "openid email profile",
      prompt: "select_account",
      state,
      nonce,
    })}`;
  },
  async profile({ code, nonce, club }) {
    const tokens = await postForm("https://oauth2.googleapis.com/token", {
      grant_type: "authorization_code",
      client_id: google.clientId(),
      client_secret: env("FORMATION_GOOGLE_CLIENT_SECRET"),
      redirect_uri: callbackUrl("google", club),
      code,
    });
    // 구글 서버에서 https 로 바로 받은 것이라 서명은 따로 확인하지 않는다 (구글 OpenID Connect 문서)
    const claims = jwt.decode(tokens.id_token) || {};
    if (!claims.sub || claims.aud !== google.clientId() || claims.nonce !== nonce) throw new Error("google: unexpected id_token");
    return { id: claims.sub, name: claims.name, email: claims.email_verified === true ? claims.email : null };
  },
};

const kakao = {
  label: "카카오",
  clientId: () => env("FORMATION_KAKAO_REST_API_KEY"),
  isOpen: () => kakao.clientId() !== "",
  authorizeUrl({ state, club }) {
    // scope 를 적지 않으면 카카오 콘솔에서 켠 동의 항목을 그대로 묻는다 (켜지 않은 항목을 적으면 오류가 난다)
    return `https://kauth.kakao.com/oauth/authorize?${new URLSearchParams({
      client_id: kakao.clientId(),
      redirect_uri: callbackUrl("kakao", club),
      response_type: "code",
      prompt: "select_account",
      state,
    })}`;
  },
  async profile({ code, club }) {
    const secret = env("FORMATION_KAKAO_CLIENT_SECRET");
    const tokens = await postForm("https://kauth.kakao.com/oauth/token", {
      grant_type: "authorization_code",
      client_id: kakao.clientId(),
      ...(secret ? { client_secret: secret } : {}),
      redirect_uri: callbackUrl("kakao", club),
      code,
    });
    const me = await postForm("https://kapi.kakao.com/v2/user/me", {}, { Authorization: `Bearer ${tokens.access_token}` });
    if (!me.id) throw new Error("kakao: no user id");
    const account = me.kakao_account || {};
    return {
      id: String(me.id),
      name: account.profile?.nickname || me.properties?.nickname,
      email: account.is_email_valid && account.is_email_verified ? account.email : null,
    };
  },
  /** 계정을 지우거나 연결을 풀 때 카카오 쪽 연결도 끊는다. 어드민 키가 없으면 하지 않는다 */
  async unlink({ kakaoId }) {
    const key = env("FORMATION_KAKAO_ADMIN_KEY");
    if (!key) return;
    await postForm(
      "https://kapi.kakao.com/v1/user/unlink",
      { target_id_type: "user_id", target_id: kakaoId },
      { Authorization: `KakaoAK ${key}` },
    );
  },
};

const APPLE = "https://appleid.apple.com";
/** iOS 앱의 번들 ID. 계정 변경 알림은 서비스 ID 가 아니라 이것 앞으로 온다 */
const APPLE_APP_ID = "com.just2jb.formation";

/**
 * 내려받은 .p8 키. 환경 변수에 붙여 넣다 모양이 달라져도 읽는다: 줄바꿈이 빈칸이나 \n 글자가 된 것,
 * 따옴표나 변수 이름이 함께 들어간 것, BEGIN · END 줄이 빠진 것. 키가 아니면 던진다
 */
function appleKey() {
  const body = env("FORMATION_APPLE_PRIVATE_KEY")
    .replace(/\\+[rn]/g, "")
    .replace(/^[^]*-----BEGIN[^-]*-----|^\W*FORMATION_APPLE_PRIVATE_KEY\s*=|-----END[^]*$/g, "")
    .replace(/[^A-Za-z0-9+/=]/g, "");
  return crypto.createPrivateKey({ key: Buffer.from(body, "base64"), format: "der", type: "pkcs8" });
}

/** Apple 은 정해진 비밀값 대신, 내려받은 키로 서명한 잠깐짜리 토큰을 받는다 */
const appleSecret = () =>
  jwt.sign({}, appleKey(), {
    algorithm: "ES256",
    keyid: env("FORMATION_APPLE_KEY_ID"),
    issuer: env("FORMATION_APPLE_TEAM_ID"),
    subject: apple.clientId(),
    audience: APPLE,
    expiresIn: "5m",
  });

/** 이름은 처음 로그인할 때 한 번만 온다. 한글 이름은 성부터 붙여 쓴다 */
function appleName(user) {
  try {
    const { firstName, lastName } = JSON.parse(user).name;
    const [first, last] = [firstName || "", lastName || ""];
    return /[가-힣]/.test(first + last) ? last + first : `${first} ${last}`;
  } catch {
    return "";
  }
}

/** Apple 로그인에 드는 값 가운데 비어 있거나 읽지 못하는 것. 다 되면 빈 문자열 */
function appleTrouble() {
  const empty = ["SERVICE_ID", "TEAM_ID", "KEY_ID", "PRIVATE_KEY"].map((name) => `FORMATION_APPLE_${name}`).filter((name) => !env(name));
  if (empty.length) return `${empty.join(", ")}: empty`;
  try {
    appleSecret();
    return "";
  } catch (error) {
    const raw = env("FORMATION_APPLE_PRIVATE_KEY");
    // 키는 적지 않고, 무엇을 잘못 넣었는지 짐작할 수 있는 모양만 적는다
    return `FORMATION_APPLE_PRIVATE_KEY: ${raw.length} characters, ${raw.includes("-----BEGIN") ? "with" : "without"} BEGIN line, ${error.message}`;
  }
}
/** 마지막에 적은 까닭. 같은 것을 요청마다 적지 않는다 */
let toldApple = "";

const apple = {
  label: "Apple",
  /** 결과를 주소가 아니라 POST 로 보낸다 (이름 · 이메일을 받으려면 이 방법뿐이다) */
  formPost: true,
  clientId: () => env("FORMATION_APPLE_SERVICE_ID"),
  /** 네 값이 다 있고 키로 서명할 수 있을 때만. 하나라도 틀리면 Apple 에서 비밀번호까지 넣고 돌아온 뒤에야 실패한다 */
  isOpen() {
    const trouble = appleTrouble();
    if (trouble && trouble !== toldApple && apple.clientId()) console.error("apple:", trouble);
    toldApple = trouble;
    return !trouble;
  },
  authorizeUrl({ state, nonce, club }) {
    return `${APPLE}/auth/authorize?${new URLSearchParams({
      client_id: apple.clientId(),
      redirect_uri: callbackUrl("apple", club),
      response_type: "code",
      response_mode: "form_post",
      scope: "name email",
      state,
      nonce,
    })}`;
  },
  async profile({ code, nonce, user, club }) {
    const tokens = await postForm(`${APPLE}/auth/token`, {
      grant_type: "authorization_code",
      client_id: apple.clientId(),
      client_secret: appleSecret(),
      redirect_uri: callbackUrl("apple", club),
      code,
    });
    // 구글과 같이 Apple 서버에서 바로 받은 것이라 서명은 따로 확인하지 않는다
    const claims = jwt.decode(tokens.id_token) || {};
    if (!claims.sub || claims.iss !== APPLE || claims.aud !== apple.clientId() || claims.nonce !== nonce) {
      throw new Error("apple: unexpected id_token");
    }
    return {
      id: claims.sub,
      name: appleName(user),
      email: String(claims.email_verified) === "true" ? claims.email : null,
      refreshToken: tokens.refresh_token,
    };
  },
  /** 계정을 지우거나 연결을 풀면 Apple 쪽 연결도 끊어야 한다 (App Store 심사 지침 5.1.1) */
  async unlink({ appleRefreshToken }) {
    if (!appleRefreshToken) return;
    await postForm(`${APPLE}/auth/revoke`, {
      client_id: apple.clientId(),
      client_secret: appleSecret(),
      token: appleRefreshToken,
      token_type_hint: "refresh_token",
    });
  },
  /** Apple 이 보낸 계정 변경 알림 → { type, sub }. 서명이 맞지 않으면 던진다 */
  async readNotice(payload) {
    const kid = jwt.decode(payload, { complete: true })?.header.kid;
    const response = await fetch(`${APPLE}/auth/keys`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const jwk = (await response.json()).keys.find((key) => key.kid === kid);
    if (!jwk) throw new Error("apple: unknown key");
    const { events } = jwt.verify(payload, crypto.createPublicKey({ key: jwk, format: "jwk" }), {
      algorithms: ["RS256"],
      issuer: APPLE,
      audience: [apple.clientId(), APPLE_APP_ID],
    });
    // 문서에는 객체로 적혀 있지만 문자열로도 온다
    const notice = typeof events === "string" ? JSON.parse(events) : events;
    if (!notice?.sub) throw new Error("apple: no event");
    return notice;
  },
};

const providers = { google, kakao, apple };
const providerOf = (name) => (Object.hasOwn(providers, name) ? providers[name] : null);

/**
 * → { id, name, email, refreshToken } (email 은 확인된 것만 소문자로, 없으면 null. refreshToken 은 Apple 만)
 * club: 보낼 때(authorizeUrl)와 같아야 한다. 돌아온 주소가 다르면 회사가 거절한다
 */
async function fetchProfile(name, { code, nonce, user, club }) {
  const profile = await providers[name].profile({ code, nonce, user, club });
  return {
    ...profile,
    name: String(profile.name || "").trim().slice(0, NAME_MAX) || "이름 없음",
    email: String(profile.email || "").trim().toLowerCase() || null,
  };
}

module.exports = { providers, providerOf, fetchProfile };
