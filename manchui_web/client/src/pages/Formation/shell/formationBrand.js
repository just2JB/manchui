/** 서비스 이름 (메뉴 · 계정 연동 · 링크 미리보기) */
export const SERVICE_NAME = "FormPlay";

/** 표시: 여섯 사람이 세 줄(3 · 2 · 1)로 서서 재생 표시(▶)가 된 대형. 앱 아이콘과 같은 그림 (36 × 36) */
export const MARK_DOTS = [
  [12.1, 9], [12.1, 18], [12.1, 27],
  [19.9, 13.5], [19.9, 22.5],
];
/** 맨 앞 한 사람 */
export const MARK_FRONT = [27.7, 18];
export const MARK_R = 3.8;
export const FRONT_COLOR = "#ff655c";

const dot = ([x, y], fill) => `<circle cx="${x}" cy="${y}" r="${MARK_R}" fill="${fill}"/>`;

/** 예전에 나눈 /formation 링크의 파비콘 (seo/seoPages.js) */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="#18181a"/>${MARK_DOTS.map(
  (at) => dot(at, "#f2f2f3"),
).join("")}${dot(MARK_FRONT, FRONT_COLOR)}</svg>`;
