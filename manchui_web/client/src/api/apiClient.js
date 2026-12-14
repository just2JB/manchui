import axios from "axios";
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  keepTokenInMemory,
} from "./tokenStorage";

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

export function setAuthFailureHandler(handler) {
  onAuthFailure = handler;
}

async function requestRefresh() {
  try {
    const { data } = await axios.post(
      `${serverUrl}/api/auth/refresh`,
      {},
      { withCredentials: true },
    );
    const nextToken = data.accessToken || data.token;
    if (!nextToken) {
      throw new Error("No access token in refresh response");
    }
    setAccessToken(nextToken);
    sessionMissing = false;
    return data;
  } catch (error) {
    sessionMissing = true;
    throw error;
  }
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
 * 여러 곳에서 동시에 불러도 요청은 하나만: refresh 토큰은 쓸 때마다 바뀌어서, 같은 토큰으로 두 번 보내면 뒤의 것은 실패해 로그아웃된다.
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

const AUTH_ENDPOINTS = [
  "/api/auth/refresh",
  "/api/auth/login",
  "/api/auth/session",
  "/api/auth/logout",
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

apiClient.interceptors.request.use(async (config) => {
  if (formationShareKey && /^\/api\/(choreography|assets)\//.test(config.url ?? "")) {
    config.params = { key: formationShareKey, ...config.params };
  }
  // 메모리 보관: 새로 고친 직후엔 토큰이 없으니 먼저 refresh 쿠키로 받아 온다 (요청마다 401 → 재시도 하지 않게)
  if (keepTokenInMemory && !getAccessToken() && !sessionMissing && !isAuthEndpoint(config.url ?? "")) {
    await refreshSession().catch(() => {});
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

    try {
      await refreshAccessToken();
      return apiClient(original);
    } catch (refreshError) {
      clearAccessToken();
      onAuthFailure?.();
      return Promise.reject(refreshError);
    }
  },
);

export default apiClient;
