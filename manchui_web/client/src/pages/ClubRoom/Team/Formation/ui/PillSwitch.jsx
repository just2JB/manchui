import React from "react";

/**
 * 켜고 끄는 스위치.
 * text: 옆에 적는 글자 (없으면 label 로 읽어 주기만 한다) · tone: "color" 초록 · "loop" 하늘
 * as: 이미 label 로 감싼 줄 안에 놓을 때는 "span"
 */
const PillSwitch = ({ label, text, checked, onChange, tone, disabled = false, as: Box = "label" }) => (
  <Box
    className={`fmPill${tone ? ` fmPill--${tone}` : ""}${checked ? " fmPill--on" : ""}${disabled ? " fmPill--disabled" : ""}`}
  >
    {text ? <span className="fmPill__text">{text}</span> : null}
    <input
      type="checkbox"
      role="switch"
      className="fmPill__input"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
    />
    <span className="fmPill__track" aria-hidden="true">
      <span className="fmPill__thumb" />
    </span>
  </Box>
);

export default PillSwitch;
