import React, { useState } from "react";
import { IoAdd, IoRemove } from "react-icons/io5";
import { t } from "../model/i18n";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * − 값 + : 버튼은 step 씩, 가운데 숫자는 눌러서 바로 적는다. 다 적으면(포커스가 빠지면) step 단위로 맞춰 반영.
 * compact: 좁은 자리에서 이름을 가운데에, 버튼을 작게
 */
const Stepper = ({ label, value, min, max, step = 0.5, unit = t("칸"), compact = false, onChange }) => {
  // 적는 중인 글자. 값이 바뀌면 그 값으로
  const [text, setText] = useState(String(value));
  const [saved, setSaved] = useState(value);
  if (saved !== value) {
    setSaved(value);
    setText(String(value));
  }
  /** 적은 숫자. 숫자가 아니거나 비웠으면 원래 값 */
  const typed = text.trim() && Number.isFinite(Number(text)) ? Number(text) : value;
  const set = (raw) => {
    const next = clamp(Math.round(Math.round(raw / step) * step * 100) / 100, min, max);
    setText(String(value));
    if (next !== value) onChange(next);
  };
  const commit = () => {
    if (text !== String(value)) set(typed);
  };
  return (
    <div className={`fmStepper${compact ? " fmStepper--compact" : ""}`}>
      <span className="fmStepper__label">{label}</span>
      <div className="fmStepper__box">
        <button
          type="button"
          className="fmStepper__btn"
          disabled={typed <= min}
          onClick={() => set(typed - step)}
          aria-label={t("{label} 줄이기", { label })}
        >
          <IoRemove aria-hidden />
        </button>
        <input
          className="fmStepper__input"
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={text}
          aria-label={`${label}(${unit})`}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button
          type="button"
          className="fmStepper__btn"
          disabled={typed >= max}
          onClick={() => set(typed + step)}
          aria-label={t("{label} 늘리기", { label })}
        >
          <IoAdd aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default Stepper;
