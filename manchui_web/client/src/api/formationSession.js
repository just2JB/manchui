import axios from "axios";
import { queryClient } from "../queries/queryClient";
import { apiClient, isLoggedOutError, serverUrl, setFormationSession } from "./apiClient";
import { dropOtherWords, inOurWords, langHeaders } from "../i18n/formationLang";
import { lang, t } from "../pages/ClubRoom/Team/Formation/model/i18n";

/**
 * 대형 서비스(/formation)의 로그인. 구글 · 카카오 · Apple 로 만든 대형 계정이고, 대형 앱과 같은 계정이다.
 * 동아리방의 로그인과 토큰 · 쿠키가 따로다. refresh 토큰은 httpOnly 쿠키, 액세스 토큰은 이 파일의 메모리에만 두고,
 * 다음에 바로 화면을 띄우려고 계정 이름만 기기에 적어 둔다.
 *
 * 로그인 화면에 다녀오는 길은 앱과 같다: 떠나기 전에 비밀값(verifier)을 만들어 이 브라우저에 두고
 * 서버에는 지문(challenge)만 보낸다. 돌아올 때 받는 표는 비밀값이 있어야 쓸 수 있다 (서버 utils/formation/appReturn.js).
 * 지금 계정에 다른 회사의 로그인을 연결할 때도 같은 길로 다녀오고, 받는 표만 다르다.
 */
const ACCOUNT_KEY = "yeogi.account.v1";
const PENDING_KEY = "yeogi.pendingReturn.v1";
const HOME = "/formation";
/** 로그인 방법을 연결하고 푸는 화면 */
export const CONNECTIONS = `${HOME}/connections`;
const post = (path, body = {}) =>
  axios.post(`${serverUrl}/api/formation-auth${path}`, body, { withCredentials: true, headers: langHeaders() });

/* ───────── 지금 로그인한 계정 ───────── */

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null");
    return saved?._id ? saved : null;
  } catch {
    return null;
  }
}

/** { _id, name, email, providers, logins: { 회사: 이메일이나 이름 }, linked: { name } | null } 또는 null. 예전에 적어 둔 것에는 logins 가 없다 */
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

/** 로그인 화면에 다녀올 수 있는 시간. 서버가 보낸 사람을 기억하는 시간과 같다 */
const PENDING_MS = 10 * 60 * 1000;

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** 비밀값과 돌아온 뒤 갈 곳을 적어 두고, 서버에 보낼 것을 돌려준다 */
async function prepareReturn(from) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const pending = JSON.stringify({ verifier, from, at: Date.now() });
  sessionStorage.setItem(PENDING_KEY, pending);
  localStorage.setItem(PENDING_KEY, pending);
  return { challenge: base64url(new Uint8Array(digest)), return: `${window.location.origin}${HOME}/auth` };
}

async function go(provider, from, more) {
  const ask = { ...(await prepareReturn(from)), lang: lang(), ...more };
  window.location.assign(`${serverUrl}/api/formation-auth/${provider}/start?${new URLSearchParams(ask)}`);
}

/** 고른 회사(구글 · 카카오 · Apple)로 로그인하러 간다. hasLeft(): 서버를 기다리는 사이 화면을 떠났는지 (그러면 가지 않는다) */
export async function goSignIn(provider, hasLeft, from = HOME) {
  // 쉬던 서버가 깨어나는 동안 빈 화면이 보이지 않게, 깨운 뒤에 옮겨 간다
  await axios.get(`${serverUrl}/api/formation-auth/ready`);
  if (!hasLeft()) await go(provider, from);
}

/** 다른 회사로 로그인해 지금 계정에 연결하러 간다. hasLeft 는 goSignIn 과 같다 */
export async function goConnect(provider, hasLeft) {
  // 서버를 깨우는 일이기도 하다. 로그인이 풀렸으면 떠나기 전에 안다
  await refreshAccount();
  if (!hasLeft()) await go(provider, CONNECTIONS, { connect: account._id });
}

/**
 * 떠나기 전에 적어 둔 것을 꺼낸다. 이 탭이 떠난 탭이 아니면(mine: false) 이 브라우저에서 방금 떠난 것을 준다:
 * 안드로이드 크롬은 로그인을 마친 화면을 보던 탭이 아니라 폰에 설치해 둔 웹앱의 창에서 열기도 한다
 */
function takePending() {
  const mine = sessionStorage.getItem(PENDING_KEY);
  const pending = mine ?? localStorage.getItem(PENDING_KEY);
  for (const store of [sessionStorage, localStorage]) if (store.getItem(PENDING_KEY) === pending) store.removeItem(PENDING_KEY);
  const saved = JSON.parse(pending || "{}");
  return Date.now() - saved.at < PENDING_MS ? { ...saved, mine: mine !== null } : {};
}

/** 받아 온 표로 지금 계정에 연결한다. 그 로그인으로 쓰던 계정이 따로 있으면 askMerge 로 합칠지 먼저 묻는다 */
async function connectProvider(ticket, verifier, askMerge) {
  const send = async (merge) => {
    const { data } = await apiClient.post("/api/formation-auth/me/providers", { ticket, verifier, merge });
    setAccount(data.account);
  };
  try {
    await send(false);
  } catch (error) {
    const { other, message } = error.response?.data ?? {};
    if (!other) throw error;
    if (await askMerge({ ...other, message })) await send(true);
  }
}

/**
 * 돌아와서 로그인이나 연결을 마친다 → { to: 갈 곳, error?: 보여 줄 말 }. 연결하러 갔다가 안 됐으면 connect 가 빈 글자다.
 * askMerge({ count, linked, message }): 그 계정의 대형 수 · 동아리 연동 · 서버의 말 → 합칠지
 */
export async function finishReturn({ ticket, connect, error }, askMerge) {
  const failText = connect === undefined ? t("로그인하지 못했어요.") : t("연결하지 못했어요.");
  const { verifier, from = HOME, mine } = takePending();
  // 떠난 적이 없다: 이미 쓴 주소를 다시 열었거나 남이 보낸 주소다
  if (!verifier) return { to: from, ...(account ? {} : { error: t("로그인을 마치지 못했어요. 다시 해 주세요.") }) };
  // 주소에 적힌 말은 떠난 탭에서만 보여 준다. 다른 창에서는 남이 적은 말일 수 있다
  if (error) return { to: from, error: mine && inOurWords(error) ? error : failText };
  try {
    if (ticket) startSession((await post("/exchange", { ticket, verifier })).data);
    if (connect) await connectProvider(connect, verifier, askMerge);
    return { to: from };
  } catch (failure) {
    dropOtherWords(failure);
    return { to: from, error: failure.response?.data?.message ?? failText };
  }
}

/* ───────── 계정 ───────── */

/** 이름 · 로그인 방법 · 연동을 새로 받는다: 앱이나 동아리방 마이페이지에서 바꿨을 수 있다. 다른 계정에 합쳤으면 그 계정이 온다 */
export async function refreshAccount() {
  const mine = turn;
  const { data } = await apiClient.get("/api/formation-auth/me");
  if (mine === turn) setAccount(data.account);
}

/** 로그인 회사 하나를 뗀다. 다른 기기는 로그아웃된다 */
export async function disconnectProvider(provider) {
  const { data } = await apiClient.delete(`/api/formation-auth/me/providers/${provider}`);
  setAccount(data.account);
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
