import "./App.css";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./queries/queryClient";
import { ModalProvider } from "./hooks/ManchuiModal";
import { AppSettingsProvider } from "./context/AppSettingsContext";
import { AuthProvider } from "./context/AuthContext";

import ClubRoomLayout from "./layouts/ClubRoomLayout";
import ProtectedRoute from "./layouts/ProtectedRoute";
import FormationLayout from "./layouts/FormationLayout";
import AdminRoute from "./layouts/AdminRoute";
import RouteError from "./layouts/RouteError";

/**
 * 페이지 코드는 들어갈 때 받는다 (첫 화면 번들을 줄임).
 * 라우터가 다음 화면 코드를 받는 동안 지금 화면을 그대로 보여 줘서 로딩 화면이 깜빡이지 않는다.
 */
import { lazyPage as page, loadCode } from "./layouts/lazyPage";
import { loadWords } from "./i18n/formationLang";
import { FORMATION_SITE } from "./utils/formationSite";

/** 주소로 바로 들어왔을 때 첫 화면 코드를 받는 짧은 순간: 스피너 없이 배경만 */
const routeFallback = <div className="routeFallback" aria-hidden />;

/** 어느 화면에서 오류가 나도 앱 전체가 라우터의 영어 오류 화면으로 바뀌지 않게 */
const routeError = <RouteError />;

/** 대형을 따로 떼어 낸 웹으로 옮겼으면 /formation 아래의 주소는 모두 그쪽으로 보낸다 */
const movedFormation = {
  path: "/formation/*",
  lazy: page(() => import("./layouts/MovedFormation")),
  hydrateFallbackElement: routeFallback,
  errorElement: routeError,
};

