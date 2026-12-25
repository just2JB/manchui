import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * 동아리방의 스크롤은 창이 아니라 본문(.clubRoombody) 안에서 일어난다. 본문에 돌려준 것을 펼쳐 넣는다.
 * 새 화면은 맨 위에서 열고, 뒤로 · 앞으로 가면 보던 자리에서 연다. 탭처럼 같은 화면의 주소만 바꾸면 그대로 둔다
 */
export function useClubScroll() {
  const { key, pathname } = useLocation();
  const type = useNavigationType();
  const ref = useRef(null);
  /** 방문한 화면(key)마다 보던 자리 */
  const seen = useRef({ pathname, tops: new Map() });

  useLayoutEffect(() => {
    const { current: body } = ref;
    const { current: last } = seen;
    const sameScreen = type === "REPLACE" && last.pathname === pathname;
    last.pathname = pathname;
    if (!body) return;
    if (!sameScreen) body.scrollTop = type === "POP" ? (last.tops.get(key) ?? 0) : 0;
    last.tops.set(key, body.scrollTop);
  }, [key, pathname, type]);

  return { ref, onScroll: (event) => seen.current.tops.set(key, event.currentTarget.scrollTop) };
}

/** 지금 보는 동아리방 화면의 맨 위로 부드럽게 올린다 */
export const scrollClubToTop = () =>
  document.querySelector(".clubRoombody")?.scrollTo({ top: 0, behavior: "smooth" });
