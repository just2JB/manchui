import { lazy } from "react";

/** 마지막으로 저절로 새로 고친 때 (ms). 이 탭에만 남는다 */
export const RELOADED_AT_KEY = "manchui.pageReloadedAt";
/** 이 안에 또 실패하면 새로 받아도 안 되는 것이라, 되풀이하지 않고 오류 화면을 보여 준다 */
export const RELOAD_GAP_MS = 60 * 1000;

/** 화면 코드를 못 받음. autoReload: 오류 화면(RouteError) 대신 바로 새로 고쳐도 되는지 */
export class PageLoadError extends Error {
  constructor(cause, autoReload) {
    super("화면 코드를 불러오지 못했습니다.", { cause });
    this.autoReload = autoReload;
  }
}

/** 저장 안 된 작업이 있는지: 창을 닫을 때 막는 화면(대형 편집기 · 공지 정리)에 같은 방법으로 묻는다 */
const hasUnsavedWork = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

/** 저절로 새로 고쳐도 되는지 확인하고 그 시각을 적는다. 새로 고치기 직전에 한 번만 부른다 */
export function claimReload(now = Date.now()) {
  try {
    const last = Number(window.sessionStorage.getItem(RELOADED_AT_KEY)) || 0;
    if (Math.abs(now - last) < RELOAD_GAP_MS) return false;
    window.sessionStorage.setItem(RELOADED_AT_KEY, String(now));
    return true;
  } catch {
    return false; // 적어 둘 수 없으면 끝없이 새로 고칠 수 있다
  }
}

/**
 * 나눠 둔 코드를 받는다: 화면 · 부품 · 낱말표.
 * 새로 배포하면 열려 있던 창이 아는 옛 코드 파일은 사라진다. 그때는 새로 고치면 풀리므로 한 번은 저절로 새로 고친다.
 * 연결이 끊겼거나 저장 안 된 작업이 있으면 저절로 새로 고치지 않는다 (편집기는 화면이 바뀔 때 마저 저장한다).
 * 레이아웃과 페이지가 함께 실패하면 둘 다 여기로 오므로, 새로 고침 기록(claimReload)은 RouteError 가 한 번만 한다.
 */
export async function loadCode(load) {
  try {
    return await load();
  } catch (cause) {
    throw new PageLoadError(cause, navigator.onLine !== false && !hasUnsavedWork());
  }
}

/** 라우터의 lazy 로 화면 코드를 받는다 */
export const lazyPage = (load) => async () => ({ Component: (await loadCode(load)).default });

/** 화면 안에서 나눠 받는 부품 (React.lazy). 못 받으면 페이지와 같게 다룬다 */
export const lazyPart = (load) => lazy(async () => ({ default: (await lazyPage(load)()).Component }));
