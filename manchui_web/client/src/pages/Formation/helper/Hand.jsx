import React, { useCallback } from "react";
import { HAND, HAND_BOX } from "./handArt";
import { useLoop } from "./useLoop";

/** 누르기 전에 손이 떠 있는 거리 */
const HOVER = 7;

/**
 * 손가락으로 눌러 보이는 손. 화면에 놓이기만 하고 누를 수는 없다.
 * moves(ms): [나타난 정도, 눌린 정도, 간 만큼, 꾹 누른 정도] (tapHand.js) · from, to: 손가락 끝이 가는 길
 * loop: useLoop 의 { length, still, wait } · turn: 손을 돌리는 각도 (화면 아래쪽 끝에서는 옆에서 들어온다)
 */
const Hand = ({ moves, from, to, loop, turn = 0 }) => {
  const { x, y } = from;
  const dx = to.x - x;
  const dy = to.y - y;
  const hand = useCallback(
    (ms) => {
      const [seen, down, gone] = moves(ms);
      const up = HOVER * (1 - down);
      return { opacity: seen, transform: `translate(${x + dx * gone}px, ${y + dy * gone}px) rotate(${turn}deg) translate(${up * 0.6}px, ${up}px)` };
    },
    [moves, x, y, dx, dy, turn],
  );
  const press = useCallback(
    (ms) => {
      const [seen, down, gone, held] = moves(ms);
      return {
        opacity: seen * Math.max(down, held * (1 - held) * 4) * 0.9,
        transform: `translate(${x + dx * gone}px, ${y + dy * gone}px) scale(${0.45 + 0.55 * held})`,
      };
    },
    [moves, x, y, dx, dy],
  );
  return (
    <>
      <div ref={useLoop(press, loop)} className="fmHand">
        <span className="fmHand__press" />
      </div>
      <div ref={useLoop(hand, loop)} className="fmHand">
        <svg
          width={HAND_BOX.w}
          height={HAND_BOX.h}
          viewBox={`${HAND_BOX.x} ${HAND_BOX.y} ${HAND_BOX.w} ${HAND_BOX.h}`}
          style={{ left: HAND_BOX.x, top: HAND_BOX.y }}
        >
          <path d={HAND} />
        </svg>
      </div>
    </>
  );
};

export default Hand;
