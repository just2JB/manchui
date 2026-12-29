import React, { useContext, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { IoMoonOutline, IoSunnyOutline } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import { ClubThemeContext } from "../../../hooks/useClubTheme";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import HelperSeat from "../helper/HelperSeat";
import AccountMenu from "./AccountMenu";
import FormationMark from "./FormationMark";
import LangMenu from "./LangMenu";
import { SERVICE_NAME } from "./formationBrand";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 대형 서비스 위쪽 줄: 이름 · 도우미 · 언어 · 테마 · 내 계정 메뉴 */
const FormationHeader = () => {
  const { user, sessionReady } = useAuth();
  const theme = useContext(ClubThemeContext);
  const [open, setOpen] = useState(false);
  const meRef = useRef(null);

  return (
    <header className="fmAppBar">
      <Link to="/formation" className="fmAppBar__brand" data-jelly="chip">
        <FormationMark size={30} />
        <span>{SERVICE_NAME}</span>
      </Link>
      <div className="fmAppBar__right">
        {user ? <HelperSeat className="fmAppBar__seat" /> : null}
        <LangMenu />
        {theme ? (
          <button
            type="button"
            className="fmAppBar__icon"
            data-jelly="icon"
            data-spot="theme"
            onClick={theme.toggleTheme}
            aria-label={theme.theme === "dark" ? t("밝은 화면으로") : t("어두운 화면으로")}
          >
            {theme.theme === "dark" ? <IoSunnyOutline aria-hidden /> : <IoMoonOutline aria-hidden />}
          </button>
        ) : null}
        {user ? (
          <div className="fmAppBar__me" ref={meRef}>
            <button
              type="button"
              className="fmAppBar__meBtn"
              data-jelly="icon"
              data-spot="account"
              onClick={() => setOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label={t("내 계정")}
            >
              <UserAvatar user={user} size={30} />
            </button>
            {open ? <AccountMenu boxRef={meRef} onClose={() => setOpen(false)} /> : null}
          </div>
        ) : sessionReady ? (
          <Link to="/formation/login" className="fmAppBar__login" data-jelly="chip">
            {t("로그인")}
          </Link>
        ) : null}
      </div>
    </header>
  );
};

export default FormationHeader;
