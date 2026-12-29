import cap from "./models/cap.bin?url";
import coat from "./models/coat.bin?url";
import firework from "./models/firework.bin?url";
import glasses from "./models/glasses.bin?url";
import handset from "./models/handset.bin?url";
import logoLong from "./models/logo-long.bin?url";
import logoShort from "./models/logo-short.bin?url";
import notFound from "./models/not-found.bin?url";
import phone from "./models/phone.bin?url";
import question from "./models/question.bin?url";
import slogan from "./models/slogan.bin?url";
import speaker from "./models/speaker.bin?url";
import tee from "./models/tee.bin?url";

/**
 * 기울여 놓은 조각을 기운 채로 썰지 않고 수평으로 썬다: 결이 화면에서 가로로 고르게 놓여, 내려다보이는 윗면도 비지 않는다.
 * turn(three 의 YXZ 순서)을 거꾸로 돌린 위쪽이 그 조각의 grain 이 된다
 */
const level = (part) => {
  const [x, , z] = part.turn.map((d) => (d * Math.PI) / 180);
  return { ...part, grain: [Math.cos(x) * Math.sin(z), Math.cos(x) * Math.cos(z), -Math.sin(x)] };
};

/**
 * 페이지마다 입자 링 가운데에 떠 있는 사물. act 로 시작하면 홈의 빈자리(ActivityModel)에 놓이는 것
 * - parts: 따로 떠다니는 조각 (최대 4). at 자리 · turn 끄덕/좌우/기울임(도) · size 크기
 *   grain 썰어 내는 방향 (기본은 위아래, null 이면 썰지 않는다) · wire 모델에 따로 담긴 줄도 그린다
 *   cord 그 줄의 색 (points.js 의 CORDS: "grain" 몸통의 결처럼 · "ember" 먹빛과 빨강이 번갈아 · "fade" 끝으로 갈수록 짙은 빨강, 없으면 모델의 색)
 * - turn · sway: 전체 각도와 좌우로 천천히 도는 폭(도), size 크기 (phone: 세로 화면에서 곱하는 값)
 * - ring: 둘레를 도는 궤도의 크기 (기본 1, 0 이면 궤도가 없다)
 * - bend: 링을 따라 휘어 물결치는 얇은 로고 (dense: 윤곽이 짧아 점이 적을 때 몇 배로 촘촘히 놓을지. 점을 덜 그리는 폰에서 선이 끊기지 않게), next: 잠시 뒤 바뀔 다음 사물
 */
export const THINGS = {
  join: {
    parts: [{ url: logoLong }],
    turn: [0, 11, 7], sway: 12, size: 1.14, phone: 0.72, bend: true, next: "join2",
  },
  join2: {
    parts: [{ url: logoShort }],
    turn: [0, 11, 7], sway: 12, size: 1.14, phone: 0.72, bend: true, next: "join",
  },
  contact: {
    parts: [{ url: handset, at: [0.02, -0.1, 0], size: 4.4, wire: true, cord: "grain" }],
    turn: [-24, 10, 14], sway: 8, size: 0.92, phone: 0.84,
  },
  // 없는 주소: 로고처럼 테두리만 있는 숫자 404
  notFound: {
    parts: [{ url: notFound }],
    turn: [0, 11, 7], sway: 12, size: 1.1, phone: 0.72, bend: true, dense: 14,
  },
  // 파는 상품: 후드 돕바 · 오버핏 티셔츠 · 모자 · 슬로건
  goods: {
    parts: [
      { url: coat, at: [-0.17, 0.35, 0], turn: [4, 4, -6], size: 1.1 },
      level({ url: tee, at: [0.72, -0.06, 0.1], turn: [22, 10, 8], size: 0.98 }), // 목 트임으로 보이는 안쪽은 tee.bin 에서 회색 천(마감 0)으로 바꿔 두었다
      { url: cap, at: [-0.55, -0.42, 0.34], turn: [-14, -62, -4], size: 2.05 },
      { url: slogan, at: [0.3, -0.74, 0.1], turn: [0, 0, 8], size: 1.4, grain: null, wire: true },
    ],
    turn: [0, 4, 0], sway: 9, size: 1.0, phone: 0.69, ring: 1.16,
  },
  // 주요 활동: 챌린지 · 팝업 클래스 · 축제 · 외부 공연 · 친목
  actChallenge: { parts: [{ url: phone, grain: null, wire: true, size: 1.04 }], turn: [-30, 6, 9], sway: 14, size: 1, ring: 0.56 },
  actClass: { parts: [{ url: speaker, at: [0, 0.02, 0], wire: true, size: 0.98 }], turn: [-24, 10, -4], sway: 12, size: 1, ring: 0.58 },
  actFestival: { parts: [{ url: firework, at: [0, 0.06, 0], grain: null, wire: true, size: 0.9 }], turn: [0, 0, 0], sway: 16, size: 1, ring: 0.58 },
  actShow: { parts: [{ url: cap, turn: [-6, 50, -12], size: 3.4 }], turn: [0, 6, 0], sway: 14, size: 1, ring: 0.58 },
  actParty: { parts: [{ url: glasses, at: [0, -0.06, 0], wire: true, size: 1.06 }], turn: [-12, 24, 0], sway: 10, size: 1, ring: 0.58 },
  // 자주 묻는 질문
  actAsk: { parts: [{ url: question, size: 0.94, grain: [-0.16, 0.95, 0.26] }], turn: [-22, -4, -8], sway: 16, size: 1.06, ring: 0 },
};
