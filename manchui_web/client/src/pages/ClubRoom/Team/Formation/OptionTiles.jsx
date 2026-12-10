import React, { useEffect } from "react";
import { createPortal } from "react-dom";

/**
 * 설정 화면 공용 부품 (모바일 하단 시트 · PC 패널에서 같은 모양).
 * - OptionCard: 제목 + 둥근 카드
 * - OptionTile: 동그란 아이콘 + 아래 작은 이름 (켜짐이면 아이콘 칸이 채워짐)
 * - OptionSheet: 모바일은 아래에서 올라오는 시트.
 *   anchor(DOMRect) 를 주면 PC 에서는 그 버튼 바로 위에 뜨는 창 (가운데 맞춤)
 */
export const OptionCard = ({ title, children, className = "" }) => (
  <section className={`fmOptCard${className ? ` ${className}` : ""}`}>
    {title ? <p className="fmOptCard__title">{title}</p> : null}
    {children}
  </section>
);

export const OptionTiles = ({ children }) => <div className="fmTiles">{children}</div>;

export const OptionTile = ({ icon: Icon, label, value, active = false, open = false, disabled = false, onClick, pressed, className = "" }) => (
  <button
    type="button"
    className={`fmTile${active ? " fmTile--active" : ""}${open ? " fmTile--open" : ""}${className ? ` ${className}` : ""}`}
    onClick={onClick}
    disabled={disabled}
    aria-pressed={pressed}
    aria-expanded={pressed === undefined && open ? true : undefined}
  >
    <span className="fmTile__icon">
      <Icon aria-hidden />
    </span>
    <span className="fmTile__label">{label}</span>
    {value != null ? <span className="fmTile__value">{value}</span> : null}
  </button>
);

/** anchor: PC 에서 누른 버튼 위에 뜬다. drop 이면 버튼 아래로 (맨 위 버튼용) */
export const OptionSheet = ({ title, onClose, anchor = null, drop = false, children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className={`fmOptSheet${anchor ? " fmOptSheet--pop" : ""}${anchor && drop ? " fmOptSheet--drop" : ""}`}
      style={
        anchor
          ? {
              // 창(폭 400)이 화면 밖으로 나가지 않게 가운데 위치를 당겨 둔다
              "--pop-left": `${Math.round(
                Math.min(Math.max(anchor.left + anchor.width / 2, 212), window.innerWidth - 212),
              )}px`,
              "--pop-bottom": `${Math.round(window.innerHeight - anchor.top + 8)}px`,
              "--pop-max": `${Math.round(drop ? window.innerHeight - anchor.bottom - 16 : anchor.top - 16)}px`,
              "--pop-top": `${Math.round(anchor.bottom + 8)}px`,
            }
          : undefined
      }
    >
      <div className="fmOptSheet__scrim" onPointerDown={onClose} aria-hidden="true" />
      <div className="fmOptSheet__panel" role="dialog" aria-modal="true" aria-label={title}>
        <span className="fmOptSheet__handle" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
};
