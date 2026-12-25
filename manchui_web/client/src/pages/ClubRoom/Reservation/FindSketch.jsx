import { useLayoutEffect, useRef } from "react";
import { timeLabel } from "../../../components/RoomSearch/roomTime";
import { isReducedMotion } from "../../../utils/jelly";
import { springAt, springFrames, springTime } from "../../../utils/spring";

/** 방 셋의 하루. [첫 칸, 칸 수] 는 예약이 있는 시간 */
const DAYS = [
  [[1, 3], [8, 3]],
  [[2, 4], [11, 2]],
  [[5, 4]],
];
const CELLS = Array.from({ length: 12 }, (_, i) => i + 1);
/** 고른 시간. 둘째 방만 그 시간이 통째로 비어 있다 */
const PICKED = { gridColumn: "7 / span 3" };
const PICKED_LABEL = `${timeLabel({ startHour: 18, endHour: 21 })} · 8명`;

/** 고른 시간이 옆에서 와서 서면, 비어 있는 방이 튀어나온다 */
const SLIDE = { hz: 1.7, over: 0.16 };
const POP = { hz: 2.4, over: 0.24 };
const POP_WAIT = 0.36;

function play(el, spring, wait, look) {
  const seconds = springTime(spring) + wait;
  el.animate?.(springFrames(seconds, (t) => ({ transform: look(springAt(t - wait, spring)) }), { transform: "none" }), seconds * 1000);
}

/** 빈 방 찾기를 그린 그림: 방마다의 하루 시간표에서 고른 시간이 비어 있는 방을 짚는다 */
export default function FindSketch() {
  const pickedRef = useRef(null);
  const freeRef = useRef(null);
  useLayoutEffect(() => {
    if (isReducedMotion()) return;
    play(pickedRef.current, SLIDE, 0, (at) => `translateX(${(at - 1) * 190}%)`);
    play(freeRef.current, POP, POP_WAIT, (at) => `scale(${at})`);
  }, []);
  return (
    <div className="findSketch" aria-hidden="true">
      {DAYS.map((busy, row) => (
        <div key={busy.join()} className="findSketch__day" style={{ gridRow: row + 2 }}>
          {CELLS.map((cell) => (
            <i key={cell} style={{ gridColumn: cell }} />
          ))}
          {busy.map(([from, length]) => (
            <b key={from} style={{ gridColumn: `${from} / span ${length}` }} />
          ))}
        </div>
      ))}
      <div ref={pickedRef} className="findSketch__picked" style={PICKED}>
        <span>{PICKED_LABEL}</span>
      </div>
      <strong ref={freeRef} className="findSketch__free" style={PICKED}>
        빈 방
      </strong>
    </div>
  );
}
