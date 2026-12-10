import React, { useState } from "react";
import { IoChevronBack, IoChevronForward, IoClose, IoRepeat, IoTrashOutline } from "react-icons/io5";
import { RATE_MAX, RATE_MIN, formatRate, formatTime } from "./formationModel";

/** 재생 줄 배속 버튼 한 번에 바뀌는 양 */
const RATE_QUICK_STEP = 0.05;

/*
 * 재생 줄 옆 빠른 버튼: 누르면 버튼 위에 말풍선이 뜬다.
 * 바깥은 막지 않아서 타임라인을 옮기면서 바로 고칠 수 있다.
 */

/** 구간 반복: 시작 · 끝 찍기, 켜고 끄기, 지우기 */
export const LoopQuick = ({ loop, onLoopPoint, onLoopToggle, onLoopClear }) => {
  const [open, setOpen] = useState(false);
  const ready = loop.start != null && loop.end != null;
  const on = loop.on && ready;
  return (
    <span className="fmLoopPop__wrap">
      <button
        type="button"
        className={`fmPlayer__quick fmPlayer__quick--loop${on ? " fmPlayer__quick--on" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`구간 반복 (${on ? "켜짐" : "꺼짐"})`}
        title="구간 반복"
      >
        <IoRepeat aria-hidden />
      </button>
      {open ? (
        <span className="fmLoopPop" role="group" aria-label="구간 반복">
          <button type="button" className="fmLoopPop__btn" onClick={() => onLoopPoint("start")}>
            <small>시작</small>
            {loop.start != null ? formatTime(loop.start) : "—"}
          </button>
          <button type="button" className="fmLoopPop__btn" onClick={() => onLoopPoint("end")}>
            <small>끝</small>
            {loop.end != null ? formatTime(loop.end) : "—"}
          </button>
          <button
            type="button"
            className={`fmLoopPop__btn fmLoopPop__toggle${on ? " fmLoopPop__toggle--on" : ""}`}
            onClick={() => onLoopToggle(!loop.on)}
            disabled={!ready}
            aria-pressed={on}
          >
            {on ? "켜짐" : "꺼짐"}
          </button>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={onLoopClear}
            disabled={loop.start == null && loop.end == null}
            aria-label="구간 지우기"
            title="구간 지우기"
          >
            <IoTrashOutline aria-hidden />
          </button>
          <button type="button" className="fmLoopPop__icon" onClick={() => setOpen(false)} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
};

/** 배속: 좌우 버튼으로 0.05씩. 가운데를 누르면 1배속 */
export const RateQuick = ({ rate, onRate }) => {
  const [open, setOpen] = useState(false);
  return (
    <span className="fmLoopPop__wrap">
      <button
        type="button"
        className={`fmPlayer__quick${rate !== 1 ? " fmPlayer__quick--on" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`배속 ${formatRate(rate)}`}
        title="배속"
      >
        <span className="fmPlayer__quickText">{formatRate(rate)}</span>
      </button>
      {open ? (
        <span className="fmLoopPop" role="group" aria-label="배속">
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onRate(Math.max(RATE_MIN, rate - RATE_QUICK_STEP))}
            disabled={rate <= RATE_MIN}
            aria-label="느리게"
          >
            <IoChevronBack aria-hidden />
          </button>
          <button
            type="button"
            className="fmLoopPop__btn"
            onClick={() => onRate(1)}
            title="1배속으로"
            aria-label={`지금 ${formatRate(rate)}, 눌러서 1배속`}
          >
            {formatRate(rate)}
          </button>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onRate(Math.min(RATE_MAX, rate + RATE_QUICK_STEP))}
            disabled={rate >= RATE_MAX}
            aria-label="빠르게"
          >
            <IoChevronForward aria-hidden />
          </button>
          <button type="button" className="fmLoopPop__icon" onClick={() => setOpen(false)} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
};
