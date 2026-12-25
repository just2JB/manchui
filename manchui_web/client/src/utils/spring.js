/**
 * 용수철 { hz, over } (앱 lib/motion/spring.ts 와 같다).
 * hz: 1초에 출렁이는 횟수, over: 처음 지나치는 만큼 (움직인 거리의 0~1)
 */

/** 거리의 이만큼만 남으면 멈춘 것으로 본다 */
const REST = 0.003;

/** 1초에 잦아드는 빠르기. 반 번 출렁인 자리가 처음 지나친 꼭대기다 */
const fadeOf = ({ hz, over }) => -2 * hz * Math.log(over);

/** 0 에서 놓은 용수철이 t 초 뒤에 있는 자리. 1 에 선다 */
export function springAt(t, spring) {
  if (t <= 0) return 0;
  const turn = 2 * Math.PI * spring.hz;
  const fade = fadeOf(spring);
  return 1 - Math.exp(-fade * t) * (Math.cos(turn * t) + (fade / turn) * Math.sin(turn * t));
}

/** 다 잦아들 때까지 걸리는 초 */
export const springTime = (spring) => -Math.log(REST) / fadeOf(spring);

const FPS = 60;

/**
 * Element.animate 에 넣을 모습들. at(t): t 초의 모습, rest: 다 멈춘 모습.
 * 모습을 미리 다 만들어 두면 브라우저가 혼자 움직여서, 다음 화면을 그리느라 바쁜 동안에도 끊기지 않는다.
 */
export function springFrames(seconds, at, rest) {
  const count = Math.ceil(seconds * FPS);
  return Array.from({ length: count + 1 }, (_, i) => (i < count ? at((i * seconds) / count) : rest));
}
