import { useEffect } from "react";
import { Outlet, useLocation, useMatches } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import { ScrollToTopOnRoute } from "../components/ScrollToTopOnRoute/ScrollToTopOnRoute";
import Loading from "../components/Loading/Loading";
import PreparingPage from "./PreparingPage";
import { useAppSettings } from "../context/AppSettingsContext";
import RouteSeo from "../seo/RouteSeo";
import LineVeil from "../components/LineVeil/LineVeil";
import ParticleStage from "../components/ParticleStage/ParticleStage";

const JOIN_PATHS = ["/join", "/join/check", "/join/form"];
/** 뒤에 선과 점 무대가 깔리는 페이지와 거기 놓이는 것 (LineVeil · ParticleStage) */
const STAGE_VIEWS = {
  "/": "home",
  "/join": "join",
  "/join/check": "join",
  "/contact": "contact",
  "/goods": "goods",
};

const MainLayout = () => {
  const location = useLocation();
  const { joinConfig, joinConfigLoading, joinConfigLoaded, ensureJoinConfigLoaded } =
    useAppSettings();
  const isJoinPath = JOIN_PATHS.some(
    (p) => location.pathname === p || location.pathname.startsWith(p + "/"),
  );

  /** 없는 주소 (App.jsx 의 handle) */
  const notFound = useMatches().some((match) => match.handle?.notFound);

  // 어느 페이지로 들어와도 한 번은 새 설정을 받는다: 저장해 둔 '준비 중'이 공개 뒤에도 남지 않게.
  // (못 받았으면 가입 쪽으로 갈 때 다시 받는다)
  useEffect(() => {
    void ensureJoinConfigLoaded();
  }, [isJoinPath, ensureJoinConfigLoaded]);

  // 다른 공개 페이지로 먼저 들어왔어도 홈으로는 바로 넘어가게 미리 받아 둔다
  useEffect(() => {
    void import("../pages/MainPage/MainPage").catch(() => {});
  }, []);

  const showPreparing =
    joinConfigLoaded && joinConfig.siteRestricted && !isJoinPath && !notFound;
  const navbarSiteRestricted = joinConfigLoaded ? joinConfig.siteRestricted : false;
  const navbarAssistantEnabled = joinConfigLoaded
    ? joinConfig.assistantEnabled
    : true;

  const path = location.pathname.replace(/\/+$/, "") || "/";
  const stageView = showPreparing ? null : notFound ? "notFound" : (STAGE_VIEWS[path] ?? null);

  return (
    <div className="layout-wrapper">
      <ScrollToTopOnRoute />
      <RouteSeo />
      <ParticleStage view={stageView} toAct={location.hash === "#session"} />
      <LineVeil view={stageView} />
      <Navbar
        siteRestricted={navbarSiteRestricted}
        assistantEnabled={navbarAssistantEnabled}
      />
      {isJoinPath && !notFound && joinConfigLoading ? (
        <div className="join-route-loading">
          <Loading overlay={false} size="sm" />
        </div>
      ) : showPreparing ? (
        <PreparingPage variant="main" />
      ) : (
        <Outlet />
      )}
      <Footer />
    </div>
  );
};

export default MainLayout;
