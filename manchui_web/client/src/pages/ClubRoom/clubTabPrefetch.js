import { serverUrl } from "../../api/apiClient";
import { clubKeys } from "../../queries/clubQueryKeys";
import { fetchAllReservations, fetchMyReservations } from "../../queries/clubFetchers";

/**
 * 탭 화면 코드 · 데이터 미리 받기.
 * 예약 탭은 화면 코드 → 예약 데이터 순서로 두 번 바뀌어 보였다(특히 홈 · 팀에서 넘어올 때).
 * 다른 탭에 있는 동안(유휴 시간) · 탭에 손을 올렸을 때 미리 받아 두면 들어가자마자 완성된 화면이 뜬다.
 * import 경로는 App.jsx 의 lazy 와 같은 모듈이라 같은 파일(청크)을 재사용한다.
 */
const PAGE_LOADERS = {
  "/club/reservation": () => import("./Reservation/ReservationHome"),
  "/club/recommend": () => import("./Recommend/Recommend"),
  "/club/mypage": () => import("./Mypage/Mypage"),
  "/club/team": () => import("./Team/TeamList"),
};

const loaded = new Set();

export function prefetchClubTab(path, queryClient, userId) {
  const load = PAGE_LOADERS[path];
  if (load && !loaded.has(path)) {
    loaded.add(path);
    load().catch(() => loaded.delete(path));
  }
  if (path === "/club/reservation" && queryClient && serverUrl) {
    // 이미 신선한 캐시가 있으면 prefetchQuery 는 다시 받지 않는다
    void queryClient.prefetchQuery({
      queryKey: clubKeys.reservationsAll(),
      queryFn: fetchAllReservations,
    });
    if (userId) {
      void queryClient.prefetchQuery({
        queryKey: clubKeys.reservationsMine(userId),
        queryFn: fetchMyReservations,
      });
    }
  }
}

/** 화면이 한가해지면 실행 (지원 안 하면 잠시 뒤) */
export function whenIdle(fn) {
  if (typeof window === "undefined") return () => {};
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(fn, { timeout: 2500 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, 1200);
  return () => window.clearTimeout(id);
}
