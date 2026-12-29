import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import FormationAuthProvider from "../pages/Formation/shell/FormationAuthProvider";
import FormationHelper from "../pages/Formation/helper/FormationHelper";
import FormationSplash from "../pages/Formation/shell/FormationSplash";
import { FAVICON_SVG, SERVICE_NAME } from "../pages/Formation/shell/formationBrand";
import "../pages/ClubRoom/clubMinimalTheme.css";
import "../pages/ClubRoom/clubPalette.css";
import "../pages/Formation/FormationApp.css";
import { ClubThemeContext, useClubTheme } from "../hooks/useClubTheme";
import { useJellyButtons } from "../hooks/useJellyButtons";
import { useFormationLang } from "../i18n/formationLang";
import { seoFor } from "../seo/seoPages";
import { ScrollToTopOnRoute } from "../components/ScrollToTopOnRoute/ScrollToTopOnRoute";

/**
 * 대형 서비스(/formation) 바탕: 동아리방과 같은 색 · 테마(다크/라이트)를 쓰되 동아리 메뉴 없이 따로.
 * 로그인도 따로다 (FormationAuthProvider).
 */
const FormationLayout = () => {
  const { theme, toggleTheme } = useClubTheme();
  useJellyButtons();
  const lang = useFormationLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = "ko";
    };
  }, [lang]);
  // 탭 제목 · 파비콘은 서비스 것으로, 나가면 만취 웹의 것으로
  // (이 주소로 바로 들어왔으면 처음 받은 HTML 부터 서비스 것이라, 들어올 때의 값으로 되돌리지 않는다)
  useEffect(() => {
    document.title = SERVICE_NAME;
    const icon = document.querySelector('link[rel="icon"]');
    if (icon) {
      icon.type = "image/svg+xml";
      icon.href = `data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}`;
    }
    return () => {
      document.title = seoFor("/").title;
      if (icon) {
        icon.type = "image/png";
        icon.href = "/favicon.png?v=2";
      }
    };
  }, []);
  return (
    <ClubThemeContext.Provider value={{ theme, toggleTheme }}>
      <ScrollToTopOnRoute />
      <div className="fmApp">
        <FormationAuthProvider>
          {/* 말을 바꾸면 화면을 새로 그린다 */}
          <Outlet key={lang} />
          <FormationHelper key={`helper-${lang}`} />
        </FormationAuthProvider>
      </div>
      <FormationSplash />
    </ClubThemeContext.Provider>
  );
};

export default FormationLayout;
