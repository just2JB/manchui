import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * 누른 자리에 뜨는 메뉴 (무대를 꾹 누르거나 우클릭 · 대형 목록의 카드 메뉴).
 * items: [{ key, icon, label, onClick, disabled, danger, keepOpen }] (keepOpen: 눌러도 닫지 않음, 하위 메뉴로 바꿀 때)
 */
const PopMenu = ({ x, y, items, onClose, label }) => {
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

export default PopMenu;
