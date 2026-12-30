import React, { memo, useMemo, useState } from "react";
import { RING_ROOM, ringLines } from "./ringArt";

const Lines = ({ lines, color }) =>
  lines.map(({ d, width, color: own, opacity, dash }, i) => (
    <path key={i} d={d} fill="none" stroke={own ?? color} strokeWidth={width} strokeOpacity={opacity} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />
  ));

/**
 * 버튼에 두른 테두리. 캐릭터가 앉은 자리에서 양옆으로 그어지고, 그 자리에서 사라진다. 다른 버튼으로 옮겨 가지 않는다.
 * 그림은 한 번만 그려 두고, 가린 데를 걷어서 보인다(helper.css .fmRing). 화면이 스크롤되면 버튼에 붙어 간다.
 *
 * target: { no, box: { x, y, w, h, r }, side, fx } 감쌀 테두리와 캐릭터가 앉을 자리. 없으면 사라진다 · no: 바뀌면 새로 긋는다
 */
const Ring = ({ color, look, target }) => {
  const [kept, setKept] = useState(target);
  if (target && target !== kept) setKept(target);
  if (!kept) return null;
  const { no, box, fx } = kept;
  const w = box.w + RING_ROOM * 2;
  const h = box.h + RING_ROOM * 2;
  const seam = RING_ROOM + box.w * fx;
  return (
    <div
      key={no}
      className={`fmRing${target ? "" : " fmRing--off"}`}
      style={{ width: w, height: h, transform: `translate(${box.x - w / 2}px, ${box.y - h / 2}px)`, "--seam-l": `${seam}px`, "--seam-r": `${w - seam}px` }}
    >
      <Art look={look} color={color} w={box.w} h={box.h} r={box.r} />
    </div>
  );
};

const Art = memo(function Art({ look, color, w, h, r }) {
  const lines = useMemo(() => ringLines(look, { w, h, r }), [look, w, h, r]);
  const [vw, vh] = [w + RING_ROOM * 2, h + RING_ROOM * 2];
  return (
    <svg width={vw} height={vh} viewBox={`${-vw / 2} ${-vh / 2} ${vw} ${vh}`}>
      <Lines lines={lines} color={color} />
    </svg>
  );
});

const SAMPLE = { w: 48, h: 28, r: 14 };
const VIEW = { w: SAMPLE.w + RING_ROOM * 2, h: SAMPLE.h + RING_ROOM * 2 };
/** 도움말 화면에서 고르는 테두리의 견본 */
export const RingSample = memo(function RingSample({ look, color, width }) {
  return (
    <svg width={width} height={(width * VIEW.h) / VIEW.w} viewBox={`${-VIEW.w / 2} ${-VIEW.h / 2} ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      <Lines lines={ringLines(look, SAMPLE)} color={color} />
    </svg>
  );
});

export default Ring;