const router = createBrowserRouter([
  {
    path: "/",
    // 공개 페이지에서만 쓰는 코드(motion · 3D 배경)와 CSS 를 동아리방 · 대형 · 관리자에서는 받지 않게 나눈다
    lazy: page(() => import("./layouts/MainLayout")),
    hydrateFallbackElement: routeFallback,
    errorElement: routeError,
    children: [
      { index: true, lazy: page(() => import("./pages/MainPage/MainPage")) },
      { path: "/contact", lazy: page(() => import("./pages/Contact/Contact")) },
      { path: "/privacy", lazy: page(() => import("./pages/Privacy/Privacy")) },
      { path: "/terms", lazy: page(() => import("./pages/Terms/Terms")) },
      { path: "/goods", lazy: page(() => import("./pages/Goods/Goods")) },
      { path: "/join", lazy: page(() => import("./pages/Join/Join")) },
      { path: "/join/check", lazy: page(() => import("./pages/Join/JoinCheck")) },
      { path: "/join/form", lazy: page(() => import("./pages/Join/JoinForm")) },
      // 어느 주소에도 안 맞을 때 (/club · /formation 아래는 그 서비스의 404 로 간다)
      { path: "*", handle: { notFound: true }, lazy: page(() => import("./pages/NotFound/NotFound")) },
    ],
  },
  {
    path: "/club",
    element: <ClubRoomLayout />,
    hydrateFallbackElement: routeFallback,
    errorElement: routeError,
    children: [
      { path: "login", lazy: page(() => import("./pages/ClubRoom/ClubLogin")) },
      { path: "auth/kakao/callback", lazy: page(() => import("./pages/ClubRoom/KakaoAuthCallback")) },
      {
        path: "reservation/share/:id",
        lazy: page(() => import("./pages/ClubRoom/Reservation/ReservationShare")),
      },
      /** 팀 연습 일정 공유: 로그인 없이 열람 */
      { path: "practice/share/:teamId", lazy: page(() => import("./pages/ClubRoom/Team/TeamPracticeShare")) },
      /** 웬투밋식 일정 투표: 계정 없이(게스트)도 응답 가능. 뒤에 팀 초대 값이 있으면 계정으로 응답하며 팀에 들어온다 */
      { path: "poll/:pollId/:inviteCode?", lazy: page(() => import("./pages/ClubRoom/Poll/PollRespond")) },
      { path: "*", handle: { notFound: true }, lazy: page(() => import("./pages/ClubRoom/NotFound/ClubNotFound")) },
      {
        element: <ProtectedRoute />,
        children: [
          { index: true, lazy: page(() => import("./pages/ClubRoom/ClubRoom")) },
          { path: "reservation", lazy: page(() => import("./pages/ClubRoom/Reservation/ReservationHome")) },
          { path: "recommend/new", lazy: page(() => import("./pages/ClubRoom/Recommend/RecommendEditor")) },
          { path: "recommend/:id/edit", lazy: page(() => import("./pages/ClubRoom/Recommend/RecommendEditor")) },
          { path: "recommend/:id", lazy: page(() => import("./pages/ClubRoom/Recommend/RecommendDetail")) },
          { path: "recommend", lazy: page(() => import("./pages/ClubRoom/Recommend/Recommend")) },
          {
            path: "mypage/recommendations/:kind",
            lazy: page(() => import("./pages/ClubRoom/Mypage/MypageSavedRecommendations")),
          },
          { path: "mypage/rooms", lazy: page(() => import("./pages/ClubRoom/Mypage/MypageRooms")) },
          { path: "mypage/helper", lazy: page(() => import("./pages/ClubRoom/helper/ClubHelperPage")) },
          { path: "mypage/reservations", lazy: page(() => import("./pages/ClubRoom/Mypage/MypageReservations")) },
          { path: "mypage/profile", lazy: page(() => import("./pages/ClubRoom/Mypage/EditProfile")) },
          { path: "mypage/username", lazy: page(() => import("./pages/ClubRoom/Mypage/EditUser")) },
          { path: "mypage/Identification", lazy: page(() => import("./pages/ClubRoom/Mypage/EditUser")) },
          { path: "mypage/password", lazy: page(() => import("./pages/ClubRoom/Mypage/EditUser")) },
          { path: "mypage", lazy: page(() => import("./pages/ClubRoom/Mypage/Mypage")) },
          { path: "team/join/:teamId/:inviteCode?", lazy: page(() => import("./pages/ClubRoom/Team/TeamJoin")) },
          {
            path: "team/:teamId/practice/new",
            lazy: page(() => import("./pages/ClubRoom/Team/TeamPracticeCreate")),
          },
          { path: "team/:teamId/poll/new", lazy: page(() => import("./pages/ClubRoom/Poll/PollCreate")) },
          {
            // 대형 편집기는 대형 서비스(/formation)로 옮겼다
            path: "team/:teamId/formation/:choreoId",
            lazy: page(() => import("./pages/Formation/home/LegacyFormationRedirect")),
          },
          { path: "team/new", lazy: page(() => import("./pages/ClubRoom/Team/TeamCreate")) },
          { path: "team/:teamId/settings", lazy: page(() => import("./pages/ClubRoom/Team/TeamSettings")) },
          { path: "team/:teamId", lazy: page(() => import("./pages/ClubRoom/Team/TeamDetail")) },
          { path: "team", lazy: page(() => import("./pages/ClubRoom/Team/TeamList")) },
        ],
      },
    ],
  },
  FORMATION_SITE ? movedFormation : {
    // 대형 서비스: 만취와 따로 된 서비스. 대형 앱과 같은 계정(구글 · 카카오 · Apple)을 쓴다. 동아리 계정과의 연동은 동아리방 마이페이지에서 한다.
    // 여기 화면에는 만취라는 이름을 쓰지 않는다
    path: "/formation",
    element: <FormationLayout />,
    // 한국어가 아니면 그 말의 낱말표를 받은 뒤에 그린다
    loader: async () => (await loadCode(() => loadWords())) ?? null,
    shouldRevalidate: () => false,
    hydrateFallbackElement: routeFallback,
    errorElement: routeError,
    children: [
      { path: "login", lazy: page(() => import("./pages/Formation/login/FormationLogin")) },
      { path: "auth", lazy: page(() => import("./pages/Formation/login/FormationReturn")) },
      { path: "about", lazy: page(() => import("./pages/Formation/about/FormationIntro")) },
      { path: "privacy", lazy: page(() => import("./pages/Formation/legal/FormationPrivacy")) },
      { path: "terms", lazy: page(() => import("./pages/Formation/legal/FormationTerms")) },
      // 만취의 404 로 넘어가지 않게 따로 둔다
      { path: "*", lazy: page(() => import("./pages/Formation/home/FormationNotFound")) },
      { path: "delete-account", lazy: page(() => import("./pages/Formation/legal/FormationDeleteAccount")) },
      {
        element: <ProtectedRoute loginPath="/formation/login" />,
        children: [
          { index: true, lazy: page(() => import("./pages/Formation/home/FormationHome")) },
          { path: "team/:teamId", lazy: page(() => import("./pages/Formation/home/FormationTeam")) },
          { path: "trash", lazy: page(() => import("./pages/Formation/home/FormationTrash")) },
          { path: "connections", lazy: page(() => import("./pages/Formation/home/FormationConnections")) },
          { path: "help", lazy: page(() => import("./pages/Formation/helper/FormationHelp")) },
          {
            // 개인 대형 (공유 링크면 ?key=)
            path: "me/:choreoId",
            lazy: page(() => import("./pages/ClubRoom/Team/Formation/FormationEditor")),
          },
          {
            path: "team/:teamId/:choreoId",
            lazy: page(() => import("./pages/ClubRoom/Team/Formation/FormationEditor")),
          },
        ],
      },
    ],
  },
  {
    path: "/admin",
    element: <AdminRoute />,
    hydrateFallbackElement: routeFallback,
    errorElement: routeError,
    children: [
      {
        lazy: page(() => import("./pages/Admin/AdminLayout")),
        children: [
          { index: true, lazy: page(() => import("./pages/Admin/AdminHome")) },
          { path: "join", lazy: page(() => import("./pages/Admin/AdminJoin")) },
          { path: "member", lazy: page(() => import("./pages/Admin/AdminMember")) },
          { path: "team", lazy: page(() => import("./pages/Admin/AdminTeam")) },
          { path: "practice-place", lazy: page(() => import("./pages/Admin/AdminPracticePlace")) },
          {
            path: "reservation",
            lazy: page(() => import("./pages/Admin/AdminReservationLayout")),
            children: [
              { index: true, lazy: page(() => import("./pages/Admin/AdminReservation")) },
              { path: "limits", lazy: page(() => import("./pages/Admin/AdminReservationLimitsPage")) },
            ],
          },
          { path: "recommendation", lazy: page(() => import("./pages/Admin/AdminRecommend")) },
          { path: "lottery", lazy: page(() => import("./pages/Admin/AdminLottery")) },
          { path: "setting", lazy: page(() => import("./pages/Admin/AdminSetting")) },
          { path: "archive", lazy: page(() => import("./pages/Admin/AdminArchive")) },
        ],
      },
    ],
  },
]);

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ModalProvider>
        <AppSettingsProvider>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </AppSettingsProvider>
      </ModalProvider>
    </QueryClientProvider>
  );
}

export default App;
