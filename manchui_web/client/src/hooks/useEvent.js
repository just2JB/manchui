import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * 늘 같은 함수. 부르면 마지막으로 그린 때의 fn 을 부른다.
 * memo 한 조각에 넘기는 함수용이다: 바깥을 다시 그려도 그 조각까지 다시 그리지 않게. 그리는 중에는 부르지 않는다.
 */
export default function useEvent(fn) {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args) => latest.current(...args), []);
}
