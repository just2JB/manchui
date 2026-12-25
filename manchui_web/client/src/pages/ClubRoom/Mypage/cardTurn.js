import { isReducedMotion } from "../../../utils/jelly";

/** 명함이 돌며 화면이 바뀌는 이동에 쓰는 navigate 옵션 (모양: MypageProfileCard.css). 못 하는 브라우저에서는 그냥 옮겨 간다 */
export const cardTurn = () => ({
  viewTransition: typeof document.startViewTransition === "function" && !isReducedMotion(),
});
