import React from "react";
import { IoArrowBack, IoPlay, IoShareOutline } from "react-icons/io5";

/* 편집 · 재생 화면의 위 막대가 같이 쓰는 조각 */

export const BackButton = ({ onBack }) => (
  <button type="button" className="fmIconBtn" onClick={onBack} aria-label="대형 목록으로">
    <IoArrowBack aria-hidden />
  </button>
);

export const ShareButton = ({ windows }) => (
  <button
    type="button"
    className="fmIconBtn"
    onClick={(e) => windows.openAt("share", e)}
    aria-label="내보내기"
    title="내보내기"
  >
    <IoShareOutline aria-hidden />
  </button>
);

export const PlayBadge = () => (
  <span className="fmPlayer__badge">
    <IoPlay aria-hidden />
    재생 모드
  </span>
);
