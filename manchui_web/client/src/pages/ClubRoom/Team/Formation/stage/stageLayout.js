import { stageShape } from "../model/formationModel";

/** 무대 둘레 여백과 관객 쪽 여백 (m) */
export const PAD = 0.8;
export const AUDIENCE_GAP = 1;

/**
 * 무대를 놓는 방법: 처음에 보이는 범위(base)와, 저장 좌표를 화면 좌표로 바꾸는 법.
 * flipped: 관객을 위쪽에 두고 본다 (180° 돌린 화면) · mirrored: 연습실 거울처럼 좌우만 바꾼다.
 * 저장 좌표는 그대로이고 그릴 때와 누른 점을 읽을 때만 바꾼다 (두 번 바꾸면 제자리라 거꾸로도 같은 함수를 쓴다).
 */
export function stageLayout(stage, flipped = false, mirrored = false) {
  // 무대 아래 공간(앞·뒤·좌·우) · 돌출 무대까지 감싼 범위. 무대 왼쪽 뒤가 (0, 0)이라 음수일 수 있다
  const shape = stageShape(stage);
  const { bounds } = shape;
  const sumX = bounds.x0 + bounds.x1;
  const sumY = bounds.y0 + bounds.y1;
  return {
    shape,
    flipped,
    mirrored,
    /** 같은 모양의 무대를 같은 쪽에서 보고 있는지 견주는 값 */
    key: [bounds.x0, bounds.y0, bounds.x1, bounds.y1, flipped, mirrored].join(),
    /** 무대 한가운데 (자리가 없는 사람을 두는 곳) */
    center: { x: stage.width / 2, y: stage.depth / 2 },
    // 관객 쪽 여백은 관객이 있는 쪽(아래, 뒤집으면 위)에 둔다
    base: {
      x: bounds.x0 - PAD,
      y: bounds.y0 - (flipped ? AUDIENCE_GAP : PAD),
      w: bounds.x1 - bounds.x0 + PAD * 2,
      h: bounds.y1 - bounds.y0 + PAD + AUDIENCE_GAP,
    },
    toView: (p) => {
      if (!flipped && !mirrored) return p;
      const x = flipped ? sumX - p.x : p.x;
      return { x: mirrored ? sumX - x : x, y: flipped ? sumY - p.y : p.y };
    },
    /** 저장 좌표 사각형 → 화면 사각형 */
    rectView: (x, y, w, h) => {
      const r = flipped ? { x: sumX - x - w, y: sumY - y - h, w, h } : { x, y, w, h };
      return mirrored ? { ...r, x: sumX - r.x - w } : r;
    },
    /** 저장 좌표 방향(0 = 관객 쪽) → 화면 방향 단위 벡터 */
    viewDir: (deg) => {
      const a = ((deg || 0) * Math.PI) / 180;
      const x = flipped ? -Math.sin(a) : Math.sin(a);
      return { x: mirrored ? -x : x, y: flipped ? -Math.cos(a) : Math.cos(a) };
    },
  };
}
