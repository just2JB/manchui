import { k } from "../../ClubRoom/Team/Formation/model/i18n";
import { useHelperSetting } from "./helperSettings";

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
 * 고를 수 있는 모습과, 고른 것을 적어 두는 설정 (ClubRoom/helper/clubLooks.js).
 * 브라우저에 몇 번째인지로 남으니 새 것은 뒤에 더한다
 * @typedef {{ figures: { key: string, name: string, look: string, ink: string }[], figure: object, ring: object }} Looks
 *   ink: 캐릭터의 색 · look: 테두리가 "맞춤"일 때 함께 쓰는 테두리 (ringArt.js 의 RingLook)
 */

/** 고른 모습 @param {Looks} looks */
export function useHelperLook({ figures, figure, ring }) {
  const [figureAt, setFigure] = useHelperSetting(figure);
  const [ringAt, setRing] = useHelperSetting(ring);
  const now = figures[figureAt];
  return { figureAt, setFigure, ringAt, setRing, figures, ink: now.ink, figure: now.key, own: now.look, look: HELPER_RINGS[ringAt].look ?? now.look };
}
