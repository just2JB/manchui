/**
 * 따로 떼어 낸 대형 웹으로 보내기 (저장소 formation_web).
 * 주소는 VITE_FORMATION_URL 에 적는다. 비어 있으면 대형은 이 사이트의 /formation 에 있다.
 */
export const FORMATION_SITE = (import.meta.env?.VITE_FORMATION_URL ?? "").trim().replace(/\/$/, "");

/** 로그인하지 않아도 보는 화면 */
const OPEN = /^\/(about|privacy|terms|delete-account)\/?$/;
/** 이제 새 웹에만 있는 로그인 화면. 처음 화면으로 보낸다 */
const SIGN_IN = /^\/(login|auth)\/?$/;

/**
 * /formation 아래의 주소를 새 웹의 주소로 바꾼다.
 * state: 대형을 연 화면이 함께 보낸 것 { back: 편집기에서 뒤로 가면 돌아올 곳, isNew: 방금 만든 대형 } · theme: 동아리방의 밝기
 * @returns {{ url: string, enterUrl: ((ticket: string) => string) | null }}
 *   url 그대로 여는 주소 · enterUrl 동아리방의 로그인으로 들어가는 주소. 로그인이 필요 없는 화면이면 null
 */
export function movedTo({ pathname, search, state }, theme, site = FORMATION_SITE) {
  const path = pathname.replace(/^\/formation(?=\/|$)/, "") || "/";
  if (OPEN.test(path)) return { url: site + path + search, enterUrl: null };
  const to = SIGN_IN.test(path) ? "/" : path + search;
  const ask = new URLSearchParams({ to, theme });
  if (/^\/club(\/|$)/.test(state?.back)) ask.set("back", state.back);
  if (state?.isNew) ask.set("new", "1");
  // 표는 서버 기록에 남지 않게 # 뒤에 둔다
  return { url: site + to, enterUrl: (ticket) => `${site}/enter?${ask}#${new URLSearchParams({ ticket })}` };
}
