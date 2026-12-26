import { useEffect, useState } from "react";
import { k } from "../pages/ClubRoom/Team/Formation/model/i18n";

/** 쉬던 서버가 깨어나는 동안 보일 말 (앱 useSlow 와 같다) */
export const WAKING = k("서버를 깨우는 중 · 최대 1분");

/** 기다리는 일이 이만큼 길어졌는지 */
export function useSlow(waiting, afterMs = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = window.setTimeout(() => setSlow(true), afterMs);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting, afterMs]);
  return slow;
}
