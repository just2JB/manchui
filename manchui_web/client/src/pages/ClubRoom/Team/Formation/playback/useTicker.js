import { useSyncExternalStore } from "react";

/** 시계(model/ticker.js)에서 pick 한 값이 바뀔 때만 다시 그린다 (예: 초가 바뀔 때만) */
export function useTicker(ticker, pick) {
  const read = () => pick(ticker.get());
  return useSyncExternalStore(ticker.subscribe, read, read);
}
