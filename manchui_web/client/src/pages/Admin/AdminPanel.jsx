import React, { useEffect, useLayoutEffect, useRef } from "react";
import { IoChevronDown, IoChevronUp, IoClose } from "react-icons/io5";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useDialogFocus } from "./useDialogFocus";
import "./AdminPanel.css";

const isTyping = (el) => el && (el.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName));

/**
 * 목록에서 고른 한 건의 상세 · 편집 칸 (가운데를 가리는 모달 대신).
 * PC: 오른쪽에 붙어 목록을 가리지 않음 (넓은 화면은 목록이 비켜 줌) · ↑↓ 로 이전/다음 · Esc 로 닫기
 * 폰: 아래에서 올라오는 시트
 */
export default function AdminPanel({ title, sub, onClose, onPrev, onNext, footer, children }) {
  const rootRef = useRef(null);
  const boxRef = useRef(null);
  // 폰은 배경을 덮는 시트라 Tab 을 안에 가두고, PC 는 목록을 같이 쓰므로 가두지 않는다 (AdminPanel.css 900px)
  const wide = useMediaQuery("(min-width: 900px)");
  useDialogFocus(rootRef, { modal: !wide, onEscape: onClose });

  // 넓은 화면에서 목록이 오른쪽 칸만큼 비켜 서게 (AdminPanel.css)
  useLayoutEffect(() => {
    document.body.dataset.adminPanel = "";
    return () => {
      delete document.body.dataset.adminPanel;
    };
  }, []);

  // Esc 는 useDialogFocus 가 받는다 (위에 다른 시트가 있으면 그쪽만 닫히게)
  useEffect(() => {
    const onKey = (event) => {
      if (isTyping(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowUp" && onPrev) {
        event.preventDefault();
        onPrev();
      }
      if (event.key === "ArrowDown" && onNext) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPrev, onNext]);

  // 다른 건으로 바뀌면 맨 위부터
  useEffect(() => {
    boxRef.current?.scrollTo?.({ top: 0 });
  }, [title, sub]);

  return (
    <div className="aPanel" ref={rootRef} role="dialog" aria-modal={wide ? undefined : "true"} aria-label={title}>
      <button type="button" className="aPanel__backdrop" aria-label="닫기" tabIndex={-1} onClick={onClose} />
      <section className="aPanel__box" ref={boxRef}>
        <header className="aPanel__head">
          <div className="aPanel__titles">
            <h2>{title}</h2>
            {sub ? <p>{sub}</p> : null}
          </div>
          {onPrev !== undefined || onNext !== undefined ? (
            <div className="aPanel__nav">
              <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="이전" title="이전 (↑)">
                <IoChevronUp aria-hidden />
              </button>
              <button type="button" onClick={onNext} disabled={!onNext} aria-label="다음" title="다음 (↓)">
                <IoChevronDown aria-hidden />
              </button>
            </div>
          ) : null}
          {/* 열면 포커스는 닫기로 (첫 칸인 '이전'에 두면 Enter 에 다른 건이 열린다) */}
          <button type="button" className="aPanel__close" onClick={onClose} aria-label="닫기" title="닫기 (Esc)" data-autofocus>
            <IoClose aria-hidden />
          </button>
        </header>
        <div className="aPanel__body">{children}</div>
        {footer ? <footer className="aPanel__foot">{footer}</footer> : null}
      </section>
    </div>
  );
}

/** 이름 · 값 줄 (값을 누르면 복사하게 하려면 onCopy) */
export function PanelRows({ rows, onCopy }) {
  return (
    <dl className="aPanel__rows">
      {rows
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([label, value]) => (
          <div key={label} className="aPanel__row">
            <dt>{label}</dt>
            <dd>
              {onCopy && (typeof value === "string" || typeof value === "number") ? (
                <button type="button" className="aPanel__copy" onClick={() => onCopy(String(value), label)} title="눌러서 복사">
                  {value}
                </button>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
    </dl>
  );
}
