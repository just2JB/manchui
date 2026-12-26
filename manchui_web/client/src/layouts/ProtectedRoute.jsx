import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { t } from "../pages/ClubRoom/Team/Formation/model/i18n";

/** loginPath: 로그인 안 됐을 때 보낼 화면 (대형 서비스는 /formation/login) */
const ProtectedRoute = ({ loginPath = "/club/login" }) => {
  const { user, sessionReady } = useAuth();
  const location = useLocation();

  if (!sessionReady) {
    return (
      <div className="club-route-session-pending" aria-busy="true">
        {t("확인 중…")}
      </div>
    );
  }

  if (!user) {
    const from = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`${loginPath}?from=${encodeURIComponent(from)}`}
        replace
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
