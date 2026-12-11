import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { MarkGlyph } from "./MarkBar";

/**
 * 빈 무대를 꾹 누르거나 우클릭하면 그 자리에 뜨는 메뉴.
 * items: [{ key, icon, label, onClick, disabled, danger, keepOpen }] (keepOpen: 눌러도 닫지 않음, 하위 메뉴로 바꿀 때)
 * (대형 목록 카드 메뉴로도 쓴다: label 로 메뉴 이름)
 */
const StageMenu = ({ x, y, items, onClose, label = "무대 메뉴" }) => {
  const boxRef = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current?.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const width = 220;
  const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
  // 손가락에 가리지 않게 누른 곳 위로, 자리가 없으면 아래로
  const above = y > window.innerHeight * 0.45;

  return createPortal(
    <div
      ref={boxRef}
      className="fmMenu fmStageMenu"
      role="menu"
      aria-label={label}
      style={above ? { left, bottom: window.innerHeight - y + 14, width } : { left, top: y + 14, width }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          className={`fmMenu__item${item.danger ? " fmMenu__item--danger" : ""}`}
          disabled={item.disabled}
          onClick={() => {
            if (!item.keepOpen) onClose();
            item.onClick();
          }}
        >
          {item.icon} {item.label}
        </button>
      ))}
    </div>,
    document.body,
  );
};

/** 메뉴 아이콘: 지금 고른 마킹 모양 */
export const MarkIcon = ({ shape, color }) => (
  <svg viewBox="-0.3 -0.3 0.6 0.6" width="16" height="16" aria-hidden="true">
    <MarkGlyph shape={shape} color={color} strokeWidth={0.07} />
  </svg>
);

export default StageMenu;
