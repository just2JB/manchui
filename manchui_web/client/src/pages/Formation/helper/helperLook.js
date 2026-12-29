import { k } from "../../ClubRoom/Team/Formation/model/i18n";
import { HELPER, useHelperSetting } from "./helperSettings";

/** @type {[string, import("../../ClubRoom/Team/Formation/model/i18n").Words][]} */
export const HELPER_COLORS = [
  ["#ff655c", k("산호색")],
  ["#ffa64d", k("귤색")],
  ["#ffd23f", k("노란색")],
  ["#6fdc9c", k("민트색")],
  ["#5cc3ff", k("하늘색")],
  ["#b49bff", k("보라색")],
  ["#ff8fc4", k("분홍색")],
];

/** look: 테두리가 "맞춤"일 때 함께 쓰는 테두리 (goo.js 의 GooLook) */
export const HELPER_FIGURES = [
  { key: "pudding", name: k("푸딩"), look: "smooth" },
  { key: "phones", name: k("헤드폰 쓴 푸딩"), look: "smooth" },
  { key: "bottle", name: k("물병"), look: "wave" },
  { key: "shoe", name: k("연습화"), look: "stitch" },
  { key: "speaker", name: k("스피커"), look: "echo" },
  { key: "tape", name: k("바닥 테이프"), look: "tape" },
  { key: "mirror", name: k("거울"), look: "bulbs" },
];

/** 버튼을 감싸는 테두리. null 은 캐릭터에 맞춘다 */
export const HELPER_RINGS = [
  { look: null, name: k("캐릭터에 맞춤") },
  { look: "smooth", name: k("매끈하게") },
  { look: "wave", name: k("물결") },
  { look: "echo", name: k("울림") },
  { look: "tape", name: k("테이프") },
  { look: "stitch", name: k("박음질") },
  { look: "bulbs", name: k("전구") },
];

/**
 * 서비스마다 고를 수 있는 모습과, 고른 것을 적어 두는 설정. 동아리방은 ClubRoom/helper/clubLooks.js 에 있다.
 * 브라우저에 몇 번째인지로 남으니 새 것은 뒤에 더한다
 * @typedef {{ figures: { key: string, name: string, look: string, ink?: string }[], figure: object, ring: object, color?: object }} Looks
 *   ink: 캐릭터에 정해진 색 · color: 색을 따로 고르는 서비스에만 있다
 * @type {Looks}
 */
const FORMATION_LOOKS = { figures: HELPER_FIGURES, figure: HELPER.figure, ring: HELPER.ring, color: HELPER.color };

/** 고른 모습 @param {Looks} [looks] */
export function useHelperLook(looks = FORMATION_LOOKS) {
  const { figures } = looks;
  const [color, setColor] = useHelperSetting(looks.color ?? HELPER.color);
  const [figureAt, setFigure] = useHelperSetting(looks.figure);
  const [ringAt, setRing] = useHelperSetting(looks.ring);
  const now = figures[figureAt];
  const inkOf = (one) => one.ink ?? HELPER_COLORS[color][0];
  const picked = { color, setColor, figureAt, setFigure, ringAt, setRing };
  return { ...picked, figures, colored: looks.color != null, inkOf, ink: inkOf(now), figure: now.key, own: now.look, look: HELPER_RINGS[ringAt].look ?? now.look };
}
