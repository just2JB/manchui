import React, { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { IoCopyOutline, IoDuplicateOutline, IoShapesOutline } from "react-icons/io5";

const MENU_WIDTH = 300;

/**
 * 대형 + 버튼 메뉴: 지금 대형 복제 · 마지막 대형 복제 · 프리셋 (같은 크기 세 칸)
 * anchor: 버튼의 화면 위치 (getBoundingClientRect)
 */
const AddFormationMenu = ({ anchor, currentLabel, onDuplicateCurrent, onDuplicateLast, onPreset, onClose }) => {
  const boxRef = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (!boxRef.current?.contains(e.target)) onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // 버튼 위쪽에 띄우되 화면 밖으로 나가지 않게
  const style = useMemo(() => {
    const vw = window.innerWidth;
    const width = Math.min(MENU_WIDTH, vw - 16);
    const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - width / 2), vw - width - 8);
    return { left, bottom: Math.max(8, window.innerHeight - anchor.top + 8), width };
  }, [anchor]);

  const options = [
    { key: "current", icon: <IoCopyOutline aria-hidden />, label: "지금 대형 복제", sub: `${currentLabel} 뒤에`, onClick: onDuplicateCurrent },
    { key: "last", icon: <IoDuplicateOutline aria-hidden />, label: "마지막 대형 복제", sub: "맨 뒤에", onClick: onDuplicateLast },
    { key: "preset", icon: <IoShapesOutline aria-hidden />, label: "프리셋", sub: "모양 골라 보기", onClick: onPreset },
  ];

  return createPortal(
    <div className="fmMenu fmAddMenu" ref={boxRef} style={style} role="menu" aria-label="대형 추가">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          role="menuitem"
          className="fmAddMenu__option"
          onClick={option.onClick}
        >
          <span className="fmAddMenu__icon">{option.icon}</span>
          <strong>{option.label}</strong>
          <span className="fmAddMenu__sub">{option.sub}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
};

export default AddFormationMenu;
