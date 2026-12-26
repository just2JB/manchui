import React from "react";
import { IoClose } from "react-icons/io5";
import { isTypingTarget } from "../ui/isTypingTarget";
import { settleInput, useBackdrop, useEscape } from "../ui/useDismiss";
import { t } from "../model/i18n";

/**
 * 인원 · 무대 설정 · 백업 시트: 모바일은 아래에서, 넓은 화면은 왼쪽(side="right" 면 오른쪽)에서 열린다.
 * count: 제목 옆에 흐리게 붙는 수 · tall: 폰에서 늘 가장 높게 (찾기로 목록이 줄어도 입력칸 자리가 그대로다)
 */
const EditorSheet = ({ title, count, side, tall = false, onClose, children }) => {
  useEscape((e) => {
    if (!isTypingTarget(e.target)) onClose();
  });
  const backdrop = useBackdrop(onClose);
  return (
    <div
      className={`fmSheet${side === "right" ? " fmSheet--right" : ""}${tall ? " fmSheet--tall" : ""}`}
      role="presentation"
      {...backdrop}
    >
      <div className="fmSheet__panel" role="dialog" aria-label={title}>
        <div className="fmSheet__head">
          <h2 className="fmSheet__title">
            {title}
            {count == null ? null : <span className="fmSheet__count"> {count}</span>}
          </h2>
          <button
            type="button"
            className="fmIconBtn"
            onClick={() => {
              settleInput();
              onClose();
            }}
            aria-label={t("닫기")}
          >
            <IoClose aria-hidden />
          </button>
        </div>
        <div className="fmSheet__body">{children}</div>
      </div>
    </div>
  );
};

export default EditorSheet;
