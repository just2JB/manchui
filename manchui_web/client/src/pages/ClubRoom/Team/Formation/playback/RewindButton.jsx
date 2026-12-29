import React from "react";
import { IoPlaySkipBack } from "react-icons/io5";
import { useTicker } from "./useTicker";
import { t } from "../model/i18n";

/** 처음으로. 맨 앞에 멈춰 있으면 누를 것이 없다. busy: 재생 중이거나 시작 카운트를 세는 중 */
const RewindButton = ({ time, busy, className, onClick }) => {
  const atStart = useTicker(time, (t) => t <= 0);
  return (
    <button
      type="button"
      className={className}
      data-spot="rewind"
      onClick={onClick}
      disabled={atStart && !busy}
      aria-label={t("처음으로")}
      title={t("처음으로 (Home)")}
    >
      <IoPlaySkipBack aria-hidden />
    </button>
  );
};

export default RewindButton;
