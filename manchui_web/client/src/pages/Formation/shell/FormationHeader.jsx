import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IoMoonOutline, IoSunnyOutline } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import { ClubThemeContext } from "../../../hooks/useClubTheme";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import { popJelly } from "../../../utils/jelly";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";
import { DOCS } from "../legal/formationContact";
import { useAccountActions } from "./useAccountActions";

/** 대형 서비스 위쪽 줄: 이름 · 테마 · 내 계정 메뉴 */
const FormationHeader = () => {
  const { user, sessionReady, logout } = useAuth();
  const theme = useContext(ClubThemeContext);
  const nav = useNavigate();
  const { link, unlink, remove } = useAccountActions();
  /** 대형 계정. 동아리방에 로그인해 둔 계정으로 쓰는 중이면 없다 */
  const account = user?.account;
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const close = () => setOpen(false);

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

  /** 메뉴를 닫고 한다 */
  const pick = (job) => () => {
    close();
    void job();
  };

  return (
    <header className="fmAppBar">
      <Link to="/formation" className="fmAppBar__brand" data-jelly="chip">
        <FormationMark size={30} />
        <span>{SERVICE_NAME}</span>
      </Link>
      <div className="fmAppBar__right">
        {theme ? (
          <button
            type="button"
            className="fmAppBar__icon"
            data-jelly="icon"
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
              data-jelly="icon"
              onClick={() => setOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label="내 계정"
            >
              <UserAvatar user={user} size={30} />
            </button>
            {open ? (
              <div ref={popJelly} className="fmAppBar__menu" role="menu">
                <p className="fmAppBar__menuName">
                  {user.username || user.nickname || "나"}
                  {account?.linked ? <span>동아리 계정 연동됨</span> : null}
                </p>
                <Link to="/formation/trash" role="menuitem" className="fmAppBar__menuItem" data-jelly="row" onClick={close}>
                  휴지통
                </Link>
                {account ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="fmAppBar__menuItem"
                    data-jelly="row"
                    onClick={pick(account.linked ? unlink : link)}
                  >
                    {account.linked ? "동아리 계정 연동 풀기" : "동아리 계정 연동하기"}
                  </button>
                ) : (
                  <Link to="/club" role="menuitem" className="fmAppBar__menuItem" data-jelly="row" onClick={close}>
                    동아리방으로
                  </Link>
                )}
                <hr className="fmAppBar__menuLine" />
                <Link to="/formation/about" role="menuitem" className="fmAppBar__menuItem" data-jelly="row" onClick={close}>
                  소개
                </Link>
                {Object.values(DOCS).map(({ to, label }) => (
                  <Link key={to} to={to} role="menuitem" className="fmAppBar__menuItem" data-jelly="row" onClick={close}>
                    {label}
                  </Link>
                ))}
                <hr className="fmAppBar__menuLine" />
                <button
                  type="button"
                  role="menuitem"
                  className="fmAppBar__menuItem"
                  data-jelly="row"
                  onClick={pick(async () => {
                    await logout();
                    nav("/formation/login", { replace: true, state: { stay: true } });
                  })}
                >
                  로그아웃
                </button>
                {account ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="fmAppBar__menuItem fmAppBar__menuItem--danger"
                    data-jelly="row"
                    onClick={pick(remove)}
                  >
                    계정 삭제
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : sessionReady ? (
          <Link to="/formation/login" className="fmAppBar__login" data-jelly="chip">
            로그인
          </Link>
        ) : null}
      </div>
    </header>
  );
};

export default FormationHeader;
