import { TAPE_R } from "./goo";

/** 덧그리는 선의 굵기 · 색 (없으면 젤리 색) · 짙기 @type {Partial<Record<string, { width: number, color?: string, opacity?: number }>>} */
export const TRIM = {
  echo: { width: 2, opacity: 0.5 },
  stitch: { width: 2, color: "#ffffff" },
  bulbs: { width: 6, color: "#fff1c9" },
};
/** 이 모습으로 감쌀 테두리 */
export const boxFor = (box, look) => (look === "tape" ? { ...box, r: Math.min(box.r, TAPE_R) } : box);
