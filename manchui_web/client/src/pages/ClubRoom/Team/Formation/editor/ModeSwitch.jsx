import React from "react";
import { IoCreateOutline, IoPlay } from "react-icons/io5";

const MODES = [
  { key: "edit", label: "편집", icon: IoCreateOutline },
  { key: "play", label: "재생", icon: IoPlay },
];

/** 폰 세로 위 막대: 편집 | 재생. 두 모드에서 같은 자리에 있어 같은 곳을 눌러 오간다 (좁은 폰은 글자 대신 아이콘) */
const ModeSwitch = ({ mode, onChange }) => (
  <div className="fmModeSwitch" role="group" aria-label="편집 · 재생 모드">
    {MODES.map(({ key, label, icon: Icon }) => {
      const on = key === mode;
      return (
        <button
          key={key}
          type="button"
          className={`fmModeSwitch__btn${on ? " fmModeSwitch__btn--on" : ""}`}
          aria-pressed={on}
          aria-label={`${label} 모드`}
          onClick={() => {
            if (!on) onChange(key);
          }}
        >
          <Icon aria-hidden />
          <span>{label}</span>
        </button>
      );
    })}
  </div>
);

export default ModeSwitch;
