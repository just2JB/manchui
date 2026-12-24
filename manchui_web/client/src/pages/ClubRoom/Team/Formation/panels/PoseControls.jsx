import React from "react";
import { LEVELS } from "../model/formationModel";

/** 3D 설정: 몸 높이 (서기 · 숙이기 · 앉기). 방향은 무대 위 원을 돌려서 정한다 */
const PoseControls = ({ level, onLevel }) => (
  <div className="fmPose__levels" role="group" aria-label="몸 높이">
    {LEVELS.map((l) => (
      <button
        key={l.value}
        type="button"
        className={`fmPose__level${level === l.value ? " fmPose__level--on" : ""}`}
        aria-pressed={level === l.value}
        onClick={() => onLevel(l.value)}
      >
        {l.label}
      </button>
    ))}
  </div>
);

export default PoseControls;
