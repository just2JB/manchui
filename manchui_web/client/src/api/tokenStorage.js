import { getKeepLogin } from "./keepLogin.js";

const ACCESS_TOKEN_KEY = "accessToken";
const LEGACY_TOKEN_KEY = "token";

/**
 * 액세스 토큰 보관.
 * API 가 이 사이트와 같은 주소면(Vercel 이 /api 를 서버로 넘김) 메모리에만 둔다. 새로 고치면 refresh 쿠키(httpOnly)로 다시 받는다.
 * API 가 다른 사이트면 iOS Safari 가 그 쿠키를 막아 새로 고칠 때마다 로그아웃되므로 예전처럼 저장소에 둔다.
 * 이때 로그인 유지를 껐으면 sessionStorage 에 둬서 브라우저를 닫을 때 같이 지워지게 한다.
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

/** 이만큼 남았으면 요청을 보내기 전에 미리 새로 받는다 */
const EXPIRY_MARGIN_MS = 30_000;
/** 토큰이 끝나는 시각. 기기 시계가 틀릴 수 있어 받은 시각 + 유효 기간으로 센다 */
let expiry = { token: null, at: Infinity };

function localStore() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function sessionStore() {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function removeFrom(store) {
  store?.removeItem(ACCESS_TOKEN_KEY);
  store?.removeItem(LEGACY_TOKEN_KEY);
}

function removeStoredTokens() {
  removeFrom(localStore());
  removeFrom(sessionStore());
}

/** [토큰을 둘 곳, 다른 곳]: 로그인 유지를 껐으면 브라우저를 닫을 때 지워지는 sessionStorage */
function tokenStores() {
  return getKeepLogin() ? [localStore(), sessionStore()] : [sessionStore(), localStore()];
}

// 메모리 보관으로 바뀌면 예전에 저장해 둔 토큰은 지운다.
// 저장소에 둘 때도 로그인 유지 값과 맞지 않는 곳의 토큰은 지운다 (꺼 두었는데 예전처럼 localStorage 에 남은 토큰)
if (keepTokenInMemory) removeStoredTokens();
else removeFrom(tokenStores()[1]);

export function getAccessToken() {
  if (keepTokenInMemory) return memoryToken;
  // 이 탭의 sessionStorage(로그인 유지 끔)가 먼저. 로그인 유지 값은 탭끼리 같이 쓰므로 그 값으로 고르지 않는다
  // (다른 탭이 값을 바꾸면 이 탭이 남의 토큰을 읽게 된다). 맞지 않는 곳에 남은 예전 토큰은 시작할 때 지운다
  const session = sessionStore()?.getItem(ACCESS_TOKEN_KEY);
  if (session) return session;
  const store = localStore();
  return store?.getItem(ACCESS_TOKEN_KEY) || store?.getItem(LEGACY_TOKEN_KEY) || null;
}

export function setAccessToken(token) {
  if (!token) return;
  const { exp, iat } = decodeJwtPayload(token) ?? {};
  expiry = { token, at: exp && iat ? Date.now() + (exp - iat) * 1000 : Infinity };
  if (keepTokenInMemory) {
    memoryToken = token;
    return;
  }
  const [store, other] = tokenStores();
  removeFrom(other);
  store?.setItem(ACCESS_TOKEN_KEY, token);
  store?.removeItem(LEGACY_TOKEN_KEY);
}

export function clearAccessToken() {
  memoryToken = null;
  removeStoredTokens();
}

/** 다른 탭이 계정을 바꿨을 때: 이 탭에만 있는 토큰(메모리 · sessionStorage)만 버린다. localStorage 는 그 탭이 이미 바꿨다 */
export function clearTabToken() {
  memoryToken = null;
  removeFrom(sessionStore());
}

/** 지금 토큰이 끝났거나 곧 끝나는지 (토큰이 없으면 false) */
export function isAccessTokenExpiring() {
  const token = getAccessToken();
  if (!token) return false;
  if (expiry.token !== token) {
    // localStorage 에서 읽은 토큰은 받은 시각을 몰라 적힌 만료 시각으로 본다
    const { exp } = decodeJwtPayload(token) ?? {};
    expiry = { token, at: exp ? exp * 1000 : Infinity };
  }
  return Date.now() >= expiry.at - EXPIRY_MARGIN_MS;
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
