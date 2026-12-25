import { useCallback, useRef, useState } from "react";

/** 이만큼은 가려져도 '더 있다'로 보지 않는다 (상자 여백 · 반올림) */
const EDGE_PX = 8;

/** 지금 보이는 날짜 칸 수만큼 넘길 거리. 시간 열은 고정이라 뺀다 */
export function pageStep({ viewWidth, frozenWidth, pitch }) {
  if (!(pitch > 0)) return 0;
  return Math.max(1, Math.floor((viewWidth - frozenWidth) / pitch)) * pitch;
}

/**
 * 옆으로 넘기는 일정 표: 양옆에 날짜가 더 있는지(가장자리 흐림 · 화살표)와 한 화면씩 넘기기.
 * 돌려준 ref 를 스크롤 상자(.pollGridScroll)에 붙인다.
 */
export function usePollGridScroll() {
  const nodeRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const ref = useCallback((node) => {
    if (!node) return undefined;
    nodeRef.current = node;
    const update = () => {
      const max = node.scrollWidth - node.clientWidth;
      const left = node.scrollLeft > EDGE_PX;
      const right = node.scrollLeft < max - EDGE_PX;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    update();
    // 탭으로 숨었다 보이거나 화면 폭이 바뀌면 다시 잰다. 상자 크기는 그대로인데
    // 안의 표만 넓어지는 경우(날짜 수 · 글꼴이 바뀜)도 있어 표도 함께 본다
    const observer = new ResizeObserver(update);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    node.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
      if (nodeRef.current === node) nodeRef.current = null;
    };
  }, []);

  const step = useCallback((direction) => {
    const node = nodeRef.current;
    const heads = node?.querySelectorAll(".pollGrid__dateHead") ?? [];
    if (!node || heads.length === 0) return;
    const first = heads[0].getBoundingClientRect();
    const pitch =
      heads.length > 1 ? heads[1].getBoundingClientRect().left - first.left : first.width;
    // 상자 왼쪽 끝부터 고정된 시간 열 끝까지 + 칸 사이 틈
    const corner = node.querySelector(".pollGrid__corner")?.getBoundingClientRect();
    const frozenWidth =
      Math.max(0, corner ? corner.right - node.getBoundingClientRect().left : 0) +
      (pitch - first.width);
    const distance = pageStep({ viewWidth: node.clientWidth, frozenWidth, pitch });
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    node.scrollBy({ left: direction * distance, behavior: reduce ? "auto" : "smooth" });
  }, []);

  return { ref, edges, step };
}
