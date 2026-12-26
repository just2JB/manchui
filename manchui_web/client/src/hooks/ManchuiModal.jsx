import React, { createContext, useContext, useState, useCallback, useEffect, useLayoutEffect, useRef, useId } from "react";
import { IoCloseOutline } from "react-icons/io5";
import { createPortal } from "react-dom";
import { popDialog } from "../utils/jelly";
import styles from "./ManchuiModal.module.css";
import { t } from "../pages/ClubRoom/Team/Formation/model/i18n";
const ModalContext = createContext();

export const ModalProvider = ({ children }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const messageId = useId();
  const [state, setState] = useState({
    isOpen: false,
    type: "",
    message: "",
    resolve: null,
  });
  const modal = useCallback((message, type) => {
    setState({
      isOpen: true,
      type,
      message,
    });
    // 사용자가 버튼을 누를 때까지 기다리는 Promise 반환
    return new Promise((resolve) => {
      setState((prev) => ({ ...prev, resolve }));
    });
  }, []);

  const resolveModal = state.resolve;
  const handleClose = useCallback((result) => {
    resolveModal?.(result); // Promise 종료 (true 또는 false 반환)
    setState({ isOpen: false, message: "", resolve: null });
  }, [resolveModal]);

  useLayoutEffect(() => {
    if (state.isOpen) popDialog(dialogRef.current);
  }, [state.isOpen]);

  const isConfirm = state.type === "confirm";
  useEffect(() => {
    if (!state.isOpen) return;
    const previousFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    // 뒤에 있는 시트 · 상세 칸이 같은 키를 함께 받지 않게 먼저(capture) 처리한다.
    // 화살표는 전파만 막는다 (긴 안내를 키보드로 내려 볼 수 있게)
    const onKeyDown = (event) => {
      if (["Escape", "ArrowUp", "ArrowDown"].includes(event.key)) event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose(false);
      }
      // 안내 창은 Enter 로도 닫는다 (확인 창은 실수로 '확인'되지 않게 버튼을 골라야 한다)
      if (event.key === "Enter" && !isConfirm && document.activeElement === dialogRef.current) {
        event.preventDefault();
        event.stopPropagation();
        handleClose(false);
      }
      if (event.key !== "Tab") return;
      const buttons = dialogRef.current?.querySelectorAll("button:not(:disabled)");
      if (!buttons?.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown, true);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [state.isOpen, isConfirm, handleClose]);

  return (
    <ModalContext.Provider value={modal}>
      {children}
      {state.isOpen &&
        createPortal(
          <div className={styles.overlay}>
            <div className={styles.modal} ref={dialogRef} tabIndex={-1}
              role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
              <div className={styles.header}>
                <h2 id={titleId} className={styles.title}>{state.type === "confirm" ? t("확인해주세요") : t("안내")}</h2>
                <button type="button" className={styles.close} aria-label={t("닫기")} onClick={() => handleClose(false)}>
                  <IoCloseOutline aria-hidden="true" />
                </button>
              </div>
              <p id={messageId} className={styles.message}>{state.message}</p>

              {state.type === "confirm" ? (
                <div className={styles.buttonGroup}>
                  <button
                    className={`${styles.button} ${styles.cancelBtn}`}
                    onClick={() => handleClose(false)}
                  >
                    {t("취소")}
                  </button>
                  <button
                    className={`${styles.button} ${styles.confirmBtn}`}
                    onClick={() => handleClose(true)}
                  >
                    {t("확인")}
                  </button>
                </div>
              ) : (
                <div className={styles.buttonGroup}>
                  <button
                    className={`${styles.button} ${styles.checkBtn}`}
                    onClick={() => handleClose(false)}
                  >
                    {t("닫기")}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </ModalContext.Provider>
  );
};

export const useManchuiModal = () => {
  const modal = useContext(ModalContext);
  if (!modal) {
    throw new Error("ModalProvider is missing");
  }
  return modal;
};

//사용법
/**
 * 
 *
 *import { useManchuiModal } from "../../hooks/ManchuiModal";

   const modal = useManchuiModal();

   const handelCheck = async () => {
     const isConfirmed = await modal("테스트", "confirm");
     if (isConfirmed) {
       alert("삭제되었습니다.");
     } else {
     }
   };
 
 */
