import axios from "axios";
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  isAccessTokenExpiring,
  keepTokenInMemory,
} from "./tokenStorage";
import { hasPendingLogout, setPendingLogout } from "./keepLogin";
import { dropOtherWords, langHeaders } from "../i18n/formationLang";

/** API 주소. 비우면 이 사이트 그대로 (vercel.json 이 /api 를 서버로 넘긴다) */
const configuredServerUrl = import.meta.env.VITE_SERVER_URL ?? "";
export const serverUrl = (
  configuredServerUrl || (typeof window !== "undefined" ? window.location.origin : "")
).replace(/\/$/, "");

/** 백엔드 전용 axios 인스턴스 (baseURL + Bearer 토큰) */
export const apiClient = axios.create({
  baseURL: serverUrl || undefined,
});

let sessionPromise = null;
/** refresh 쿠키로도 세션이 없었으면, 로그인하기 전까지 요청마다 다시 묻지 않는다 */
let sessionMissing = false;
let onAuthFailure = null;
let onSessionUser = null;

export function setAuthFailureHandler(handler) {
  onAuthFailure = handler;
}

/** 토큰을 새로 받을 때마다 서버가 알려 준 사용자를 넘긴다 (다른 탭에서 계정을 바꿨을 수 있다) */
export function setSessionUserHandler(handler) {
  onSessionUser = handler;
}

/** 서버가 "로그인 안 됨"이라고 답했는지. 연결 끊김 · 서버 재시작(5xx)은 로그아웃이 아니다 */
export function isLoggedOutError(error) {
  return error?.response?.status === 401;
}

/** 가는 중인 로그아웃 요청 수와, 지금까지 시작한 횟수. 그 사이에 받은 토큰은 쓰지 않는다 */
let activeLogouts = 0;
let logoutCount = 0;

/** 서버가 로그인 안 됨이라고 답한 것과 같게 다룬다 (화면을 로그아웃 상태로) */
function loggedOutError(message) {
  const error = new Error(message);
  error.response = { status: 401 };
  return error;
}

/**
 * 로그아웃을 시작한다: 끝날 때까지 refresh 로 토큰을 다시 받지 않고, 이미 가던 refresh 의 토큰도 버린다.
 * @returns {() => void} 로그아웃 요청이 끝나면 부른다
 */
export function beginLogout() {
  activeLogouts += 1;
  logoutCount += 1;
  sessionMissing = true;
  clearAccessToken();
  let ended = false;
  // 끝날 때 토큰은 지우지 않는다: 그 사이 다시 로그인했으면 새 토큰이다 (가던 refresh 는 logoutCount 로 걸러진다)
  return () => {
    if (ended) return;
    ended = true;
    activeLogouts -= 1;
  };
}

async function requestRefresh() {
  const startedAt = logoutCount;
  try {
    if (activeLogouts > 0) throw loggedOutError("Logging out");
    if (hasPendingLogout()) {
      // 다른 탭에서 한 로그아웃이 아직 서버에 안 닿았다: 이어 주지 말고 로그아웃부터 끝낸다
      await axios.post(`${serverUrl}/api/auth/logout`, {}, { withCredentials: true });
      setPendingLogout(false);
      throw loggedOutError("Pending logout completed");
    }
    const { data } = await axios.post(
      `${serverUrl}/api/auth/refresh`,
      {},
      { withCredentials: true },
    );
    const nextToken = data.accessToken || data.token;
    if (!nextToken) {
      throw new Error("No access token in refresh response");
    }
    // 받는 사이 로그아웃을 시작했다: 이 토큰을 넣으면 로그아웃한 화면에 앞사람 토큰이 남는다
    if (activeLogouts > 0 || startedAt !== logoutCount) throw loggedOutError("Logged out during refresh");
    setAccessToken(nextToken);
    sessionMissing = false;
    if (data.user) onSessionUser?.(data.user);
    return data;
  } catch (error) {
    if (isLoggedOutError(error)) sessionMissing = true;
    throw error;
  }
}

/** 로그인 · 로그아웃처럼 쿠키가 바뀐 뒤에 부른다 */
export function resetSessionState() {
  sessionMissing = false;
}

