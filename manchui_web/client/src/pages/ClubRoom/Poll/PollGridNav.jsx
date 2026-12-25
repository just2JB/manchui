import React from "react";
import { IoChevronBack, IoChevronForward } from "react-icons/io5";

/** 날짜가 화면보다 많을 때만: 이전 · 다음 날짜로 한 화면씩 (마우스로도 넘길 수 있게) */
export default function PollGridNav({ edges, onStep }) {
  if (!edges.left && !edges.right) return null;
  return (
    <div className="pollGridNav">
      <button
        type="button"
        className="pollGridNav__btn"
        aria-label="이전 날짜"
        disabled={!edges.left}
        onClick={() => onStep(-1)}
      >
        <IoChevronBack aria-hidden />
      </button>
      <button
        type="button"
        className="pollGridNav__btn"
        aria-label="다음 날짜"
        disabled={!edges.right}
        onClick={() => onStep(1)}
      >
        <IoChevronForward aria-hidden />
      </button>
    </div>
  );
}
