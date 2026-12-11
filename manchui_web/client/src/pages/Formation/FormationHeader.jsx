import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IoMoonOutline, IoSunnyOutline } from "react-icons/io5";
import { useAuth } from "../../context/AuthContext";
import { ClubThemeContext } from "../../hooks/useClubTheme";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import apiClient from "../../api/apiClient";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";

/** 대형 서비스 위쪽 줄: 이름 · 테마 · 내 계정 메뉴 */
const FormationHeader = () => {
  const { user, logout } = useAuth();
  const theme = useContext(ClubThemeContext);
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="fmAppBar">
      <Link to="/formation" className="fmAppBar__brand">
        <FormationMark size={30} />
        <span>{SERVICE_NAME}</span>
      </Link>
      <div className="fmAppBar__right">
        {theme ? (
          <button
            type="button"
            className="fmAppBar__icon"
            onClick={theme.toggleTheme}
            aria-label={theme.theme === "dark" ? "밝은 화면으로" : "어두운 화면으로"}
          >
            {theme.theme === "dark" ? <IoSunnyOutline aria-hidden /> : <IoMoonOutline aria-hidden />}
          </button>
        ) : null}
        {user ? (
          <div className="fmAppBar__me" ref={menuRef}>
            <button
              type="button"
              className="fmAppBar__meBtn"
              onClick={() => setOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label="내 계정"
            >
              <UserAvatar user={user} size={30} />
            </button>
            {open ? (
              <div className="fmAppBar__menu" role="menu">
                <p className="fmAppBar__menuName">{user.username || user.nickname || "나"}</p>
                <Link to="/club" role="menuitem" className="fmAppBar__menuItem" onClick={() => setOpen(false)}>
                  동아리방으로
                </Link>
                <Link to="/formation/trash" role="menuitem" className="fmAppBar__menuItem" onClick={() => setOpen(false)}>
                  휴지통
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="fmAppBar__menuItem fmAppBar__menuItem--danger"
                  onClick={async () => {
                    setOpen(false);
                    try {
                      await apiClient.post("/api/auth/logout", {}, { withCredentials: true });
                    } catch {
                      /* 서버에서 못 지워도 이 기기에서는 나간다 */
                    }
                    logout();
                    nav("/formation/login", { replace: true });
                  }}
                >
                  로그아웃
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
};

export default FormationHeader;
