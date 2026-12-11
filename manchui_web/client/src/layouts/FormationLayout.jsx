import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import FormationSplash from "../pages/Formation/FormationSplash";
import { FAVICON_SVG, SERVICE_NAME } from "../pages/Formation/formationBrand";
import "../pages/ClubRoom/clubMinimalTheme.css";
import "../pages/ClubRoom/clubPalette.css";
import "../pages/Formation/FormationApp.css";
import { ClubThemeContext, useClubTheme } from "../hooks/useClubTheme";
import { ScrollToTopOnRoute } from "../components/ScrollToTopOnRoute/ScrollToTopOnRoute";

/**
 * 대형 서비스(/formation) 바탕: 동아리방과 같은 색 · 테마(다크/라이트)를 쓰되 동아리 메뉴 없이 따로.
 * 로그인 계정은 동아리방과 같다.
 */
const FormationLayout = () => {
  const { theme, toggleTheme } = useClubTheme();
  // 탭 제목 · 파비콘은 서비스 것으로, 나가면 원래대로
  useEffect(() => {
    const before = document.title;
    document.title = SERVICE_NAME;
    const icon = document.querySelector('link[rel="icon"]');
    const beforeIcon = icon ? { href: icon.href, type: icon.type } : null;
    if (icon) {
      icon.type = "image/svg+xml";
      icon.href = `data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}`;
    }
    return () => {
      document.title = before;
      if (icon && beforeIcon) {
        icon.type = beforeIcon.type;
        icon.href = beforeIcon.href;
      }
    };
  }, []);
  return (
    <ClubThemeContext.Provider value={{ theme, toggleTheme }}>
      <ScrollToTopOnRoute />
      <div className="fmApp">
        <Outlet />
      </div>
      <FormationSplash />
    </ClubThemeContext.Provider>
  );
};

export default FormationLayout;
