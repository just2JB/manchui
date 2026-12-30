/*
 * 화면의 글. 동아리방은 한국어뿐이다. (말을 고르는 것은 대형 웹에 있고, 거기와 같은 방법으로 적는다)
 *   t("{n}명", { n: 3 })   { } 에 값을 넣는다
 *   k("기기")               모듈을 읽을 때 적어 두고, 보일 때 t() 로 푼다
 */

/** @typedef {{ readonly words: string }} Words k() 로 적어 둔 글. t() 로 풀어야 글자가 된다 */

/** @param {string} text @returns {Words} */
export const k = (text) => /** @type {any} */ (text);

/** @param {string | Words} text @param {Record<string, string | number>} [params] @returns {string} */
export const t = (text, params) => String(text).replace(/\{(\w+)\}/g, (all, name) => (params ? String(params[name] ?? "") : all));
