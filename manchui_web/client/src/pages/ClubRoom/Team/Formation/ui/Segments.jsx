import React from "react";

/** 둥근 알약 안에 나란히 놓고 하나를 고른다. options: [값, 글자] 목록 */
const Segments = ({ label, options, value, onChange }) => (
  <div className="fmSeg" role="radiogroup" aria-label={label}>
    {options.map(([key, text]) => (
      <button
        key={text}
        type="button"
        role="radio"
        aria-checked={value === key}
        className={`fmSeg__btn${value === key ? " fmSeg__btn--on" : ""}`}
        onClick={() => onChange(key)}
      >
        {text}
      </button>
    ))}
  </div>
);

export default Segments;
