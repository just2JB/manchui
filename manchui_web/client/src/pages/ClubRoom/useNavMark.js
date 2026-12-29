import { useLayoutEffect, useRef } from "react";
import { createGum } from "../../utils/gum";
import { isReducedMotion } from "../../utils/jelly";

/**
 * squeeze: 멈출 때 찌그러지는 길이(px, 탭의 그림을 자르지 않을 만큼), wallsOf: 표시가 넘어가지 못하는 양 끝.
 * side 의 표시는 세워 둔 것이라 두께가 줄의 폭이다. row 는 GumTabs 의 버튼들
 */
const KINDS = {
  bar: {
    item: ".ClubRoomBottomNav__item",
    squeeze: 7,
    spotOf: (tab) => ({ start: tab.offsetLeft, end: tab.offsetLeft + tab.offsetWidth }),
    thickOf: (tab) => tab.offsetHeight,
    wallsOf: (box) => ({ start: 3, end: box.offsetWidth - 3 }),
  },
  side: {
    item: ".ClubRoomSideNav__item",
    squeeze: 6,
    spotOf: (tab) => ({ start: tab.offsetTop, end: tab.offsetTop + tab.offsetHeight }),
    thickOf: (tab) => tab.offsetWidth,
  },
  row: {
    item: ":scope > button",
    squeeze: 6,
    spotOf: (tab) => ({ start: tab.offsetLeft, end: tab.offsetLeft + tab.offsetWidth }),
    thickOf: (tab) => tab.offsetHeight,
    topOf: (tab) => tab.offsetTop,
    wallsOf: (box) => ({ start: 1, end: box.offsetWidth - 1 }),
  },
};

/** 표시의 모양: 모서리는 탭과 같게 (알약은 두께의 절반) */
function shapeOf(tab, thick) {
  return { thick, corner: Math.min(thick / 2, parseFloat(getComputedStyle(tab).borderTopLeftRadius)) };
}

/**
 * 하단 탭은 고른 버튼에 이름이 생기며 나머지가 밀려난다: 이전 위치에서 새 위치로 미끄러지게 (FLIP).
 * 이전 위치에 놓는 동안에도 색은 서서히 바뀐다 (transition 의 첫째인 transform 만 뺀다)
 */
function slideOthers(box, tabs, spots, before) {
  tabs.forEach((tab, i) => {
    const dx = before[i].start - spots[i].start;
    if (!dx) return;
    tab.style.transitionProperty = "--none, color, background";
    tab.style.transform = `translateX(${dx}px)`;
  });
  void box.offsetWidth; // 시작 위치를 확정
  for (const tab of tabs) {
    tab.style.transitionProperty = "";
    tab.style.transform = "";
  }
}

/**
 * 고른 탭의 표시(Gum)를 새 탭 자리로 떡처럼 늘이며 옮긴다. 첫 표시와 크기 변경, 움직임 줄이기에서는 바로 놓는다.
 * boxRef: 탭들을 담은 요소. 감췄다 다시 보이면(hidden) 처음부터 다시 놓는다
 */
export function useNavMark(boxRef, markRef, activeIndex, hidden, kind) {
  const gumRef = useRef(null);
  const lastRef = useRef(null); // { index, spots }: 지난번에 놓은 자리

  useLayoutEffect(() => {
    const box = boxRef.current;
    const mark = markRef.current;
    if (!box || !mark) return undefined;
    const { item, squeeze, spotOf, thickOf, topOf, wallsOf } = KINDS[kind];
    if (gumRef.current?.root !== mark) {
      gumRef.current = createGum(mark);
      lastRef.current = null;
    }
    const gum = gumRef.current;
    const tabs = [...box.querySelectorAll(item)];
    const put = (animate) => {
      const tab = tabs[activeIndex];
      mark.style.opacity = tab ? "1" : "0";
      const thick = tab ? thickOf(tab) : 0;
      if (!thick) return; // 고른 탭이 없거나, 이 화면 크기에서는 감춘 막대다
      if (topOf) mark.style.top = `${topOf(tab)}px`;
      if (animate) gum.move(spotOf(tab), shapeOf(tab, thick), squeeze, wallsOf?.(box));
      else gum.place(spotOf(tab), shapeOf(tab, thick));
    };

    const last = lastRef.current;
    const spots = tabs.map(spotOf);
    lastRef.current = { index: activeIndex, spots };
    const moves = Boolean(last) && last.index !== activeIndex && !isReducedMotion();
    if (moves && kind === "bar") slideOthers(box, tabs, spots, last.spots);
    if (moves) box.dataset.moved = "";
    put(moves && last.index >= 0);

    // ResizeObserver 는 크기가 그대로여도 observe 직후 한 번 부른다 (감춘 막대는 브라우저마다 다르다).
    // 그때 다시 놓으면 방금 시작한 움직임이 끊긴다
    // 도우미의 자리가 생기거나 없어지면 막대는 그대로여도 탭들이 밀려난다
    const sizeOf = () => `${box.offsetWidth}x${box.offsetHeight}x${tabs.length ? spotOf(tabs.at(-1)).end : 0}`;
    let size = sizeOf();
    const ro = new ResizeObserver(() => {
      if (sizeOf() === size) return;
      size = sizeOf();
      lastRef.current = { index: activeIndex, spots: tabs.map(spotOf) };
      put(false);
    });
    for (const one of [box, ...tabs]) ro.observe(one);
    return () => ro.disconnect();
  }, [boxRef, markRef, activeIndex, hidden, kind]);
}