/** 다른 탭과도 한 번에 하나씩: 앞 탭이 바꿔 둔 refresh 쿠키로 다음 탭이 받는다 */
function refreshSessionOnce() {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("manchui-auth-refresh", requestRefresh);
  }
  return requestRefresh();
}

/**
 * refresh 쿠키로 새 액세스 토큰과 사용자 정보를 받는다 → { user, accessToken }.
 * 여러 곳에서 동시에 불러도 요청은 하나만 보낸다.
 */
export function refreshSession() {
  if (!sessionPromise) {
    sessionPromise = refreshSessionOnce().finally(() => {
      sessionPromise = null;
    });
  }
  return sessionPromise;
}

export function refreshAccessToken() {
  return refreshSession().then((data) => data.accessToken || data.token);
}

/** refresh 도 "로그인 안 됨"이면 이 화면을 로그아웃 상태로 바꾼다 */
function endSessionIfLoggedOut(error) {
  if (!isLoggedOutError(error)) return;
  clearAccessToken();
  onAuthFailure?.();
}

const AUTH_ENDPOINTS = [
  "/api/auth/refresh",
  "/api/formation-auth/refresh",
  "/api/auth/login",
  "/api/auth/session",
  "/api/auth/logout",
  "/api/auth/signup",
  "/api/auth/kakao/exchange",
  "/api/auth/kakao/complete-signup",
  "/api/auth/email/send-code",
  "/api/auth/email/verify-code",
];
const isAuthEndpoint = (url) => AUTH_ENDPOINTS.some((path) => url.includes(path));

// 링크로 공유받은 개인 대형: 대형 · 음원 요청에 공유 열쇠를 붙인다
let formationShareKey = null;
export function setFormationShareKey(key) {
  formationShareKey = key || null;
}

// 대형 서비스(/formation)에서 대형 계정으로 로그인했으면 대형 API 는 그 계정으로 부른다 (api/formationSession.js)
let formationSession = null;
/** @param {{ isActive: () => boolean, token: (fresh?: boolean) => Promise<string> }} session */
export function setFormationSession(session) {
  formationSession = session;
}
const usesFormationSession = (url) =>
  Boolean(formationSession?.isActive()) && /^\/api\/(choreography|assets|formation-auth)\//.test(url);

apiClient.interceptors.request.use(async (config) => {
  Object.assign(config.headers, langHeaders());
  if (formationShareKey && /^\/api\/(choreography|assets)\//.test(config.url ?? "")) {
    config.params = { key: formationShareKey, ...config.params };
  }
  if (config._formation || usesFormationSession(config.url ?? "")) {
    config._formation = true;
    config.headers.Authorization = `Bearer ${await formationSession.token(config._retry)}`;
    config.withCredentials = true;
    return config;
  }
  if (!sessionMissing && !isAuthEndpoint(config.url ?? "")) {
    if (isAccessTokenExpiring()) {
      // 로그인 없이도 되는 요청은 만료된 토큰에 401 대신 비로그인 화면을 줄 수 있어 미리 새로 받는다
      await refreshSession().catch(endSessionIfLoggedOut);
    } else if (keepTokenInMemory && !getAccessToken()) {
      // 메모리 보관: 새로 고친 직후엔 토큰이 없으니 먼저 refresh 쿠키로 받아 온다 (요청마다 401 → 재시도 하지 않게).
      // 세션이 끝났으면 저장된 사용자로 띄운 화면도 로그아웃 상태로 바꾼다
      await refreshSession().catch(endSessionIfLoggedOut);
    }
  }
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.withCredentials === undefined) {
    config.withCredentials = true;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    dropOtherWords(error);
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url ?? "";

    if (
      !original ||
      original._retry ||
      status !== 401 ||
      isAuthEndpoint(url)
    ) {
      return Promise.reject(error);
    }

    original._retry = true;
    if (original._formation) return apiClient(original);

    try {
      await refreshAccessToken();
      return apiClient(original);
    } catch (refreshError) {
      endSessionIfLoggedOut(refreshError);
      // 화면에는 원래 요청이 왜 거절됐는지를 보여 준다
      return Promise.reject(error);
    }
  },
);

export default apiClient;
