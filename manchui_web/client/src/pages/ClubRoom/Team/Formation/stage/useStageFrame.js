import { useCallback, useSyncExternalStore } from "react";

const never = () => () => {};
const none = () => null;

/**
 * 지금 무대 모습 (model/stageFrames.js). 재생 · 이동 중에는 프레임마다 다시 그리므로 꼭 필요한 작은 조각에서만 쓴다.
 * frames 가 없으면 구독하지 않는다
 */
export function useStageFrame(frames) {
  const read = frames?.get ?? none;
  return useSyncExternalStore(frames?.subscribe ?? never, read, read);
}

/** 무대 모습에서 뽑은 값이 바뀔 때만 다시 그린다 */
export function useFrameValue(frames, pick) {
  const read = () => pick(frames.get());
  return useSyncExternalStore(frames.subscribe, read, read);
}

/** 그릴 것이 많은 것(동선)은 ms 마다 한 번만. 움직임이 끝나면 마지막 모습을 꼭 그린다 */
export function useSlowStageFrame(frames, ms) {
  const subscribe = useCallback(
    (fn) => {
      let last = 0;
      let timer = null;
      const run = () => {
        timer = null;
        last = performance.now();
        fn();
      };
      const off = frames.subscribe(() => {
        if (timer != null) return;
        const left = last + ms - performance.now();
        if (left <= 0) run();
        else timer = setTimeout(run, left);
      });
      return () => {
        off();
        clearTimeout(timer);
      };
    },
    [frames, ms],
  );
  return useSyncExternalStore(subscribe, frames.get, frames.get);
}
