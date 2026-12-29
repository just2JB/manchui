import { numberSetting } from "../../Formation/helper/helperSettings";

/* 동아리방 도우미의 설정. 대형 서비스의 것과 따로 둔다 */

export const CLUB_HELPER = {
  /** 켜고 끄기 */
  on: numberSetting("manchui.club.helper", 1, 2),
  /** 캐릭터 (clubLooks.js) · 테두리 (helperLook.js) 의 몇 번째인지 */
  figure: numberSetting("manchui.club.helperFigure", 0, 3),
  ring: numberSetting("manchui.club.helperRing", 0, 7),
  /** 어디 앉아 있는지 알려 줬는지 */
  met: numberSetting("manchui.club.helperMet", 0, 2),
  /** 본 사용법 영상 (clubClipSeen.js 의 clubClipBit 를 더한 값) */
  clips: numberSetting("manchui.club.helperClips", 0, 256),
};

const TOLD_KEY = "manchui.club.helperTold";
/** 오래된 것부터 잊는다 */
const TOLD_MAX = 40;
/** 먼저 알려 준 것들: 팀마다 한 단계에 한 번만 말을 건다 @returns {string[]} */
function told() {
  try {
    const list = JSON.parse(window.localStorage.getItem(TOLD_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
export const isTold = (key) => told().includes(key);
export function noteTold(key) {
  try {
    window.localStorage.setItem(TOLD_KEY, JSON.stringify([...told().filter((one) => one !== key), key].slice(-TOLD_MAX)));
  } catch {
    // 저장할 수 없으면 다음에 또 알려 준다
  }
}
