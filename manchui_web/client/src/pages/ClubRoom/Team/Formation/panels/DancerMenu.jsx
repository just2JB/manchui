import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IoTrashOutline } from "react-icons/io5";
import { DANCER_COLORS } from "../model/formationModel";
import { DancerNameInput } from "./DancerPanel";
import { IoCubeOutline } from "react-icons/io5";

/**
 * 댄서를 꾹 누르거나 우클릭하면 그 자리에 뜨는 메뉴.
 * 고른 사람들의 이름(한 명씩)·색(한꺼번에)을 바꾸거나 3D 설정(방향 · 높이)을 열거나 안무에서 뺀다.
 */
const DancerMenu = ({ dancers, x, y, onClose, onColor, onRename, onRemove, onPose3d }) => {
  const boxRef = useRef(null);
  const count = dancers.length;

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current?.contains(e.target)) return;
      // 고치던 이름은 닫기 전에 반영되도록 먼저 포커스를 뺀다
      const active = document.activeElement;
      if (active && boxRef.current?.contains(active)) active.blur();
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

  if (count === 0) return null;
  const sharedColor = dancers.every((d) => d.color === dancers[0].color) ? dancers[0].color : null;
  const width = 260;
  const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
  // 손가락에 가리지 않게 누른 곳 위로, 자리가 없으면 아래로
  const above = y > window.innerHeight * 0.45;

  return createPortal(
    <div
      ref={boxRef}
      className="fmMenu fmDancerMenu"
      role="dialog"
      aria-label={count === 1 ? `${dancers[0].name} 옵션` : `${count}명 옵션`}
      style={
        above
          ? { left, bottom: window.innerHeight - y + 16, width }
          : { left, top: y + 16, width }
      }
    >
      <p className="fmMenu__title">{count === 1 ? "이름" : `이름 (${count}명)`}</p>
      <ul className="fmSelOpts__names">
        {dancers.map((dancer) => (
          <li key={dancer.id} className="fmSelOpts__nameRow">
            <span className="fmSelOpts__swatch" style={{ background: dancer.color }} aria-hidden />
            <DancerNameInput dancer={dancer} onRename={onRename} />
          </li>
        ))}
      </ul>
      <p className="fmMenu__title">색{count > 1 ? " (모두)" : ""}</p>
      <div className="fmSelOpts__swatches" role="group" aria-label="색 고르기">
        {DANCER_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`fmSwatch${sharedColor === color ? " fmSwatch--active" : ""}`}
            style={{ background: color }}
            aria-label={`색 ${color}`}
            aria-pressed={sharedColor === color}
            onClick={() => onColor(color)}
          />
        ))}
      </div>
      {onPose3d ? (
        <button
          type="button"
          className="fmMenu__item"
          onClick={() => {
            onClose();
            onPose3d();
          }}
        >
          <IoCubeOutline aria-hidden /> 3D 설정 (방향 · 높이)
        </button>
      ) : null}
      <button
        type="button"
        className="fmMenu__item fmMenu__item--danger"
        onClick={() => {
          onClose();
          onRemove();
        }}
      >
        <IoTrashOutline aria-hidden /> 인원에서 빼기
      </button>
    </div>,
    document.body,
  );
};

export default DancerMenu;
