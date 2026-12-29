/** 본 사용법 영상은 몇 번째인지를 두 배씩 더해 적어 둔다. helperClips.js 의 CLIP_IDS 와 같은 순서 (helperClips.test.mjs) */
export const CLIP_ORDER = ["select", "pose", "curve", "card", "loop"];
export const clipBit = (id) => 2 ** CLIP_ORDER.indexOf(id);
