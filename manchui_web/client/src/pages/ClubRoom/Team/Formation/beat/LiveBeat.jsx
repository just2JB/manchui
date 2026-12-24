import React from "react";
import BeatDock from "./BeatDock";
import { gridIndexAt } from "../model/formationModel";
import { useTicker } from "../playback/useTicker";
import { countOf } from "./liveCount";
import { useBpmNow } from "./useBpmNow";

/** 무대 오른쪽 위 박자 카운트. 박이 바뀔 때만 다시 그린다. grid: 박 계산표 (안 세는 중이면 null) */
const LiveBeat = ({ time, grid, ...dock }) => {
  const index = useTicker(time, (t) => (grid ? gridIndexAt(t, grid) : 0));
  const bpm = useBpmNow(time, grid);
  const count = grid ? countOf(index, grid) : null;
  // 첫 8카운트 앞의 박은 몇 번째인지 비운다
  const eight = count && count.eight >= 1 ? count.eight : null;
  return <BeatDock {...dock} bpm={bpm} beat={count?.beat ?? null} eight={eight} />;
};

export default LiveBeat;
