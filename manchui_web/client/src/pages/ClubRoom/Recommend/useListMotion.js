import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

const reduceMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * 목록 움직임:
 * - 새로 나타난 항목만 들어오는 애니메이션 (그대로 남은 항목은 다시 재생하지 않음)
 * - 남은 항목은 자리가 바뀌면 옛 자리에서 새 자리로 미끄러진다 (FLIP)
 * frozen 이면(새 결과를 받는 중 이전 결과를 보여 줄 때) 아무것도 바꾸지 않는다.
 * 항목 요소에는 data-flip-id 를 붙여야 한다.
 */
export function useListMotion(ids, frozen = false, resetKey = "") {
  const containerRef = useRef(null);
  const prevIdsRef = useRef(null);
  const offsetsRef = useRef(new Map());
  const runningRef = useRef(new WeakMap());
  const idsKey = ids.join("|");
  const lastResetRef = useRef(resetKey);

  const entering = useMemo(() => {
    if (frozen) return new Set();
    const prev = prevIdsRef.current;
    if (!prev) return new Set(ids);
    return new Set(ids.filter((id) => !prev.has(id)));
    // idsKey 가 ids 내용을 대신한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, frozen]);

  useEffect(() => {
    if (!frozen) prevIdsRef.current = new Set(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, frozen]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) {
      // 목록이 사라졌다(빈 화면 · 스켈레톤) 다시 나오면 옛 위치와 비교하지 않도록 비운다
      offsetsRef.current = new Map();
      return;
    }
    if (frozen) return;
    // 보기 방식(목록 ↔ 그리드)이 바뀌면 자리 이동 애니메이션 없이 새로 잰다
    if (lastResetRef.current !== resetKey) {
      lastResetRef.current = resetKey;
      offsetsRef.current = new Map();
    }
    const next = new Map();
    const animate = !reduceMotion();
    el.querySelectorAll("[data-flip-id]").forEach((node) => {
      const id = node.dataset.flipId;
      // 화면 스크롤과 무관하게 목록 안에서의 위치로 비교
      const top = node.offsetTop;
      const left = node.offsetLeft;
      next.set(id, { top, left });
      const prev = offsetsRef.current.get(id);
      const dy = prev ? prev.top - top : 0;
      const dx = prev ? prev.left - left : 0;
      if (animate && prev && (Math.abs(dy) > 1 || Math.abs(dx) > 1) && node.animate) {
        runningRef.current.get(node)?.cancel(); // 빠르게 연달아 바뀌면 이전 이동은 끊고 새로
        const anim = node.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
          { duration: 360, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
        runningRef.current.set(node, anim);
      }
    });
    offsetsRef.current = next;
  }, [idsKey, frozen, resetKey]);

  return { containerRef, entering };
}
