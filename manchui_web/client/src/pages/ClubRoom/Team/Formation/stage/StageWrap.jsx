import React from "react";
import { onFirstBeat } from "../beat/liveCount";
import { useTicker } from "../playback/useTicker";

/** 무대를 감싸는 칸. flashGrid(박 계산표)가 있으면 8카운트의 첫 박 동안 테두리를 반짝인다 */
const StageWrap = ({ time, flashGrid, className = "", children }) => {
  const flash = useTicker(time, (t) => (flashGrid ? onFirstBeat(t, flashGrid) : false));
  return (
    <div className={`fmStageWrap${className ? ` ${className}` : ""}${flash ? " fmStageWrap--one" : ""}`}>{children}</div>
  );
};

export default StageWrap;
