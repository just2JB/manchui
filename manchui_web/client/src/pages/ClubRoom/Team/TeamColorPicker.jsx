import React, { useEffect, useId, useRef, useState } from "react";
import { IoCheckmark, IoChevronDown } from "react-icons/io5";
import { TEAM_COLOR_PRESETS, colorFromHue, hueOf, isTeamColorPreset } from "./teamColorPresets";

/**
 * 팀 색 고르기: 추천 12색(큰 동그라미) + '다른 색' 무지개 막대.
 * 막대로 고른 색은 밝기 · 채도를 맞춰 두어서 어느 화면에서나 잘 보인다.
 * 평소에는 지금 색 한 줄만 보이고, 누르면 펼쳐진다. 추천 색을 고르면 다시 접힌다. spot: 도우미가 찾는 이름
 */
const TeamColorPicker = ({ value, onChange, label = "팀 색상", spot }) => {
  const custom = Boolean(value) && !isTeamColorPreset(value);
  const hue = hueOf(value) ?? 0;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const panelRef = useRef(null);
  // 펼치면 색 목록이 화면 안(아래 버튼 위)으로 들어오게 스크롤
  useEffect(() => {
    if (open) panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);
  return (
    <div className={`teamColor${open ? " teamColor--open" : ""}`} role="group" aria-label={label} data-spot={spot}>
      <button
        type="button"
        className="teamColor__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="teamColor__current" style={{ background: value }} aria-hidden />
        <span className="teamColor__toggleText">{open ? "접기" : "색 바꾸기"}</span>
        <IoChevronDown className="teamColor__chev" aria-hidden />
      </button>
      {open ? (
      <div className="teamColor__panel" id={panelId} ref={panelRef}>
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
              onClick={() => {
                onChange(color);
                setOpen(false);
              }}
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
      ) : null}
    </div>
  );
};

export default TeamColorPicker;
