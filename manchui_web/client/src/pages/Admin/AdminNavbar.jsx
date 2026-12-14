import React, { useEffect, useState } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  IoAlbumsOutline,
  IoClose,
  IoGridOutline,
  IoLogOutOutline,
  IoMoonOutline,
  IoSunnyOutline,
} from "react-icons/io5";
import apiClient from "../../api/apiClient";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { useAuth } from "../../context/AuthContext";
import { ADMIN_NAV_GROUPS, ADMIN_TABS, currentAdminItem } from "./adminNav";
import "./AdminNavbar.css";

/**
 * 관리자 메뉴.
 * PC: 왼쪽 막대에 하는 일끼리 묶어서. 폰: 아래 탭 4개 + '전체' 시트.
 */
const AdminNavbar = ({ user, theme, onToggleTheme }) => {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const manchuiModal = useManchuiModal();
  const { logout } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const current = currentAdminItem(pathname);

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const handleLogout = async () => {
    setSheetOpen(false);
    if (!(await manchuiModal("로그아웃 하시겠습니까?", "confirm"))) return;
    let message = "로그아웃 되었습니다.";
    try {
      const res = await apiClient.post("/api/auth/logout", {}, { withCredentials: true });
      if (res?.data?.message) message = res.data.message;
    } catch (e) {
      console.log(e);
    } finally {
      await manchuiModal(message);
      logout();
      nav("/");
    }
  };

  const themeLabel = theme === "dark" ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기";
  const themeButton = onToggleTheme ? (
    <button type="button" className="adminNav__iconBtn" onClick={onToggleTheme} aria-label={themeLabel} title={themeLabel}>
      {theme === "dark" ? <IoSunnyOutline aria-hidden /> : <IoMoonOutline aria-hidden />}
    </button>
  ) : null;

  const groups = (onPick) =>
    ADMIN_NAV_GROUPS.map((group) => (
      <div className="adminNav__group" key={group.key}>
        {group.label ? <p className="adminNav__groupLabel">{group.label}</p> : null}
        {group.items.map(({ to, label, end, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={Boolean(end)}
            onClick={onPick}
            className={({ isActive }) => `adminNav__link${isActive ? " adminNav__link--active" : ""}`}
          >
            <Icon className="adminNav__icon" aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    ));

  const account = (onPick) => (
    <div className="adminNav__account">
      <div className="adminNav__who">
        <span className="adminNav__user" title="로그인 계정">{user?.username ?? ""}</span>
        {themeButton}
      </div>
      <div className="adminNav__actions">
        <Link to="/club" className="adminNav__textBtn" onClick={onPick}>
          <IoAlbumsOutline aria-hidden />
          동아리방
        </Link>
        <button type="button" className="adminNav__textBtn" onClick={handleLogout}>
          <IoLogOutOutline aria-hidden />
          로그아웃
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* PC: 왼쪽 막대 */}
      <aside className="adminSide">
        <Link to="/admin" className="adminNav__brand" title="관리자 홈">
          <span className="adminNav__brandMark">MANCHUI</span>
          <span className="adminNav__brandSub">임원진</span>
        </Link>
        <nav className="adminSide__nav" aria-label="관리자 메뉴">
          {groups()}
        </nav>
        {account()}
      </aside>

      {/* 폰: 위 막대 + 아래 탭 */}
      <header className="adminTop">
        <Link to="/admin" className="adminNav__brand" title="관리자 홈">
          <span className="adminNav__brandMark">MANCHUI</span>
          <span className="adminNav__brandSub">임원진</span>
        </Link>
        {themeButton}
      </header>
      <nav className="adminTabs" aria-label="관리자 메뉴">
        {ADMIN_TABS.map(({ to, short, end, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={Boolean(end)}
            className={({ isActive }) => `adminTabs__tab${isActive ? " adminTabs__tab--active" : ""}`}
          >
            <Icon aria-hidden />
            <span>{short}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`adminTabs__tab${sheetOpen || (current && !ADMIN_TABS.includes(current)) ? " adminTabs__tab--active" : ""}`}
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
        >
          <IoGridOutline aria-hidden />
          <span>전체</span>
        </button>
      </nav>

      {sheetOpen ? (
        <div className="adminSheet" role="dialog" aria-modal="true" aria-label="전체 메뉴">
          <button type="button" className="adminSheet__backdrop" aria-label="닫기" tabIndex={-1} onClick={() => setSheetOpen(false)} />
          <div className="adminSheet__panel">
            <div className="adminSheet__head">
              <strong>전체 메뉴</strong>
              <button type="button" className="adminNav__iconBtn" onClick={() => setSheetOpen(false)} aria-label="닫기">
                <IoClose aria-hidden />
              </button>
            </div>
            <nav className="adminSheet__nav" aria-label="관리자 메뉴">
              {groups(() => setSheetOpen(false))}
            </nav>
            {account(() => setSheetOpen(false))}
          </div>
        </div>
      ) : null}
    </>
  );
};

export default AdminNavbar;
