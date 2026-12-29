import { useEffect, useRef, useState } from "react";
import { useSlow } from "../../../hooks/useSlow";

/**
 * 고른 회사의 로그인 화면으로 떠난다. 떠나지 못하면 start 가 오류를 던진다.
 * go(provider, hasLeft): 서버를 깨우고 옮겨 가는 일. 깨우는 사이 이 화면을 떠났으면(hasLeft) 옮겨 가지 않고, 오류도 알리지 않는다.
 * busy: 누른 회사, slow: 서버가 깨어나기를 오래 기다리는 중
 */
export function useProviderTrip(go) {
  const [busy, setBusy] = useState(null); // "kakao" | "google" | "apple"
  const slow = useSlow(busy !== null);

  // 로그인 회사의 화면에서 뒤로 돌아오면 멈춰 둔 화면이 그대로 뜬다: 단추를 다시 쓸 수 있게
  useEffect(() => {
    const onShow = (event) => event.persisted && setBusy(null);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const start = async (provider) => {
    setBusy(provider);
    try {
      await go(provider, () => left.current);
    } catch (error) {
      if (left.current) return;
      setBusy(null);
      throw error;
    }
  };
  return { busy, slow, start };
}
