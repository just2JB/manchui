/** @param {number} ms @param {number} from @param {number} to 0 ~ 1 */
function part(ms, from, to) {
  const p = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return p * p * (3 - 2 * p);
}

export const TAP_MS = 1900;
/** 버튼을 한 번 누르는 손: [나타난 정도, 눌린 정도, 간 만큼, 꾹 누른 정도] (모두 0 ~ 1) @param {number} ms */
export function tapHand(ms) {
  return [part(ms, 100, 350) * (1 - part(ms, 1450, 1700)), part(ms, 600, 740) * (1 - part(ms, 900, 1040)), part(ms, 250, 600), part(ms, 740, 1250)];
}
