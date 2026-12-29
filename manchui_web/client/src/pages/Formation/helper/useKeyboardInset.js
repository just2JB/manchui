import { useSyncExternalStore } from "react";

/** 화면 키보드가 가린 아래쪽의 높이 (px). 창 크기가 함께 줄어드는 브라우저에서는 0 */
function read() {
  const view = window.visualViewport;
  if (!view || view.scale > 1.01) return 0;
  const hidden = Math.round(window.innerHeight - view.height - view.offsetTop);
  // 주소창이 드나드는 것은 키보드가 아니다
  return hidden > 100 ? hidden : 0;
}
function subscribe(tell) {
  const view = window.visualViewport;
  view?.addEventListener("resize", tell);
  view?.addEventListener("scroll", tell);
  return () => {
    view?.removeEventListener("resize", tell);
    view?.removeEventListener("scroll", tell);
  };
}
export const useKeyboardInset = () => useSyncExternalStore(subscribe, read, read);
