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
import { TbLayoutSidebarLeftCollapse, TbLayoutSidebarLeftExpand } from "react-icons/tb";
import apiClient from "../../api/apiClient";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { useAppSettings } from "../../context/AppSettingsContext";
import { useAuth } from "../../context/AuthContext";
import { countUnsetPractices, useAdminPractices } from "./adminPractices";
import { ADMIN_NAV_GROUPS, adminTabs, currentAdminItem } from "./adminNav";
import "./AdminNavbar.css";

/**
 * 관리자 메뉴.
 * PC: 왼쪽 막대에 하는 일끼리 묶어서. 폰: 아래 탭 5개 + '전체' 시트.
 */
const AdminNavbar = ({ user, theme, onToggleTheme, collapsed = false, onToggleCollapsed }) => {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const manchuiModal = useManchuiModal();
  const { logout } = useAuth();
  const [sheetOpen, setSheetOpen] = useState(false);
  const current = currentAdminItem(pathname);
  const { data: practiceData } = useAdminPractices();
  /** 메뉴 옆 빨간 숫자: 연습실을 아직 못 정한 다가오는 연습 */
  const alerts = { "/admin/practice-place": countUnsetPractices(practiceData?.practices ?? [], practiceData?.pinnedTeamIds ?? []) };
  /** 가입 폼이 열려 있으면 메뉴에 표시한다. 가입 신청에서 열고 닫으면 바로 따라 바뀐다 */
  const { joinConfig, joinConfigLoaded, refreshJoinConfig } = useAppSettings();
  useEffect(() => {
    void refreshJoinConfig();
  }, [refreshJoinConfig]);
  const joinOpen = joinConfigLoaded && joinConfig.formOpen;
  const isOpen = (to) => to === "/admin/join" && joinOpen;
  const tabs = adminTabs(joinOpen);
  const stateLabel = (to) => (alerts[to] > 0 ? `, 연습실 미정 ${alerts[to]}개` : isOpen(to) ? ", 모집 중" : "");
  const alertBadge = (to) =>
    isOpen(to) ? (
      <b className="adminNav__open">
        모집<span className="adminNav__openMore"> 중</span>
      </b>
    ) : alerts[to] > 0 ? (
      <b className="adminNav__alert">
        <span aria-hidden>{alerts[to] > 99 ? "99+" : alerts[to]}</span>
        <span className="adminNav__srOnly">연습실 미정 {alerts[to]}개</span>
      </b>
    ) : null;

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
    await logout();
    nav("/");
  };

  const themeLabel = theme === "dark" ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기";
  const themeButton = onToggleTheme ? (
    <button type="button" className="adminNav__iconBtn" onClick={onToggleTheme} aria-label={themeLabel} title={themeLabel}>
      {theme === "dark" ? <IoSunnyOutline aria-hidden /> : <IoMoonOutline aria-hidden />}
    </button>
  ) : null;

  /** compact: 접힌 PC 막대 (아이콘만, 이름은 툴팁 · 스크린리더로) */
  const groups = (onPick, compact = false) =>
    ADMIN_NAV_GROUPS.map((group) => (
      <div className="adminNav__group" key={group.key}>
        {group.label ? <p className="adminNav__groupLabel">{group.label}</p> : null}
        {group.items.map(({ to, label, end, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={Boolean(end)}
            onClick={onPick}
            title={compact ? label : undefined}
            aria-label={compact ? `${label}${stateLabel(to)}` : undefined}
            className={({ isActive }) => `adminNav__link${isActive ? " adminNav__link--active" : ""}`}
          >
            <Icon className="adminNav__icon" aria-hidden />
            <span className="adminNav__label">{label}</span>
            {alertBadge(to)}
          </NavLink>
        ))}
      </div>
    ));

  const account = (onPick, compact = false) =>
    compact ? (
      <div className="adminNav__account adminNav__account--compact">
        {themeButton}
        <Link to="/club" className="adminNav__iconBtn" aria-label="동아리방" title="동아리방">
          <IoAlbumsOutline aria-hidden />
        </Link>
        <button type="button" className="adminNav__iconBtn" onClick={handleLogout} aria-label="로그아웃" title="로그아웃">
          <IoLogOutOutline aria-hidden />
        </button>
      </div>
    ) : (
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
      {/* PC: 왼쪽 막대 (화면에 고정, 접으면 아이콘만) */}
      <aside className="adminSide" data-collapsed={collapsed || undefined}>
        <div className="adminSide__top">
          {!collapsed ? (
            <Link to="/admin" className="adminNav__brand" title="관리자 홈">
              <span className="adminNav__brandMark">MANCHUI</span>
              <span className="adminNav__brandSub">임원진</span>
            </Link>
          ) : null}
          {onToggleCollapsed ? (
            <button
              type="button"
              className="adminNav__iconBtn adminSide__toggle"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
              title={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
            >
              {collapsed ? <TbLayoutSidebarLeftExpand aria-hidden /> : <TbLayoutSidebarLeftCollapse aria-hidden />}
            </button>
          ) : null}
        </div>
        <nav className="adminSide__nav" aria-label="관리자 메뉴">
          {groups(undefined, collapsed)}
        </nav>
        {account(undefined, collapsed)}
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
        {tabs.map(({ to, short, end, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={Boolean(end)}
            className={({ isActive }) => `adminTabs__tab${isActive ? " adminTabs__tab--active" : ""}`}
          >
            <Icon aria-hidden />
            <span>{short}</span>
            {alertBadge(to)}
          </NavLink>
        ))}
        <button
          type="button"
          className={`adminTabs__tab${sheetOpen || (current && !tabs.includes(current)) ? " adminTabs__tab--active" : ""}`}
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
