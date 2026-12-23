/** 화면이 한가해지면 실행한다 (지원하지 않으면 잠시 뒤). 돌려준 함수를 부르면 취소한다 */
export function whenIdle(fn) {
  if (typeof window === "undefined") return () => {};
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(fn, { timeout: 2500 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, 1200);
  return () => window.clearTimeout(id);
}
