import React from "react";

/**
 * 무대 전체 보기에서 무대 위에 띄우는 대형 이름 (재생 조절은 두지 않는다: Space 로 재생).
 * secondsToNext: 다음 대형으로 움직이기 시작할 때까지 남은 초 (없으면 null)
 */
const FocusOverlay = ({
  index,
  count,
  label,
  moving,
  secondsToNext,
}) => (
  <>
    <div className={`fmFocusName${moving ? " fmFocusName--moving" : ""}`} aria-live="polite">
      <span className="fmFocusName__idx">
        {index + 1}
        <small> / {count}</small>
      </span>
      <strong key={moving ? "moving" : index} className="fmFocusName__text">
        {moving ? "이동 중" : label}
      </strong>
      {secondsToNext != null ? (
        <span className="fmFocusName__left" title="다음 대형으로 움직이기까지">
          {secondsToNext}초
        </span>
      ) : null}
    </div>
  </>
);

export default FocusOverlay;
