import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IoMoonOutline, IoSunnyOutline } from "react-icons/io5";
import { deleteAccount, goLink, unlinkAccount } from "../../api/formationSession";
import { useAuth } from "../../context/AuthContext";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { ClubThemeContext } from "../../hooks/useClubTheme";
import UserAvatar from "../../components/UserAvatar/UserAvatar";
import FormationMark from "./FormationMark";
import { SERVICE_NAME } from "./formationBrand";

/** 대형 서비스 위쪽 줄: 이름 · 테마 · 내 계정 메뉴 */
const FormationHeader = () => {
  const { user, sessionReady, logout } = useAuth();
  const theme = useContext(ClubThemeContext);
  const nav = useNavigate();
  const modal = useManchuiModal();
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

  const run = async (job, failText) => {
    setOpen(false);
    try {
      await job();
    } catch (error) {
      await modal(error.response?.data?.message ?? failText);
    }
  };
  const unlink = () =>
    run(async () => {
      const ok = await modal(
        "동아리 계정 연동을 풀까요?\n동아리 팀 대형과 동아리 계정으로 만든 대형이 목록에서 빠져요.",
        "confirm",
      );
      if (ok) await unlinkAccount();
    }, "연동을 풀지 못했어요.");
  const remove = () =>
    run(async () => {
      const ok = await modal(
        "계정을 삭제할까요?\n내 대형과 음원이 모두 지워지고 되살릴 수 없어요.",
        "confirm",
      );
      if (!ok) return;
      await deleteAccount();
      nav("/formation/login", { replace: true, state: { stay: true } });
    }, "계정을 지우지 못했어요.");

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
                <p className="fmAppBar__menuName">
                  {user.username || user.nickname || "나"}
                  {account?.linked ? <span>동아리 계정 연동됨</span> : null}
                </p>
                <Link to="/formation/trash" role="menuitem" className="fmAppBar__menuItem" onClick={close}>
                  휴지통
                </Link>
                {account ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="fmAppBar__menuItem"
                    onClick={() => void (account.linked ? unlink() : run(goLink, "연동을 시작하지 못했어요."))}
                  >
                    {account.linked ? "동아리 계정 연동 풀기" : "동아리 계정 연동하기"}
                  </button>
                ) : (
                  <Link to="/club" role="menuitem" className="fmAppBar__menuItem" onClick={close}>
                    동아리방으로
                  </Link>
                )}
                <hr className="fmAppBar__menuLine" />
                <Link to="/formation/about" role="menuitem" className="fmAppBar__menuItem" onClick={close}>
                  소개
                </Link>
                <Link to="/formation/privacy" role="menuitem" className="fmAppBar__menuItem" onClick={close}>
                  개인정보 처리방침
                </Link>
                <hr className="fmAppBar__menuLine" />
                <button
                  type="button"
                  role="menuitem"
                  className="fmAppBar__menuItem"
                  onClick={async () => {
                    close();
                    await logout();
                    nav("/formation/login", { replace: true, state: { stay: true } });
                  }}
                >
                  로그아웃
                </button>
                {account ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="fmAppBar__menuItem fmAppBar__menuItem--danger"
                    onClick={() => void remove()}
                  >
                    계정 삭제
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : sessionReady ? (
          <Link to="/formation/login" className="fmAppBar__login">
            로그인
          </Link>
        ) : null}
      </div>
    </header>
  );
};

export default FormationHeader;
