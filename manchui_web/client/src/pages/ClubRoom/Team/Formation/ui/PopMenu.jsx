import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { popJelly } from "../../../../../utils/jelly";
import { useMenuDismiss } from "./useDismiss";

/**
 * 누른 자리에 뜨는 메뉴 (무대를 꾹 누르거나 우클릭 · 대형 목록의 카드 메뉴).
 * items: [{ key, icon, label, onClick, disabled, danger, keepOpen, spot }] (keepOpen: 눌러도 닫지 않음, 하위 메뉴로 바꿀 때 · spot: 도우미가 가리킬 이름)
 * jelly: 목록 화면의 메뉴. 누른 자리에서 떡처럼 튀어나오고, 바깥을 누르면 닫기만 한다
 */
const PopMenu = ({ x, y, items, onClose, label, jelly = false }) => {
  const boxRef = useRef(null);
  useMenuDismiss(boxRef, onClose, { alone: jelly });
  useLayoutEffect(() => {
    if (jelly) popJelly(boxRef.current);
  }, [jelly]);

  const width = 220;
  const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
  // 손가락에 가리지 않게 누른 곳 위로, 자리가 없으면 아래로
  const above = y > window.innerHeight * 0.45;
  const place = above ? { bottom: window.innerHeight - y + 14 } : { top: y + 14 };

  return createPortal(
    <div
      ref={boxRef}
      className={`fmMenu fmStageMenu${jelly ? " fmMenu--jelly" : ""}`}
      role="menu"
      aria-label={label}
      style={{ left, ...place, width, ...(jelly && { transformOrigin: `${x - left}px ${above ? "100%" : "0"}` }) }}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          className={`fmMenu__item${item.danger ? " fmMenu__item--danger" : ""}`}
          disabled={item.disabled}
          data-spot={item.spot}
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
