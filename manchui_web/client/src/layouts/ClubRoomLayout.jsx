import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation, useMatches } from "react-router-dom";
import ClubRoomNavbar from "../pages/ClubRoom/ClubRoomNavbar";
import { useHelper } from "../pages/Formation/helper/helper";
import ClubHelper from "../pages/ClubRoom/helper/ClubHelper";
import ClubSeat from "../pages/ClubRoom/helper/ClubSeat";
import "../pages/ClubRoom/clubMinimalTheme.css";
import "../pages/ClubRoom/clubPalette.css";
import "../pages/ClubRoom/clubLookNext.css";
import { useClubScroll } from "../hooks/useClubScroll";
import { ClubThemeContext, useClubTheme } from "../hooks/useClubTheme";
import { useJellyButtons } from "../hooks/useJellyButtons";
import { ScrollToTopOnRoute } from "../components/ScrollToTopOnRoute/ScrollToTopOnRoute";
import Loading from "../components/Loading/Loading";
import PreparingPage from "./PreparingPage";
import { useAppSettings } from "../context/AppSettingsContext";
import { useAuth } from "../context/AuthContext";
import InstallAppNotice from "../components/InstallAppNotice/InstallAppNotice";
import { loadTeamCardFonts } from "./teamCardFonts";

/** 공개 예약 공유 링크만 어시스턴트 비활성화 시에도 표시 */
function isReservationSharePath(pathname) {
  return /^\/club\/reservation\/share\/[^/]+$/.test(pathname);
}

/** 팀 연습 일정 공유 링크: 비회원도 열 수 있는 공개 페이지 */
function isPracticeSharePath(pathname) {
  return /^\/club\/practice\/share\/[^/]+\/?$/.test(pathname);
}

/** 일정 투표 링크: 비회원도 열 수 있는 공개 페이지. 뒤에 팀 초대 값이 붙기도 한다 */
function isPollPath(pathname) {
  return /^\/club\/poll\/[^/]+(?:\/[^/]+)?\/?$/.test(pathname);
}

/** 연습 생성(시간 정하기) 화면: 하단에 만들기 바가 붙으므로 탭바를 숨긴다 */
function isPracticeCreatePath(pathname) {
  return /^\/club\/team\/[^/]+\/practice\/new\/?$/.test(pathname);
}

/** 대형 편집기: 전체 화면을 쓰므로 하단 탭·PC 사이드바를 모두 숨긴다 */
function isFormationEditorPath(pathname) {
  return /^\/club\/team\/[^/]+\/formation\/[^/]+\/?$/.test(pathname);
}

/** 팀 초대를 받는 화면: 메뉴도 도우미도 없이 초대만 보여 준다 */
function isTeamJoinPath(pathname) {
  return pathname.includes("/club/team/join");
}

/** 홈 룩을 적용하는 페이지 (팀 페이지는 아직 제외) */
function isNextLookPath(pathname) {
  return /^\/club\/(mypage|recommend|reservation)(\/|$)/.test(pathname);
}

/** 예약 페이지는 데스크톱에서 600px 열 대신 전체 폭 사용 */
function isWideBodyPath(pathname) {
  return /^\/club\/reservation\/?$/.test(pathname) || isPollPath(pathname);
}

/** 설치 안내. 도우미가 버튼을 가리키는 동안에는 치운다: 아래쪽 버튼을 덮는다 */
const QuietInstallNotice = () => <InstallAppNotice hidden={useHelper((now) => now.out)} />;

