import React, { useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { IoCopyOutline, IoDuplicateOutline, IoShapesOutline } from "react-icons/io5";
import { useMenuDismiss } from "../ui/useDismiss";
import { t } from "../model/i18n";

const MENU_WIDTH = 300;

/**
 * 대형 + 버튼 메뉴: 지금 대형 복제 · 마지막 대형 복제 · 프리셋 (같은 크기 세 칸)
 * anchor: 버튼의 화면 위치 (getBoundingClientRect)
 */
const AddFormationMenu = ({ anchor, currentLabel, onDuplicateCurrent, onDuplicateLast, onPreset, onClose }) => {
  const boxRef = useRef(null);
  useMenuDismiss(boxRef, onClose);

  // 버튼 위쪽에 띄우되 화면 밖으로 나가지 않게
  const style = useMemo(() => {
    const vw = window.innerWidth;
    const width = Math.min(MENU_WIDTH, vw - 16);
    const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - width / 2), vw - width - 8);
    return { left, bottom: Math.max(8, window.innerHeight - anchor.top + 8), width };
  }, [anchor]);

  const options = [
    { key: "current", icon: <IoCopyOutline aria-hidden />, label: t("지금 대형 복제"), sub: t("{label} 뒤에", { label: currentLabel }), spot: "copy", onClick: onDuplicateCurrent },
    { key: "last", icon: <IoDuplicateOutline aria-hidden />, label: t("마지막 대형 복제"), sub: t("맨 뒤에"), onClick: onDuplicateLast },
    { key: "preset", icon: <IoShapesOutline aria-hidden />, label: t("프리셋"), sub: t("모양 골라 보기"), spot: "preset", onClick: onPreset },
  ];

  return createPortal(
    <div className="fmMenu fmAddMenu" ref={boxRef} style={style} role="menu" aria-label={t("대형 추가")}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          role="menuitem"
          className="fmAddMenu__option"
          data-spot={option.spot}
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
