/** 동아리방 사용법 영상의 그림 단위 테스트 (Node 기본 테스트 도구). 실행: npm test */
import { describe } from "node:test";
import { checkClips } from "../../Formation/helper/clipCheck.mjs";
import { CLUB_CLIPS, CLUB_CLIP_IDS } from "./clubClips.js";
import { CLUB_CLIP_ORDER, clubClipBit } from "./clubClipSeen.js";

describe("동아리방 사용법 영상", () => checkClips(CLUB_CLIPS, { ids: CLUB_CLIP_IDS, order: CLUB_CLIP_ORDER, bit: clubClipBit }));
