/**
 * 로그인 유지 설정과, 로그아웃을 서버에 못 알린 기록.
 * 저장소를 못 쓰는 브라우저에서는 로그인 유지를 고른 것으로 본다.
 */
const KEEP_KEY = "manchui.keepLogin";
const PENDING_LOGOUT_KEY = "manchui.pendingLogout";

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* 저장 공간이 없으면 이번 화면에서만 */
  }
}

/** 마지막으로 고른 값. 처음이면 켜져 있다 */
export function getKeepLogin() {
  return read(KEEP_KEY) !== "0";
}

export function setKeepLogin(keep) {
  write(KEEP_KEY, keep ? "1" : "0");
}

/** 로그아웃 요청이 서버에 닿지 않았으면 적어 두고, 다음에 열 때 먼저 로그아웃한다 */
export function hasPendingLogout() {
  return read(PENDING_LOGOUT_KEY) === "1";
}

export function setPendingLogout(pending) {
  write(PENDING_LOGOUT_KEY, pending ? "1" : null);
}
