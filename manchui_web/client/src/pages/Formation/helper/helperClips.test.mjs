/** 사용법 영상의 그림 단위 테스트 (Node 기본 테스트 도구). 실행: npm test */
import { describe } from "node:test";
import { checkClips } from "./clipCheck.mjs";
import { CLIP_ORDER, clipBit } from "./clipSeen.js";
import { CLIPS, CLIP_IDS } from "./helperClips.js";

// 재생 위치(구간 반복)는 되돌아가는 것이라 뺀다
describe("사용법 영상", () => checkClips(CLIPS, { ids: CLIP_IDS, order: CLIP_ORDER, bit: clipBit, jumps: ["loop"] }));
