import React from "react";
import { IoArrowBack, IoPlay, IoShareOutline } from "react-icons/io5";
import { t } from "../model/i18n";

/* 편집 · 재생 화면의 위 막대가 같이 쓰는 조각 */

export const BackButton = ({ onBack }) => (
  <button type="button" className="fmIconBtn" onClick={onBack} aria-label={t("대형 목록으로")}>
    <IoArrowBack aria-hidden />
  </button>
);

export const ShareButton = ({ windows }) => (
  <button
    type="button"
    className="fmIconBtn"
    data-spot="share"
    onClick={(e) => windows.openAt("share", e)}
    aria-label={t("내보내기")}
    title={t("내보내기")}
  >
    <IoShareOutline aria-hidden />
  </button>
);

export const PlayBadge = () => (
  <span className="fmPlayer__badge">
    <IoPlay aria-hidden />
    {t("재생 모드")}
  </span>
);
