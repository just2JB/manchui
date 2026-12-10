import React from "react";
import { IoCheckmark } from "react-icons/io5";
import { TEAM_COLOR_PRESETS, colorFromHue, hueOf, isTeamColorPreset } from "./teamColorPresets";

/**
 * 팀 색 고르기: 추천 12색(큰 동그라미) + '다른 색' 무지개 막대.
 * 막대로 고른 색은 밝기 · 채도를 맞춰 두어서 어느 화면에서나 잘 보인다.
 */
const TeamColorPicker = ({ value, onChange, label = "팀 색상" }) => {
  const custom = Boolean(value) && !isTeamColorPreset(value);
  const hue = hueOf(value) ?? 0;
  return (
    <div className="teamColor" role="group" aria-label={label}>
      <div className="teamColor__swatches">
        {TEAM_COLOR_PRESETS.map((color) => {
          const on = String(value).toLowerCase() === color.toLowerCase();
          return (
            <button
              key={color}
              type="button"
              className={`teamColor__swatch${on ? " teamColor__swatch--on" : ""}`}
              style={{ "--swatch": color }}
              aria-label={`색상 ${color}`}
              aria-pressed={on}
              onClick={() => onChange(color)}
            >
              {on ? <IoCheckmark aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <label className={`teamColor__hue${custom ? " teamColor__hue--on" : ""}`}>
        <span className="teamColor__hueLabel">
          다른 색
          {custom ? <span className="teamColor__hueDot" style={{ background: value }} aria-hidden /> : null}
        </span>
        <input
          type="range"
          className="teamColor__hueRange"
          min={0}
          max={359}
          step={1}
          value={hue}
          style={{ "--thumb": custom ? value : colorFromHue(hue) }}
          onChange={(e) => onChange(colorFromHue(e.target.value))}
          aria-label="다른 색 고르기 (색조)"
        />
      </label>
    </div>
  );
};

export default TeamColorPicker;
