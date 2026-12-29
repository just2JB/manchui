import { createContext, useContext } from "react";

/**
 * 도우미의 꾸러미: 서비스마다 다른 것. 대형 서비스는 formationPack.js, 동아리방은 ClubRoom/helper/clubPack.js 에 있다.
 *
 * @typedef {import("../../ClubRoom/Team/Formation/model/i18n").Words} Words
 * @typedef {{ id: string, name: Words, say: Words, end?: Words, path: string[], words: string, place?: string, clip?: string, names?: Record<string, Words>, from?: string, fromName?: Words, needs?: { spot: string, why: Words } }} Topic
 *   path: 그 버튼까지 거치는 자리 · say: 짧은 설명 · end: 마지막 버튼에서 보일 말 (없으면 say) · words: 비슷한 말 · names: 꾸러미의 spots 에 없는 자리의 이름
 *   from: 먼저 열 화면의 주소. 그 화면이 열린 다음부터 길을 찾는다 · fromName: 그 화면의 이름
 * @typedef {{ all: Record<string, import("./clipKit").Clip>, ids: string[], tries: Record<string, string>, seen: object, bit: (id: string) => number }} PackClips
 *   tries: 영상의 동작을 직접 해 볼 기능의 id · seen: 본 영상을 적어 두는 설정 · bit: 그 설정에서 이 영상의 자리
 * @typedef {{
 *   spots: Record<string, Words>, how: Partial<Record<string, Words>>, topics: Topic[], tips: Topic[],
 *   find: (question: string, read?: (words: Words) => string) => { sure: boolean, topics: Topic[] },
 *   suggest: (text: string, read?: (words: Words) => string, max?: number) => Topic[],
 *   useWhyNot: () => (topic: Topic) => Words | null, useFit?: () => (topic: Topic) => Topic, useInstead?: () => (topic: Topic) => Topic | null,
 *   clips: PackClips, looks?: import("./helperLook").Looks, wide?: string, className?: string,
 *   Now?: import("react").ComponentType, answers?: Record<string, import("react").ComponentType<{ topic: Topic }>>,
 * }} Pack
 *   spots: 자리의 이름 · how: 이름만으로 할 일을 알기 어려운 자리의 설명 · tips: 아직 치지 않았을 때 보일 것 · useWhyNot: 지금 할 수 없는 까닭
 *   useFit: 안내하기 전에 길을 지금 사정에 맞춘다 (팀이 여럿일 때 되는 팀으로) · useInstead: 찾은 것을 할 수 없을 때 대신 권할 것
 *   looks: 고를 수 있는 모습 (없으면 대형 서비스의 것) · wide: 물어보는 창을 넓은 화면처럼 놓을 크기 · Now: 물어보는 창의 맨 위에 늘 보일 것 · answers: 기능 한 줄 대신 보일 답 (id 마다)
 */

export const PackContext = createContext(/** @type {Pack | null} */ (null));
/** @returns {Pack} */
export const usePack = () => /** @type {Pack} */ (useContext(PackContext));
const same = (topic) => topic;
/** 맞출 것이 없는 서비스의 useFit */
export const useSame = () => same;
const none = () => null;
/** 대신 권할 것이 없는 서비스의 useInstead */
export const useNone = () => none;

/**
 * 버튼을 가리키는 쪽(helper.js · spots.js)이 따르는 규칙. 이름은 모두 data-spot 의 이름이다.
 * @typedef {{ first: Set<string>, pass: Set<string>, menu: Set<string>, stay: Set<string>, page: boolean }} Rules
 *   first: 여럿이면 앞의 것을 가리킨다 · pass: 화면에 있을 때만 거친다 · menu: 어느 화면에나 떠 있다
 *   stay: 여러 번 누르는 자리라 다 고를 때까지 머문다 · page: 위아래로 긴 화면이다. 끌어서 넘기는 것은 누른 것으로 보지 않는다
 */

/** 대형 서비스의 규칙. 대형은 편집 모드로 열려서 편집으로 바꿀 일이 없다 @type {Rules} */
const FORMATION = {
  first: new Set(["doc", "team-doc", "doc-more", "mine-more", "team-more", "dancer-row"]),
  pass: new Set(["to-edit"]),
  menu: new Set(),
  stay: new Set(),
  page: false,
};
/** 지금 서비스의 규칙. 그리는 쪽(HelperLive)은 나중에 받으므로 HelperHost 가 먼저 정한다 */
export let rules = FORMATION;
/** @param {Rules} [next] */
export function setRules(next = FORMATION) {
  rules = next;
  return () => {
    rules = FORMATION;
  };
}
