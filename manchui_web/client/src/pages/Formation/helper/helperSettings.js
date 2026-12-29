import { useCallback, useSyncExternalStore } from "react";
import { readSetting, writeSetting } from "../../ClubRoom/Team/Formation/model/editorSettings";

/* 도우미 설정. 여러 곳(앉은 자리 · 날아가는 모습 · 설정 화면)이 같은 값을 함께 보므로, 바뀌면 모두 다시 그린다 */

/** 0 ~ n-1 */
const under = (n) => (raw) => (String(raw).trim() && Number.isInteger(Number(raw)) && raw >= 0 && raw < n ? Number(raw) : null);
/** 0 ~ n-1 가운데 하나를 브라우저에 적어 두는 설정 */
export const numberSetting = (key, fallback, n) => ({ key, fallback, clean: under(n) });
const setting = (name, fallback, n) => numberSetting(`manchui.formation.${name}`, fallback, n);

export const HELPER = {
  /** 켜고 끄기 */
  on: setting("helper", 1, 2),
  /** 색 · 캐릭터 · 테두리: helperLook.js 의 몇 번째인지 */
  color: setting("helperColor", 0, 7),
  figure: setting("helperFigure", 0, 7),
  ring: setting("helperRing", 0, 7),
  /** 첫 연습을 권했는지 */
  met: setting("helperMet", 0, 2),
  /** 본 사용법 영상 (clipSeen.js 의 clipBit 를 더한 값) */
  clips: setting("helperClips", 0, 256),
};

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
export const useHelperOn = () => useHelperSetting(HELPER.on)[0] === 1;
