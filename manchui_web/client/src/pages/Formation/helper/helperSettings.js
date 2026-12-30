import { useCallback, useSyncExternalStore } from "react";

/* 도우미 설정. 여러 곳(앉은 자리 · 날아가는 모습 · 설정 화면)이 같은 값을 함께 보므로, 바뀌면 모두 다시 그린다 */

/** 0 ~ n-1 */
const under = (n) => (raw) => (String(raw).trim() && Number.isInteger(Number(raw)) && raw >= 0 && raw < n ? Number(raw) : null);
/** 0 ~ n-1 가운데 하나를 브라우저에 적어 두는 설정 */
export const numberSetting = (key, fallback, n) => ({ key, fallback, clean: under(n) });

/* localStorage 를 못 쓰는 환경(사생활 보호 모드 등)에서도 화면은 그대로 동작한다 */
function readSetting({ key, fallback, clean }) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : (clean(raw) ?? fallback);
  } catch {
    return fallback;
  }
}
function writeSetting({ key }, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // 저장 못 해도 이번 화면에서는 그대로 쓴다
  }
}

const values = new Map();
const listeners = new Set();
const subscribe = (tell) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

export function helperSetting(one) {
  if (!values.has(one.key)) values.set(one.key, readSetting(one));
  return values.get(one.key);
}
export function setHelperSetting(one, raw) {
  const value = one.clean(raw);
  if (value == null || value === helperSetting(one)) return;
  values.set(one.key, value);
  writeSetting(one, value);
  listeners.forEach((tell) => tell());
}
/** [값, 바꾸기] */
export function useHelperSetting(one) {
  const read = () => helperSetting(one);
  return [useSyncExternalStore(subscribe, read, read), useCallback((value) => setHelperSetting(one, value), [one])];
}
