import React, { useLayoutEffect, useRef } from "react";
import { IoAdd } from "react-icons/io5";
import { isReducedMotion } from "../../../utils/jelly";
import { springAt, springFrames, springTime } from "../../../utils/spring";
import { useShineCard } from "../useShineCard";
import "./TeamListCard.css";

/** 맨 앞자리(+) 뒤로 한 명씩 늘어나는 삼각 대형: 앞자리에서 떨어진 거리(px)와 몇째 줄인지 */
const SPOTS = [1, 2, 3].flatMap((row) =>
  Array.from({ length: row + 1 }, (_, i) => ({ x: (i - row / 2) * 80, y: row * -58, row })),
);
const place = ({ x, y }, far = 1) => `translate(${x * far}px, ${y * far}px)`;

/** 앞자리에 모여 있던 자리들이 앞줄부터 제자리로 퍼진다. 줄마다 WAIT 초씩 늦게 나선다 */
const SPREAD = { hz: 2, over: 0.2 };
const WAIT = 0.07;
const SPREAD_TIME = springTime(SPREAD) + WAIT * 3;

function spread(spots) {
  if (isReducedMotion()) return;
  spots.forEach((el, i) => {
    const spot = SPOTS[i];
    const at = (t) => ({ transform: place(spot, springAt(t - WAIT * (spot.row - 1), SPREAD)) });
    el.animate?.(springFrames(SPREAD_TIME, at, { transform: place(spot) }), SPREAD_TIME * 1000);
  });
}

/** 팀이 없을 때: 팀 카드와 같은 모양에, 이름 대신 아직 비어 있는 자리들. 맨 앞자리가 만들기 버튼이다 */
const TeamListEmpty = ({ onCreate }) => {
  const { ref, handlers } = useShineCard();
  const spotsRef = useRef(null);
  useLayoutEffect(() => spread([...spotsRef.current.children].slice(0, SPOTS.length)), []);

  return (
    <div className="teamPage__list teamPage__list--tiles">
      <button ref={ref} type="button" className="teamTile teamTile--empty" onClick={onCreate} {...handlers}>
        <span ref={spotsRef} className="teamTile__spots" aria-hidden="true">
          {SPOTS.map((spot) => (
            <span key={`${spot.x} ${spot.y}`} className="teamTile__spot" style={{ transform: place(spot) }} />
          ))}
          <span className="teamTile__spot teamTile__spot--front">
            <IoAdd />
          </span>
        </span>
        <span className="teamTile__glare" aria-hidden="true" />
        <span className="teamTile__meta">아직 가입한 팀이 없어요</span>
        <span className="teamTile__name">팀 만들기</span>
      </button>
    </div>
  );
};

export default TeamListEmpty;
