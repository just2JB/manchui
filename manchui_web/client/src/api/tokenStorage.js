const ACCESS_TOKEN_KEY = "accessToken";
const LEGACY_TOKEN_KEY = "token";

/**
 * 액세스 토큰 보관.
 * API 가 이 사이트와 같은 주소면(Vercel 이 /api 를 서버로 넘김) 메모리에만 둔다. 새로 고치면 refresh 쿠키(httpOnly)로 다시 받는다.
 * API 가 다른 사이트면 iOS Safari 가 그 쿠키를 막아 새로 고칠 때마다 로그아웃되므로 예전처럼 localStorage 에 둔다.
 */
function isSameOriginApi() {
  if (typeof window === "undefined") return true;
  const configured = import.meta.env.VITE_SERVER_URL ?? "";
  if (!configured) return true;
  try {
    return new URL(configured, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

export const keepTokenInMemory = isSameOriginApi();
let memoryToken = null;

function localStore() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function removeStoredTokens() {
  const store = localStore();
  store?.removeItem(ACCESS_TOKEN_KEY);
  store?.removeItem(LEGACY_TOKEN_KEY);
}

// 메모리 보관으로 바뀌면 예전에 저장해 둔 토큰은 지운다
if (keepTokenInMemory) removeStoredTokens();

export function getAccessToken() {
  if (keepTokenInMemory) return memoryToken;
  const store = localStore();
  return store?.getItem(ACCESS_TOKEN_KEY) || store?.getItem(LEGACY_TOKEN_KEY) || null;
}

export function setAccessToken(token) {
  if (!token) return;
  if (keepTokenInMemory) {
    memoryToken = token;
    return;
  }
  const store = localStore();
  store?.setItem(ACCESS_TOKEN_KEY, token);
  store?.removeItem(LEGACY_TOKEN_KEY);
}

export function clearAccessToken() {
  memoryToken = null;
  removeStoredTokens();
}

export function authRequestConfig() {
  const token = getAccessToken();
  return {
    withCredentials: true,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
}

export function decodeJwtPayload(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder("utf-8").decode(bytes);
    return JSON.parse(json);
  } catch {
    return null;
  }
}
