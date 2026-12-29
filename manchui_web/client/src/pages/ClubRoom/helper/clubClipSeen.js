/** 본 사용법 영상은 몇 번째인지를 두 배씩 더해 적어 둔다. clubClips.js 의 CLUB_CLIP_IDS 와 같은 순서 (clubClips.test.mjs) */
export const CLUB_CLIP_ORDER = ["invite", "plan", "paint", "pick"];
export const clubClipBit = (id) => 2 ** CLUB_CLIP_ORDER.indexOf(id);
