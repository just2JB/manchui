import { springAt, springFrames, springTime } from "./spring.js";

/*
 * 떡처럼 늘어나며 자리를 옮기는 표시 (앱 useGum.ts · Gum.tsx 와 같다). 그림은 components/Gum.
 * 자리 = { start, end }: 옮겨 가는 방향으로 두 끝의 위치 (px)
 */

/** 가는 쪽 끝이 먼저 나가고, 뒤쪽 끝은 잠깐(초) 붙어 있다가 딸려 온다 */
const LEAD = { hz: 2.4, over: 0.05 };
const TAIL_HZ = 2.6;
const STUCK = 0.09;

/** 늘이고 줄여 쓸 몸통의 원래 길이, 허리를 파내는 그림이 바깥으로 넘치는 만큼(%) (Gum.css 와 같다) */
const BODY = 160;
const SPILL = 20;

const clamp = (n) => Math.min(1, Math.max(0, n));
/** x 가 from 에서 to 로 가는 동안 a 에서 b 로 */
const blend = (x, from, to, a, b) => a + (b - a) * clamp((x - from) / (to - from));

/**
 * from 에서 to 로 옮겨 가는 움직임. squeeze: 멈출 때 찌그러지는 길이, walls: 넘어가지 못하는 양 끝 { start, end }.
 * at(t): t 초 뒤의 두 끝과, 늘어나지 않았다면 그때 되었을 길이(rest)
 */
export function stretch(from, to, squeeze, walls = { start: -Infinity, end: Infinity }) {
  const forward = to.start > from.start;
  const far = forward ? to.start - from.start : from.end - to.end;
  // 멀리 갈수록 많이 지나치면 찌그러지다 못해 뒤집힌다: 지나치는 길이를 늘 같게
  const tail = { hz: TAIL_HZ, over: Math.min(0.3, squeeze / Math.max(1, far)) };
  const [was, will] = [from.rest ?? from.end - from.start, to.end - to.start];
  return {
    seconds: Math.max(springTime(LEAD), STUCK + springTime(tail)),
    at(t) {
      const front = springAt(t, LEAD);
      const back = springAt(t - STUCK, tail);
      const [s, e] = forward ? [back, front] : [front, back];
      return {
        start: Math.max(walls.start, from.start + (to.start - from.start) * s),
        end: Math.min(walls.end, from.end + (to.end - from.end) * e),
        rest: was + (will - was) * clamp(front),
      };
    },
  };
}

/** 두 끝이 거기 있을 때 조각마다의 모양. 늘어나면 얇아지며 허리가 파이고, 찌그러지면 두꺼워진다 */
export function gumLook({ start, end, rest = end - start }, { thick, corner }) {
  const long = end - start;
  const cap = corner * 2;
  const reach = Math.max(0, long - cap) / 2;
  const body = (reach * 2) / BODY;
  const waist = blend(long, rest + thick / 4, rest + thick * 2.8, 0, 0.62);
  const hang = ((thick / 2) * (100 - SPILL) * (1 - waist)) / 200;
  const fat = long < rest ? blend(long, rest / 2, rest, 1.2, 1) : blend(long, rest, rest + thick * 3.5, 1, 0.72);
  return {
    whole: `translateX(${(start + end) / 2}px) scale(${blend(long, cap / 2, cap, 0.5, 1)}, ${fat})`,
    head: `translateX(${-reach}px)`,
    tail: `translateX(${reach}px)`,
    body: `scaleX(${body})`,
    top: `translateY(${-hang}px) scale(${body}, ${waist})`,
    bottom: `translateY(${hang}px) scale(${body}, ${waist})`,
  };
}

/** components/Gum 으로 그린 표시(root)를 옮기는 손잡이. shape: { thick: 두께, corner: 모서리 } */
export function createGum(root) {
  const parts = [...root.querySelectorAll("[data-part]")];
  let spot = null;
  let run = null; // 움직이는 중이면 { motion, moves }

  /** 움직이지 않고 놓는다 */
  const place = (to, shape) => {
    run?.moves.forEach((move) => move.cancel());
    run = null;
    spot = to;
    root.style.setProperty("--thick", `${shape.thick}px`);
    root.style.setProperty("--corner", `${shape.corner}px`);
    const look = gumLook(to, shape);
    for (const part of parts) part.style.transform = look[part.dataset.part];
  };
  /** 지금 있는 자리에서 떡처럼 늘어나며 옮긴다. 움직이는 중이었으면 거기서부터 */
  const move = (to, shape, squeeze, walls) => {
    const from = run ? run.motion.at(run.moves[0].currentTime / 1000) : spot;
    place(to, shape);
    if (!from || !root.animate) return;
    const motion = stretch(from, to, squeeze, walls);
    const looks = springFrames(motion.seconds, (t) => gumLook(motion.at(t), shape), gumLook(to, shape));
    const moves = parts.map((part) =>
      part.animate(looks.map((look) => ({ transform: look[part.dataset.part] })), motion.seconds * 1000),
    );
    const mine = { motion, moves };
    run = mine;
    moves[0].onfinish = () => {
      if (run === mine) run = null;
    };
  };
  return { root, place, move };
}
