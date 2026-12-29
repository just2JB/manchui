import React, { memo } from "react";
import { GOO_START, gooPath, gooStep, gooTrim, hasTrim } from "./goo";
import { TRIM, boxFor } from "./gooTrims";

const BOX = { x: 0, y: 0, w: 48, h: 28, r: 14 };
/** 울림의 바깥 선까지 들어가는 칸 */
const VIEW = { w: 72, h: 52 };
/** 다 감싸고 멎은 모양 */
const still = (look) => gooStep(GOO_START, { no: 1, job: 1, wave: 0, kind: "wrap", box: boxFor(BOX, look), at: 0, still: true }, 0);

/** 도움말 화면에서 고르는 테두리의 견본. 진짜 고리와 같은 계산으로 그린다 */
const RingSample = ({ look, color, width }) => {
  const goo = still(look);
  const pen = TRIM[look];
  return (
    <svg width={width} height={(width * VIEW.h) / VIEW.w} viewBox={`${-VIEW.w / 2} ${-VIEW.h / 2} ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      <path d={gooPath(goo, look, true)} fill={color} fillRule="evenodd" />
      {hasTrim(look) ? (
        <path d={gooTrim(goo, look)} fill="none" stroke={pen.color ?? color} strokeWidth={pen.width} strokeOpacity={pen.opacity} strokeLinecap="round" />
      ) : null}
    </svg>
  );
};

export default memo(RingSample);
