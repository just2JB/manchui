import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IoCopyOutline, IoTrashOutline } from "react-icons/io5";
import useEvent from "../../../../../hooks/useEvent";
import { NAME_MAX } from "../model/formationModel";

/**
 * 대형 카드 메뉴: 이름 고치기 · 바로 뒤에 복사 · 지우기.
 * 고친 이름은 메뉴가 닫힐 때 한 번만 반영한다 (Esc 는 취소)
 */
const TimelineMenu = ({ menu, name, canDuplicate, canDelete, onRename, onDuplicate, onDelete, onClose }) => {
  const draftRef = useRef(null);
  const close = useEvent((save) => {
    const draft = draftRef.current;
    draftRef.current = null;
    if (save && draft != null) onRename(menu.index, draft);
    onClose();
  });

  // 바깥 누르기 · Esc · 창 크기 바뀜
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close(false);
    const onDown = (e) => {
      if (!e.target.closest?.(".fmMenu")) close(true);
    };
    const onResize = () => close(true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [close]);

  return createPortal(
    <div
      className="fmMenu"
      role="menu"
      style={{ left: Math.min(menu.x, window.innerWidth - 200), top: Math.max(8, menu.y - 150) }}
    >
      <input
        className="fmMenu__name"
        defaultValue={name}
        placeholder={`대형 ${menu.index + 1}`}
        maxLength={NAME_MAX}
        aria-label="대형 이름"
        onChange={(e) => {
          const value = e.target.value.trim();
          draftRef.current = value === name ? null : value;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") close(true);
        }}
      />
      <button
        type="button"
        role="menuitem"
        className="fmMenu__item"
        disabled={!canDuplicate}
        onClick={() => {
          // 고치던 이름은 복사와 한 번에 반영한다 (따로 반영하면 복사가 옛 이름을 씀)
          const draft = draftRef.current;
          close(false);
          onDuplicate(menu.index, draft ?? undefined);
        }}
      >
        <IoCopyOutline aria-hidden /> 바로 뒤에 복사
      </button>
      <button
        type="button"
        role="menuitem"
        className="fmMenu__item fmMenu__item--danger"
        disabled={!canDelete}
        onClick={() => {
          close(false);
          onDelete(menu.index);
        }}
      >
        <IoTrashOutline aria-hidden /> 지우기
      </button>
    </div>,
    document.body,
  );
};

export default TimelineMenu;
