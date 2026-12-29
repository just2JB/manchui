import React, { memo, useLayoutEffect, useRef } from "react";
import { springTrack } from "../../../../../../utils/spring";
import { DOT, POSE_BOX, POSES } from "./markPoses";

/* 움직임은 앱 opening/OpeningMark.tsx 와 같다 */

const SPRING = { hz: 2.3, over: 0.16 };
/** 다음 대형으로 옮겨 서는 데 쓰는 초 · 그 전에 서 있는 초 · 가까이 갈 사람은 이만큼 늦게 떠나서 모두 함께 선다 */
const STEP_SEC = 0.8;
const HOLD_SEC = 0.14;
const LATE_SEC = 0.06;
const STEPS = POSES.length - 1;
/** 움직이기 시작해서 첫 대형으로 다 선 것으로 보일 때까지 (ms) */
export const FIRST_POSE_MS = 600;

/** 자리를 점의 크기에 견주어 적는다. 그러면 점을 얼마로 그리든 같은 모습이 된다 */
const put = (x, y) => `${(x / DOT) * 100}% ${(y / DOT) * 100}%`;

/** 사람마다, 한 바퀴 도는 동안의 모습들 */
const WAYS = POSES[0].map((_, person) =>
  POSES.slice(1).flatMap((to, step) => {
    const from = POSES[step];
    const far = from.map(([x, y], i) => Math.hypot(to[i][0] - x, to[i][1] - y));
    const wait = HOLD_SEC + LATE_SEC * (1 - far[person] / Math.max(...far));
    const { inputRange, at } = springTrack(SPRING, wait, STEP_SEC);
    const [[x, y], [toX, toY]] = [from[person], to[person]];
    return at.map((p, i) => ({ offset: (step + inputRange[i]) / STEPS, translate: put(x + (toX - x) * p, y + (toY - y) * p) }));
  }),
);

const BOX = { width: `calc(var(--dot) * ${POSE_BOX.w / DOT})`, height: `calc(var(--dot) * ${POSE_BOX.h / DOT})` };

/**
 * 기다리는 표시: 앱 아이콘처럼 ▶ 로 선 여섯 사람이 대형을 바꿔 선다. 멈춰 있으면(still) ▶ 그대로다.
 * 움직임을 미리 다 만들어 브라우저에 맡기므로, 아래에서 편집기를 그리느라 바쁜 동안에도 끊기지 않는다
 */
const OpeningMark = ({ still }) => {
  const mark = useRef(null);
  useLayoutEffect(() => {
    if (still) return undefined;
    const round = { duration: STEPS * STEP_SEC * 1000, iterations: Infinity };
    const runs = [...mark.current.children].map((dot, person) => dot.animate(WAYS[person], round));
    return () => runs.forEach((run) => run.cancel());
  }, [still]);
  return (
    <div className="fmOpening__mark" style={BOX} ref={mark} aria-hidden="true">
      {POSES[0].map(([x, y], person) => (
        <span key={person} style={{ translate: put(x, y) }} />
      ))}
    </div>
  );
};

export default memo(OpeningMark);
