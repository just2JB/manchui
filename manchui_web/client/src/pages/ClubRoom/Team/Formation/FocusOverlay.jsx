import React from "react";
import { IoChevronBack, IoChevronForward, IoPause, IoPlay } from "react-icons/io5";
import { formatTime } from "./formationModel";

/**
 * 무대 전체 보기에서 무대 위에 띄우는 것: 대형 이름 · 메모(위) · 재생 조절(아래).
 * secondsToNext: 다음 대형으로 움직이기 시작할 때까지 남은 초 (없으면 null)
 */
const FocusOverlay = ({
  index,
  count,
  label,
  note = "",
  moving,
  secondsToNext,
  playing,
  counting,
  waiting,
  timeMs,
  endMs,
  onPrev,
  onNext,
  onTogglePlay,
  onScrub,
}) => (
  <>
    <div className={`fmFocusName${moving ? " fmFocusName--moving" : ""}`} aria-live="polite">
      <span className="fmFocusName__idx">
        {index + 1}
        <small> / {count}</small>
      </span>
      <strong key={index} className="fmFocusName__text">
        {label}
      </strong>
      {moving ? <span className="fmMovingTag">이동 중</span> : null}
      {secondsToNext != null ? (
        <span className="fmFocusName__left" title="다음 대형으로 움직이기까지">
          {secondsToNext}초
        </span>
      ) : null}
    </div>
    {note ? (
      <p key={`n${index}`} className="fmFocusNote">
        {note}
      </p>
    ) : null}
    <div className="fmFocusPlay" role="group" aria-label="재생 조절">
      <div className="fmFocusPlay__buttons">
        <button
          type="button"
          className="fmFocusPlay__btn"
          onClick={onPrev}
          disabled={index === 0 && !moving}
          aria-label="이전 대형"
          title="이전 대형"
        >
          <IoChevronBack aria-hidden />
        </button>
        <button
          type="button"
          className={`fmFocusPlay__btn fmFocusPlay__btn--main${waiting ? " fmPlay--waiting" : ""}`}
          onClick={onTogglePlay}
          aria-label={playing ? "일시정지" : counting ? "카운트 취소" : "재생"}
          title="재생 · 일시정지 (Space)"
        >
          {playing || counting ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
        </button>
        <button
          type="button"
          className="fmFocusPlay__btn"
          onClick={onNext}
          disabled={index >= count - 1}
          aria-label="다음 대형"
          title="다음 대형"
        >
          <IoChevronForward aria-hidden />
        </button>
        <span className="fmFocusPlay__time">
          {formatTime(timeMs)}
          <small> / {formatTime(endMs)}</small>
        </span>
      </div>
      <input
        type="range"
        className="fmFocusPlay__seek"
        min={0}
        max={Math.max(1, endMs)}
        step={10}
        value={timeMs}
        onChange={(e) => onScrub(Number(e.target.value))}
        aria-label="재생 위치"
      />
    </div>
  </>
);

export default FocusOverlay;
