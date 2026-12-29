import { useSyncExternalStore } from "react";

let size = { w: 0, h: 0 };
/** 지금 창 크기. 같으면 같은 것을 돌려준다 */
function read() {
  const { innerWidth: w, innerHeight: h } = window;
  if (w !== size.w || h !== size.h) size = { w, h };
  return size;
}
function subscribe(tell) {
  window.addEventListener("resize", tell);
  return () => window.removeEventListener("resize", tell);
}
/** 창 크기 { w, h } (px) */
export const useViewport = () => useSyncExternalStore(subscribe, read, read);
