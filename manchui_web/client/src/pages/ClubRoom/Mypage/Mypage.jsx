import React, { useContext, useEffect } from "react";
import { ClubThemeContext } from "../../../hooks/useClubTheme";
import { Link, useNavigate } from "react-router-dom";
import "./Mypage.css";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import apiClient from "../../../api/apiClient";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { DEVELOPER_CONTACT_MODAL_MESSAGE } from "../../../constants/developerContact";
import { useAuth } from "../../../context/AuthContext";
import MypageProfileCard from "./MypageProfileCard";
import { cardTurn } from "./cardTurn";
import GumSwitch from "../GumSwitch";
import { useInstallApp } from "../../../hooks/useInstallApp";

function isKakaoLinkedUser(user) {
  return (
    Boolean(user?.kakaoId) ||
    user?.authProvider === "kakao" ||
    user?.authProvider === "both"
  );
}

const Mypage = () => {
  const { theme, toggleTheme } = useContext(ClubThemeContext);
  const { user, logout } = useAuth();
  const manchuiModal = useManchuiModal();
  const nav = useNavigate();
  const isExecutive = user?.position === "임원진";
  const isKakaoLinked = isKakaoLinkedUser(user);
  const installApp = useInstallApp();

  // 명함을 누르자마자 돌게, 다음 화면의 코드를 미리 받는다
  useEffect(() => {
    void import("./EditProfile").catch(() => {});
  }, []);

  const handleLogout = async () => {
    if (!(await manchuiModal("로그아웃 하시겠습니까?", "confirm"))) return;
    await logout();
    nav("/club");
  };

  return (
    <div className="mypageHub mypageOverview">
      <h1 className="mypageHub__pageTitle">마이페이지</h1>

      <MypageProfileCard
        user={user}
        isKakaoLinked={isKakaoLinked}
        onOpen={() => nav("/club/mypage/profile", cardTurn())}
        spot="my-card"
      />

      <div className="mypageOverview__columns">
      <div className="mypageOverview__column">
      <section className="mypageHub__section" aria-label="동아리방">
        <div className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">
          동아리방
        </div>
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              onClick={() => nav("/club/mypage/reservations")}
            >
              <span>내 예약</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              onClick={() => nav("/club/mypage/rooms")}
            >
              <span>연습실 찾기</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
        </ul>
      </section>

      <section className="mypageHub__section" aria-label="추천">
        <div className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">
          추천
        </div>
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              data-spot="my-likes"
              onClick={() => nav("/club/mypage/recommendations/likes")}
            >
              <span>좋아요한 추천</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              data-spot="my-scraps"
              onClick={() => nav("/club/mypage/recommendations/scraps")}
            >
              <span>스크랩한 추천</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
        </ul>
      </section>

      </div>
      <div className="mypageOverview__column">
      <section className="mypageHub__section" aria-labelledby="mypage-appearance-title">
        <h2 id="mypage-appearance-title" className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">화면 설정</h2>
        <ul className="mypageHub__menuList">
          <li className="mypageHub__menuItem">
            <button type="button" className="mypageHub__menuRow" role="switch" data-spot="my-theme"
              aria-checked={theme === "dark"} aria-label="다크 모드" onClick={toggleTheme}>
              <span className="mypageHub__themeLabel">
                <span>다크 모드</span>
                <span className="mypageHub__themeHint">{theme === "dark" ? "어두운 화면 사용 중" : "밝은 화면 사용 중"}</span>
              </span>
              <GumSwitch on={theme === "dark"} />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button type="button" className="mypageHub__menuRow" data-spot="my-helper" onClick={() => nav("/club/mypage/helper")}>
              <span>도우미</span>
              <MdOutlineKeyboardArrowRight className="mypageHub__menuRowArrow" aria-hidden />
            </button>
          </li>
        </ul>
      </section>

      <section className="mypageHub__section" aria-label="기타">
        <div className="mypageHub__sectionTitle mypageHub__sectionTitle--ko">
          기타
        </div>
        <ul className="mypageHub__menuList">
          {!installApp.installed ? (
            <li className="mypageHub__menuItem">
              <button type="button" className="mypageHub__menuRow" data-spot="my-install" onClick={installApp.install}>
                <span className="mypageHub__themeLabel">
                  <span>앱 설치</span>
                  <span className="mypageHub__themeHint">홈 화면에서 바로 열 수 있어요</span>
                </span>
                <MdOutlineKeyboardArrowRight className="mypageHub__menuRowArrow" aria-hidden />
              </button>
            </li>
          ) : null}
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              onClick={() => nav("/")}
            >
              <span>홈페이지</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          <li className="mypageHub__menuItem">
            <button
              type="button"
              className="mypageHub__menuRow"
              data-spot="my-contact"
              onClick={() => manchuiModal(DEVELOPER_CONTACT_MODAL_MESSAGE)}
            >
              <span>개발자 문의</span>
              <MdOutlineKeyboardArrowRight
                className="mypageHub__menuRowArrow"
                aria-hidden
              />
            </button>
          </li>
          {isExecutive ? (
            <li className="mypageHub__menuItem">
              <button
                type="button"
                className="mypageHub__menuRow"
                onClick={() => nav("/admin")}
              >
                <span>관리자 페이지</span>
                <MdOutlineKeyboardArrowRight
                  className="mypageHub__menuRowArrow"
                  aria-hidden
                />
              </button>
            </li>
          ) : null}
        </ul>
      </section>

      </div>
      </div>
      <footer className="mypageHub__footer">
        <div className="mypageHub__legal">
          <Link to="/privacy" className="mypageHub__legalLink">
            개인정보처리방침
          </Link>
          <span className="mypageHub__legalDot" aria-hidden="true">
            ·
          </span>
          <Link to="/terms" className="mypageHub__legalLink">
            이용약관
          </Link>
        </div>
        <button
          type="button"
          className="mypageHub__logout"
          data-spot="my-logout"
          onClick={handleLogout}
        >
          로그아웃
        </button>
      </footer>
    </div>
  );
};

export default Mypage;