const ClubRoomLayout = () => {
  const { theme, toggleTheme } = useClubTheme();
  useJellyButtons(true);
  const bodyScroll = useClubScroll();
  const location = useLocation();
  const {
    joinConfigLoading,
    joinConfigLoaded,
    siteRestricted,
    assistantEnabled,
    ensureJoinConfigLoaded,
  } = useAppSettings();
  const { user } = useAuth();
  const pollPage = isPollPath(location.pathname);
  const practiceSharePage = isPracticeSharePath(location.pathname);
  const shareOnly =
    isReservationSharePath(location.pathname) || pollPage || practiceSharePage;
  /** 없는 주소 (App.jsx 의 handle) */
  const notFound = useMatches().some((match) => match.handle?.notFound);
  const wideBody = isWideBodyPath(location.pathname);
  // 비로그인 게스트가 투표 링크나 없는 주소로 들어오면 어시스턴트 탭은 숨긴다
  const hideBottomNav =
    location.pathname === "/club/login" ||
    isFormationEditorPath(location.pathname) ||
    ((pollPage || practiceSharePage || notFound) && !user);
  /** 일정 종합 · 연습 생성 화면: 모바일 하단 탭바만 숨김 (PC 사이드바는 그대로) */
  const hideMobileTabBar = pollPage || isPracticeCreatePath(location.pathname);

  // 공유 링크는 설정을 받지 않고 바로 연다. 단, 저장해 둔 값이 '준비 중'이면 이미 풀렸을 수 있어 새로 받는다
  useEffect(() => {
    if (!shareOnly || siteRestricted) {
      void ensureJoinConfigLoaded();
    }
  }, [shareOnly, siteRestricted, ensureJoinConfigLoaded]);

  useEffect(loadTeamCardFonts, []);

  /** 홈과 같은 룩(clubLookNext.css)을 쓰는 페이지: body 에 표시해서 모달·시트(portal)까지 같이 바뀌게 한다 */
  const nextLook = !shareOnly && isNextLookPath(location.pathname);
  /*
   * 룩 표시(body[data-club-look])는 화면을 그리기 전에 바꾼다.
   * 홈 · 팀(다른 룩) → 예약 · 추천 · 마이로 오면 룩이 바뀌는데, 자식(하단 탭 알약 위치 계산 등)의
   * layout effect 가 먼저 돌며 새 화면 스타일을 옛 룩으로 한 번 계산해 버린다. 그 뒤 룩이 바뀌면
   * 버튼 · 칸의 transition 이 돌아 빨강 → 흰색으로 번지며 튀었다.
   * 그래서 룩이 바뀌는 순간에만 전환 효과를 끈다(data-club-look-switching, 두 프레임 뒤 해제).
   */
  useLayoutEffect(() => {
    const body = document.body;
    const has = body.dataset.clubLook === "next";
    if (has === nextLook) return undefined;
    body.dataset.clubLookSwitching = "";
    if (nextLook) body.dataset.clubLook = "next";
    else delete body.dataset.clubLook;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        delete body.dataset.clubLookSwitching;
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      delete body.dataset.clubLookSwitching;
    };
  }, [nextLook]);
  // 어시스턴트를 떠나면 룩 표시를 지운다
  useLayoutEffect(
    () => () => {
      delete document.body.dataset.clubLook;
    },
    [],
  );

  /** 모바일: 하단 탭 / PC(1024px+): 왼쪽 사이드바 */
  const showNav = assistantEnabled && !hideBottomNav;

  const waiting = joinConfigLoading && !shareOnly;

  if (!waiting && joinConfigLoaded && siteRestricted) {
    return (
      <div className="clubRoomLayout preparingWrapper">
        <PreparingPage variant="club" reason="siteRestricted" />
      </div>
    );
  }

  if (!waiting && joinConfigLoaded && assistantEnabled === false && !shareOnly) {
    return (
      <div className="clubRoomLayout preparingWrapper">
        <PreparingPage variant="club" reason="assistantDisabled" />
      </div>
    );
  }

  const page = waiting ? (
    <div className="clubRoomLayout preparingWrapper" data-spot-wait>
      <Loading overlay={false} size="sm" />
    </div>
  ) : (
    <div
      className={[
        "clubRoomLayout",
        showNav && "clubRoomLayout--withNav",
        hideMobileTabBar && "clubRoomLayout--noTabBar",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {showNav ? <ClubRoomNavbar /> : null}
      <div
        {...bodyScroll}
        className={[
          "clubRoombody",
          (hideBottomNav || hideMobileTabBar) && "clubRoombody--noBottomNav",
          wideBody && "clubRoombody--wide",
        ]
          .filter(Boolean)
          .join(" ")}
        data-spot-page
      >
        {showNav && !isTeamJoinPath(location.pathname) ? <ClubSeat /> : null}
        <Outlet />
      </div>
      {/* 설치 안내: 로그인한 사람, 하단 탭이 보이는 일반 화면에서만 */}
      {user && showNav && !hideMobileTabBar && !shareOnly ? <QuietInstallNotice /> : null}
    </div>
  );
  // 공유 링크에서 다른 화면으로 가면 그때 설정을 받는다. 도우미는 그동안에도 놓아 둔다: 내리면 하던 안내가 끊긴다
  return (
    <ClubThemeContext.Provider value={{ theme, toggleTheme }}>
      {waiting ? null : <ScrollToTopOnRoute />}
      {page}
      <ClubHelper />
    </ClubThemeContext.Provider>
  );
};

export default ClubRoomLayout;
