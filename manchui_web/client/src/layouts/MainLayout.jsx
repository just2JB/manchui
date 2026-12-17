import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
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

  useEffect(() => {
    if (isJoinPath) {
      void ensureJoinConfigLoaded();
    }
  }, [isJoinPath, ensureJoinConfigLoaded]);

  const showPreparing =
    joinConfigLoaded && joinConfig.siteRestricted && !isJoinPath;
  const navbarSiteRestricted = joinConfigLoaded ? joinConfig.siteRestricted : false;
  const navbarAssistantEnabled = joinConfigLoaded
    ? joinConfig.assistantEnabled
    : true;

  const path = location.pathname.replace(/\/+$/, "") || "/";
  const stageView = showPreparing ? null : (STAGE_VIEWS[path] ?? null);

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
      {isJoinPath && joinConfigLoading ? (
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
