const jwt = require("jsonwebtoken");

/**
 * 대형 앱 계정의 구글 · 카카오 로그인. 회원번호 · 이름 · 확인된 이메일만 받고, 받은 토큰은 저장하지 않는다.
 * (만취 웹의 카카오 로그인은 routes/kakaoAuth.js 로 따로다)
 */
const TIMEOUT_MS = 10000;
const NAME_MAX = 30;
const env = (key) => (process.env[key] || "").trim();

/** 콜백 주소의 앞부분. 만취 웹의 카카오 로그인과 같은 서버 주소를 쓴다 */
function callbackBase() {
  const kakao = env("KAKAO_REDIRECT_URI");
  return kakao ? new URL(kakao).origin : env("SERVER_URL").replace(/\/$/, "");
}
const callbackUrl = (provider) => `${callbackBase()}/api/formation-auth/${provider}/callback`;

async function postForm(url, params, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8", ...headers },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response.json();
}

const google = {
  label: "구글",
  clientId: () => env("FORMATION_GOOGLE_CLIENT_ID"),
  authorizeUrl({ state, nonce }) {
    return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: google.clientId(),
      redirect_uri: callbackUrl("google"),
      response_type: "code",
      scope: "openid email profile",
      prompt: "select_account",
      state,
      nonce,
    })}`;
  },
  async profile({ code, nonce }) {
    const tokens = await postForm("https://oauth2.googleapis.com/token", {
      grant_type: "authorization_code",
      client_id: google.clientId(),
      client_secret: env("FORMATION_GOOGLE_CLIENT_SECRET"),
      redirect_uri: callbackUrl("google"),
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
  authorizeUrl({ state }) {
    // scope 를 적지 않으면 카카오 콘솔에서 켠 동의 항목을 그대로 묻는다 (켜지 않은 항목을 적으면 오류가 난다)
    return `https://kauth.kakao.com/oauth/authorize?${new URLSearchParams({
      client_id: kakao.clientId(),
      redirect_uri: callbackUrl("kakao"),
      response_type: "code",
      prompt: "select_account",
      state,
    })}`;
  },
  async profile({ code }) {
    const secret = env("FORMATION_KAKAO_CLIENT_SECRET");
    const tokens = await postForm("https://kauth.kakao.com/oauth/token", {
      grant_type: "authorization_code",
      client_id: kakao.clientId(),
      ...(secret ? { client_secret: secret } : {}),
      redirect_uri: callbackUrl("kakao"),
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
  /** 계정을 지울 때 카카오 쪽 연결도 끊는다. 어드민 키가 없으면 하지 않는다 */
  async unlink(kakaoId) {
    const key = env("FORMATION_KAKAO_ADMIN_KEY");
    if (!key) return;
    await postForm(
      "https://kapi.kakao.com/v1/user/unlink",
      { target_id_type: "user_id", target_id: kakaoId },
      { Authorization: `KakaoAK ${key}` },
    );
  },
};

const providers = { google, kakao };
const providerOf = (name) => (Object.hasOwn(providers, name) ? providers[name] : null);

/** → { id, name, email } (email 은 확인된 것만 소문자로, 없으면 null) */
async function fetchProfile(name, { code, nonce }) {
  const profile = await providers[name].profile({ code, nonce });
  return {
    id: profile.id,
    name: String(profile.name || "").trim().slice(0, NAME_MAX) || "이름 없음",
    email: String(profile.email || "").trim().toLowerCase() || null,
  };
}

module.exports = { providers, providerOf, fetchProfile };
