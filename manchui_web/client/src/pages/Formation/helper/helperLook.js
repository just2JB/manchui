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

/** 고른 모습. 브라우저에 몇 번째인지로 남으니 새 것은 뒤에 더한다 */
export function useHelperLook() {
  const [color, setColor] = useHelperSetting(HELPER.color);
  const [figureAt, setFigure] = useHelperSetting(HELPER.figure);
  const [ringAt, setRing] = useHelperSetting(HELPER.ring);
  const { key: figure, look: own } = HELPER_FIGURES[figureAt];
  return { color, setColor, figureAt, setFigure, ringAt, setRing, ink: HELPER_COLORS[color][0], figure, own, look: HELPER_RINGS[ringAt].look ?? own };
}
