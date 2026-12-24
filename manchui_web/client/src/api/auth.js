import { startSignInTrip } from "../utils/signInTrip";
import {
  apiClient,
  beginLogout,
  isLoggedOutError,
  refreshAccessToken,
  refreshSession,
  resetSessionState,
  serverUrl,
} from "./apiClient";
import {
  decodeJwtPayload,
  getAccessToken,
  setAccessToken,
} from "./tokenStorage";
import { getKeepLogin, hasPendingLogout, setKeepLogin, setPendingLogout } from "./keepLogin";

/**
 * 로그인에 성공한 응답을 이 기기에 적용한다.
 * 로그인 유지는 서버가 정한 값, 없으면 보낸 값, 그것도 없으면 마지막으로 고른 값
 */
function applyLogin(data, sentRemember) {
  setAccessToken(data.accessToken || data.token);
  const remember =
    typeof data.remember === "boolean" ? data.remember : (sentRemember ?? getKeepLogin());
  setKeepLogin(remember !== false);
  setPendingLogout(false);
  resetSessionState();
  return data;
}

/**
 * 서버에서 이 기기의 로그인을 끝낸다. 연결이 안 되면 적어 두었다가 다음에 다시 시도한다.
 * @returns {Promise<boolean>} 서버까지 로그아웃됐는지
 */
export async function logoutSession() {
  const endLogout = beginLogout();
  try {
    await apiClient.post("/api/auth/logout", {});
    setPendingLogout(false);
    return true;
  } catch {
    setPendingLogout(true);
    return false;
  } finally {
    endLogout();
  }
}

/**
 * 지금 로그인한 사용자. 토큰이 없거나 만료면 refresh 쿠키로 다시 받는다.
 * 서버에 닿지 않아 알 수 없으면 undefined, 로그인 안 된 게 확실하면 null.
 */
export async function fetchSessionUser() {
  if (hasPendingLogout()) {
    await logoutSession();
    return null;
  }
  if (getAccessToken()) {
    try {
      const { data } = await apiClient.post("/api/auth/verify-token", {});
      return data?.user ?? null;
    } catch {
      /* 아래에서 refresh 쿠키로 */
    }
  }
  try {
    const data = await refreshSession();
    return data?.user ?? null;
  } catch (error) {
    return isLoggedOutError(error) ? null : undefined;
  }
}

export async function loginClubRoom({ email, password, remember }) {
  const { data } = await apiClient.post("/api/auth/login", { email, password, remember });
  return applyLogin(data, remember);
}

export async function signupClubRoom(payload) {
  await apiClient.post("/api/auth/signup", payload);
}

export async function sendSignupEmailCode(email) {
  const { data } = await apiClient.post("/api/auth/email/send-code", { email });
  return data;
}

export async function verifySignupEmailCode(email, code) {
  const { data } = await apiClient.post("/api/auth/email/verify-code", {
    email,
    code,
  });
  return data;
}

export function isKakaoAuthCallbackPath(pathname = "") {
  return pathname === "/club/auth/kakao/callback";
}

const KAKAO_LOGIN_TICKET_KEY = "manchui.kakaoLoginTicket";
let kakaoExchangePromise = null;

function peekKakaoTicketFromQuery() {
  if (typeof window === "undefined") return null;
  if (!isKakaoAuthCallbackPath(window.location.pathname)) return null;
  return new URLSearchParams(window.location.search).get("kakaoTicket");
}

function readKakaoLoginTicket() {
  const fromQuery = peekKakaoTicketFromQuery();
  if (fromQuery) {
    sessionStorage.setItem(KAKAO_LOGIN_TICKET_KEY, fromQuery);
    return fromQuery;
  }
  return sessionStorage.getItem(KAKAO_LOGIN_TICKET_KEY) || null;
}

function clearKakaoLoginTicket() {
  sessionStorage.removeItem(KAKAO_LOGIN_TICKET_KEY);
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has("kakaoTicket")) return;
  params.delete("kakaoTicket");
  const nextSearch = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`,
  );
}

function readKakaoCallbackAccessTokenFromHash() {
  if (typeof window === "undefined") return null;
  if (!isKakaoAuthCallbackPath(window.location.pathname)) return null;

  const rawHash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  if (!rawHash) return null;

  return new URLSearchParams(rawHash).get("accessToken");
}

function clearKakaoCallbackAccessTokenFromHash() {
  if (typeof window === "undefined") return;
  if (!window.location.hash) return;
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}`,
  );
}

