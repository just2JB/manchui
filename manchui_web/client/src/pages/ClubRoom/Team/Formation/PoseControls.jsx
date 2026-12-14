import React from "react";
import { IoArrowDown } from "react-icons/io5";
import { LEVELS } from "./formationModel";

/* 8 방향: 위에서 본 무대 (관객이 아래). 0 = 관객 쪽, 90 = 관객이 볼 때 오른쪽 */
const DIRS = [
  { deg: 225, label: "뒤 왼쪽" },
  { deg: 180, label: "뒤" },
  { deg: 135, label: "뒤 오른쪽" },
  { deg: 270, label: "왼쪽" },
  null,
  { deg: 90, label: "오른쪽" },
  { deg: 315, label: "앞 왼쪽" },
  { deg: 0, label: "앞 (관객)" },
  { deg: 45, label: "앞 오른쪽" },
];

/** 3D 보기용: 보는 방향 · 몸 높이 (지금 대형) */
const PoseControls = ({ pose, onFacing, onLevel }) => (
  <div className="fmPose">
    <div className="fmPose__dirs" role="group" aria-label="보는 방향">
      {DIRS.map((d, i) =>
        d ? (
          <button
            key={d.deg}
            type="button"
            className={`fmPose__dir${pose.facing === d.deg ? " fmPose__dir--on" : ""}`}
            aria-label={d.label}
            aria-pressed={pose.facing === d.deg}
            title={d.label}
            onClick={() => onFacing(d.deg)}
          >
            <IoArrowDown aria-hidden style={{ transform: `rotate(${-d.deg}deg)` }} />
          </button>
        ) : (
          <span key={`c${i}`} className="fmPose__me" aria-hidden="true" />
        ),
      )}
    </div>
    <div className="fmPose__levels" role="group" aria-label="몸 높이">
      {LEVELS.map((l) => (
        <button
          key={l.value}
          type="button"
          className={`fmPose__level${pose.level === l.value ? " fmPose__level--on" : ""}`}
          aria-pressed={pose.level === l.value}
          onClick={() => onLevel(l.value)}
        >
          {l.label}
        </button>
      ))}
    </div>
  </div>
);

export default PoseControls;
