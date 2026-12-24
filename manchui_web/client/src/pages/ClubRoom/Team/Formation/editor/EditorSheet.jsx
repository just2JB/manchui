import React from "react";
import { IoClose } from "react-icons/io5";
import { isTypingTarget } from "../ui/isTypingTarget";
import { useEscape } from "../ui/useDismiss";

/** 인원·무대 설정 시트: 모바일은 아래에서, 넓은 화면은 왼쪽(side="right" 면 오른쪽)에서 열린다 */
const EditorSheet = ({ title, onClose, side, children }) => {
  useEscape((e) => {
    if (!isTypingTarget(e.target)) onClose();
  });
  return (
    <div className={`fmSheet${side === "right" ? " fmSheet--right" : ""}`} role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmSheet__panel" role="dialog" aria-label={title}>
        <div className="fmSheet__head">
          <h2 className="fmSheet__title">{title}</h2>
          <button type="button" className="fmIconBtn" onClick={onClose} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </div>
        <div className="fmSheet__body">{children}</div>
      </div>
    </div>
  );
};

export default EditorSheet;
