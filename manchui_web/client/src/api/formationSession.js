import axios from "axios";
import { queryClient } from "../queries/queryClient";
import { apiClient, isLoggedOutError, serverUrl, setFormationSession } from "./apiClient";

/**
 * 대형 서비스(/formation)의 로그인. 구글 · 카카오 · Apple 로 만든 대형 계정이고, 대형 앱과 같은 계정이다.
 * 동아리방의 로그인과 토큰 · 쿠키가 따로다. refresh 토큰은 httpOnly 쿠키, 액세스 토큰은 이 파일의 메모리에만 두고,
 * 다음에 바로 화면을 띄우려고 계정 이름만 기기에 적어 둔다.
 *
 * 로그인 · 연동 화면에 다녀오는 길은 앱과 같다: 떠나기 전에 비밀값(verifier)을 만들어 이 탭에 두고
 * 서버에는 지문(challenge)만 보낸다. 돌아올 때 받는 표는 비밀값이 있어야 쓸 수 있다 (서버 utils/formation/appReturn.js).
 */
const ACCOUNT_KEY = "yeogi.account.v1";
const PENDING_KEY = "yeogi.pendingReturn.v1";
const HOME = "/formation";
const post = (path, body = {}) => axios.post(`${serverUrl}/api/formation-auth${path}`, body, { withCredentials: true });

/* ───────── 지금 로그인한 계정 ───────── */

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null");
    return saved?._id ? saved : null;
  } catch {
    return null;
  }
}

/** { _id, name, email, providers, linked: { name } | null } 또는 null */
let account = readSaved();
let token = null;
/** 로그인이 바뀔 때마다 오른다. 그 전에 보낸 refresh 의 토큰은 버린다 */
let turn = 0;
const listeners = new Set();

export const getAccount = () => account;
export function subscribeAccount(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function show(next) {
  // 다른 사람이 됐거나 연동이 바뀌면 보이는 대형이 달라진다
  const changed = account?._id !== next?._id || Boolean(account?.linked) !== Boolean(next?.linked);
  account = next;
  listeners.forEach((listener) => listener());
  if (changed) void queryClient.resetQueries();
}

function setAccount(next) {
  try {
    if (next) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(next));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* 저장 공간이 없으면 저장 없이 동작 */
  }
  show(next);
}

function startSession({ accessToken, account: next }) {
  turn += 1;
  token = accessToken;
  setAccount(next);
}

function endSession() {
  turn += 1;
  token = null;
  setAccount(null);
}

// 다른 탭에서 로그인 · 로그아웃했다
window.addEventListener("storage", (event) => {
  if (event.key !== ACCOUNT_KEY) return;
  const next = readSaved();
  if (next?._id !== account?._id) {
    turn += 1;
    token = null;
  }
  show(next);
});

/* ───────── 토큰 ───────── */

let refreshing = null;

async function requestToken() {
  const mine = turn;
  try {
    const { data } = await post("/refresh");
    if (mine === turn) token = data.accessToken;
    return data.accessToken;
  } catch (error) {
    if (isLoggedOutError(error) && mine === turn) endSession();
    throw error;
  }
}

/** 다른 탭과도 한 번에 하나씩: 앞 탭이 바꿔 둔 쿠키로 다음 탭이 받는다 */
const requestTokenOnce = () =>
  navigator.locks?.request ? navigator.locks.request("formation-auth-refresh", requestToken) : requestToken();

function getToken(fresh = false) {
  if (token && !fresh) return Promise.resolve(token);
  refreshing ??= requestTokenOnce().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** 대형 서비스 화면이 떠 있는지. 동아리방 화면에서는 동아리방 로그인으로 부른다 */
let open = false;
let closing = 0;
export function openFormationService() {
  window.clearTimeout(closing);
  open = true;
}
export function closeFormationService() {
  // 편집기가 닫히면서 보내는 마지막 저장까지는 이 계정으로
  closing = window.setTimeout(() => {
    open = false;
  });
}
setFormationSession({ isActive: () => open && account !== null, token: getToken });

/* ───────── 다녀오기 ───────── */

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** 비밀값과 돌아온 뒤 갈 곳을 적어 두고, 서버에 보낼 것을 돌려준다 */
async function prepareReturn(from) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, from }));
  return { challenge: base64url(new Uint8Array(digest)), return: `${window.location.origin}${HOME}/auth` };
}

/** 고른 회사(구글 · 카카오 · Apple)로 로그인하러 간다 */
export async function goSignIn(provider, from = HOME) {
  // 쉬던 서버가 깨어나는 동안 빈 화면이 보이지 않게, 깨운 뒤에 옮겨 간다
  await axios.get(`${serverUrl}/api/formation-auth/ready`);
  const ask = await prepareReturn(from);
  window.location.assign(`${serverUrl}/api/formation-auth/${provider}/start?${new URLSearchParams(ask)}`);
}

/** 동아리 계정과 연동하러 간다 */
export async function goLink(from = HOME) {
  const { data } = await apiClient.post("/api/formation-auth/link/start", await prepareReturn(from));
  window.location.assign(data.url);
}

/** 돌아와서 마친다 → { to: 갈 곳, error?: 보여 줄 말, linked?: 방금 연동했는지 } */
export async function finishReturn({ ticket, linkTicket, error }) {
  const { verifier, from = HOME } = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "{}");
  sessionStorage.removeItem(PENDING_KEY);
  // 이 탭에서 떠난 적이 없다: 이미 쓴 주소를 다시 열었거나 남이 보낸 주소다. 주소에 적힌 말(error)은 보여 주지 않는다
  if (!verifier) return { to: from, ...(account ? {} : { error: "로그인을 마치지 못했어요. 다시 해 주세요." }) };
  if (error) return { to: from, error };
  try {
    if (ticket) startSession((await post("/exchange", { ticket, verifier })).data);
    else if (linkTicket) {
      const { data } = await apiClient.post("/api/formation-auth/link/complete", { ticket: linkTicket, verifier });
      setAccount(data.account);
      return { to: from, linked: true };
    }
    return { to: from };
  } catch (failure) {
    const fallback = linkTicket ? "연동하지 못했어요." : "로그인하지 못했어요.";
    return { to: from, error: failure.response?.data?.message ?? fallback };
  }
}

/* ───────── 계정 ───────── */

/** 이름 · 연동을 새로 받는다: 다른 곳에서 연동하거나 풀었을 수 있다 */
export async function refreshAccount() {
  const mine = turn;
  const { data } = await apiClient.get("/api/formation-auth/me");
  if (mine === turn) setAccount(data.account);
}

export async function unlinkAccount() {
  await apiClient.delete("/api/formation-auth/link");
  await refreshAccount();
}

export async function signOut() {
  endSession();
  await post("/logout").catch(() => {});
}

/** 탈퇴: 올린 내 대형까지 지운다 */
export async function deleteAccount() {
  await apiClient.delete("/api/formation-auth/me");
  endSession();
}
