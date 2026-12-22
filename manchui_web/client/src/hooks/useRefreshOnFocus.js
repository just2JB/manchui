import { useEffect, useRef } from "react";

const REFRESH_INTERVAL_MS = 5 * 60_000;
/** 탭으로 돌아오면 visibilitychange · focus 가 잇달아 온다: 뒤의 것은 건너뛴다 */
const MIN_GAP_MS = 1500;

/** Refresh visible pages on focus and periodically while they remain open. */
export function useRefreshOnFocus(refresh) {
  const lastRunRef = useRef(0);

  useEffect(() => {
    if (!refresh) return undefined;

    const run = () => {
      if (document.visibilityState !== "visible") return;
      const at = Date.now();
      if (Math.abs(at - lastRunRef.current) < MIN_GAP_MS) return;
      lastRunRef.current = at;
      void refresh();
    };

    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    const id = window.setInterval(run, REFRESH_INTERVAL_MS);

    return () => {
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
      window.clearInterval(id);
    };
  }, [refresh]);
}
