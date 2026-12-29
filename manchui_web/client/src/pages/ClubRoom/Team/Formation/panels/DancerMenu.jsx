import React, { useRef } from "react";
import { createPortal } from "react-dom";
import { IoCubeOutline, IoTrashOutline } from "react-icons/io5";
import { DANCER_COLORS } from "../model/formationModel";
import { useMenuDismiss } from "../ui/useDismiss";
import DancerNameInput from "./DancerNameInput";
import { t } from "../model/i18n";

/**
 * 댄서를 꾹 누르거나 우클릭하면 그 자리에 뜨는 메뉴.
 * 고른 사람들의 이름(한 명씩)·색(한꺼번에)을 바꾸거나 3D 설정(방향 · 높이)을 열거나 안무에서 뺀다.
 */
const DancerMenu = ({ dancers, x, y, onClose, onColor, onRename, onRemove, onPose3d }) => {
  const boxRef = useRef(null);
  const count = dancers.length;

  useMenuDismiss(boxRef, onClose, {
    onOutside: () => {
      // 고치던 이름은 닫기 전에 반영되도록 먼저 포커스를 뺀다
      const active = document.activeElement;
      if (active && boxRef.current?.contains(active)) active.blur();
      onClose();
    },
  });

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
      aria-label={count === 1 ? t("{name} 옵션", { name: dancers[0].name }) : t("{n}명 옵션", { n: count })}
      style={
        above
          ? { left, bottom: window.innerHeight - y + 16, width }
          : { left, top: y + 16, width }
      }
    >
      <p className="fmMenu__title">{count === 1 ? t("이름") : t("이름 ({n}명)", { n: count })}</p>
      <ul className="fmSelOpts__names">
        {dancers.map((dancer) => (
          <li key={dancer.id} className="fmSelOpts__nameRow">
            <span className="fmSelOpts__swatch" style={{ background: dancer.color }} aria-hidden />
            <DancerNameInput dancer={dancer} onRename={onRename} />
          </li>
        ))}
      </ul>
      <p className="fmMenu__title">{count > 1 ? t("색 (모두)") : t("색")}</p>
      <div className="fmSelOpts__swatches" role="group" aria-label={t("색 고르기")}>
        {DANCER_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`fmSwatch${sharedColor === color ? " fmSwatch--active" : ""}`}
            style={{ background: color }}
            aria-label={t("색 {color}", { color })}
            aria-pressed={sharedColor === color}
            onClick={() => onColor(color)}
          />
        ))}
      </div>
      {onPose3d ? (
        <button
          type="button"
          className="fmMenu__item"
          data-spot="pose3d"
          onClick={() => {
            onClose();
            onPose3d();
          }}
        >
          <IoCubeOutline aria-hidden /> {t("3D 설정 (방향 · 높이)")}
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
        <IoTrashOutline aria-hidden /> {t("인원에서 빼기")}
      </button>
    </div>,
    document.body,
  );
};

export default DancerMenu;