async function exchangeKakaoLoginTicket(kakaoTicket) {
  if (!kakaoExchangePromise) {
    kakaoExchangePromise = apiClient
      .post("/api/auth/kakao/exchange", { kakaoTicket })
      .then((response) => {
        clearKakaoLoginTicket();
        kakaoExchangePromise = null;
        return response.data;
      })
      .catch((error) => {
        kakaoExchangePromise = null;
        sessionStorage.removeItem(KAKAO_LOGIN_TICKET_KEY);
        throw error;
      });
  }
  return kakaoExchangePromise;
}

export async function completeKakaoCallbackAuth() {
  const kakaoTicket = readKakaoLoginTicket();
  if (kakaoTicket) {
    return applyLogin(await exchangeKakaoLoginTicket(kakaoTicket));
  }

  const accessTokenFromHash = readKakaoCallbackAccessTokenFromHash();
  if (accessTokenFromHash) {
    setAccessToken(accessTokenFromHash);
    clearKakaoCallbackAccessTokenFromHash();
    const { data } = await apiClient.post("/api/auth/verify-token", {});
    const token = data.accessToken || data.token;
    if (token) setAccessToken(token);
    return data;
  }

  if (getAccessToken()) {
    const { data } = await apiClient.post("/api/auth/verify-token", {});
    const token = data.accessToken || data.token;
    if (token) setAccessToken(token);
    return data;
  }

  return refreshSession();
}

export async function completeKakaoSignup({ signupToken, nickname, Identification }) {
  const { data } = await apiClient.post("/api/auth/kakao/complete-signup", {
    signupToken,
    nickname,
    Identification,
  });
  return applyLogin(data);
}

export function goKakaoLogin(fromPath = "/club", remember = true) {
  const params = new URLSearchParams({ from: fromPath, remember: remember ? "1" : "0" });
  startSignInTrip();
  window.location.assign(`${serverUrl}/api/auth/kakao?${params}`);
}

export async function startKakaoLink(fromPath = "/club/mypage/profile") {
  const { data } = await apiClient.post("/api/auth/kakao/link/start", {
    from: fromPath,
  });
  // 주소창으로 서버를 거쳐 카카오로 간다 (서버가 이 브라우저에 확인용 쿠키를 둔다)
  const target = data?.startPath ? `${serverUrl}${data.startPath}` : data?.authorizeUrl;
  if (target) {
    startSignInTrip();
    window.location.assign(target);
  }
  return data;
}

export function parseKakaoSignupToken(signupToken) {
  if (!signupToken) return null;
  return decodeJwtPayload(signupToken);
}

const KAKAO_SIGNUP_SESSION_KEY = "manchui.kakaoSignupSession";

export function saveKakaoSignupSession({ signupToken, email, nickname }) {
  if (!signupToken) return;
  sessionStorage.setItem(
    KAKAO_SIGNUP_SESSION_KEY,
    JSON.stringify({
      signupToken,
      email: email || "",
      nickname: nickname || "",
    }),
  );
}

export function loadKakaoSignupSession() {
  try {
    return JSON.parse(sessionStorage.getItem(KAKAO_SIGNUP_SESSION_KEY) || "{}");
  } catch {
    return {};
  }
}

export function clearKakaoSignupSession() {
  sessionStorage.removeItem(KAKAO_SIGNUP_SESSION_KEY);
}

export function resolveKakaoSignupPayload({
  signupTokenFromState,
  signupTokenFromUrl,
  nicknameFromForm,
  identificationFromForm,
}) {
  const stored = loadKakaoSignupSession();
  const signupToken =
    signupTokenFromState ||
    signupTokenFromUrl ||
    stored.signupToken ||
    "";
  const tokenPayload = parseKakaoSignupToken(signupToken);

  let identification = (identificationFromForm || "").trim();
  if (identification && !identification.startsWith("@")) {
    identification = `@${identification.replace(/^@+/, "")}`;
  }

  const nickname =
    (nicknameFromForm || "").trim() ||
    (stored.nickname || "").trim() ||
    (tokenPayload?.nickname || "").trim();

  return {
    signupToken,
    nickname,
    Identification: identification,
    email: stored.email || tokenPayload?.email || "",
  };
}

export { refreshAccessToken };
