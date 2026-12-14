import React, { useLayoutEffect } from "react";
import { Outlet } from "react-router-dom";
import AdminNavbar from "./AdminNavbar";
import "./AdminLayout.css";
import "../ClubRoom/clubPalette.css";
import "../ClubRoom/clubLookNext.css";
import "./adminLook.css";
import { useClubTheme } from "../../hooks/useClubTheme";
import { useAuth } from "../../context/AuthContext";

const AdminLayout = () => {
  const { user } = useAuth();
  // 어시스턴트와 같은 테마 설정(다크/라이트)을 body 에 적용 → adminLook.css 팔레트가 따라감
  const { theme, toggleTheme } = useClubTheme();
  // 동아리방 새 룩(clubLookNext.css)도 켜서, 같이 쓰는 예약 달력·시간 막대·시트가 예약 페이지와 똑같이 보이게
  // layout effect 여야 한다: 뒤로 가기로 예약·추천·마이로 갈 때 이 정리가 동아리방이 표시를 붙인 *뒤에* 돌면
  // 표시가 지워져 옛 룩이 보였다 (layout 정리는 새 화면의 layout effect 보다 먼저 돈다)
  useLayoutEffect(() => {
    document.body.dataset.clubLook = "next";
    return () => {
      delete document.body.dataset.clubLook;
    };
  }, []);

  return (
    <div className="admin-layout">
      <AdminNavbar user={user} theme={theme} onToggleTheme={toggleTheme} />
      <main className="admin-layout__main">
        <Outlet context={{ user }} />
      </main>
    </div>
  );
};

export default AdminLayout;
