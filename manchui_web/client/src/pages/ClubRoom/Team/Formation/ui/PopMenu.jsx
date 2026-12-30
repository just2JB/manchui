import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { popJelly } from "../../../../../utils/jelly";
import { useMenuDismiss } from "./useDismiss";

/**
 * 대형 목록의 카드 메뉴. 누른 자리에서 떡처럼 튀어나오고, 바깥을 누르면 닫기만 한다
 * items: [{ key, icon, label, onClick, disabled, danger }]
 */
const PopMenu = ({ x, y, items, onClose, label }) => {
  const boxRef = useRef(null);
  useMenuDismiss(boxRef, onClose);
  useLayoutEffect(() => {
    popJelly(boxRef.current);
  }, []);

  const width = 220;
  const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
  // 손가락에 가리지 않게 누른 곳 위로, 자리가 없으면 아래로
  const above = y > window.innerHeight * 0.45;
  const place = above ? { bottom: window.innerHeight - y + 14 } : { top: y + 14 };

  return createPortal(
    <div
      ref={boxRef}
      className="fmMenu"
      role="menu"
      aria-label={label}
      style={{ left, ...place, width, transformOrigin: `${x - left}px ${above ? "100%" : "0"}` }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          className={`fmMenu__item${item.danger ? " fmMenu__item--danger" : ""}`}
          disabled={item.disabled}
          onClick={() => {
            onClose();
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
