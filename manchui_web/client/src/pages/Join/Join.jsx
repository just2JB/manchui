import React from "react";
import "./Join.css";
import { Link } from "react-router-dom";
import { useAppSettings } from "../../context/AppSettingsContext";
import { LOADING_TEXT } from "../../constants/loadingText";
import PublicPage from "../../components/PublicPage/PublicPage";

const Join = () => {
  const { joinConfig, joinConfigLoading } = useAppSettings();

  const formOpen = joinConfig?.formOpen !== false;
  const generation = joinConfig?.currentGeneration ?? null;
  const displayPresident = joinConfig?.president;
  const presidentContact = (displayPresident?.contact || "").trim();
  /** 전화번호면 전화 걸기, 이메일이면 메일 쓰기 링크 */
  const contactHref = presidentContact.includes("@")
    ? `mailto:${presidentContact}`
    : /^[0-9+\-\s()]{7,}$/.test(presidentContact)
      ? `tel:${presidentContact.replace(/[^0-9+]/g, "")}`
      : null;

  return (
    <PublicPage label="JOIN THE CREW" title="만취 가입하기">
      <p className="public-page__lead" aria-live="polite">
        {joinConfigLoading
          ? LOADING_TEXT
          : formOpen
            ? `${generation != null ? `${generation}기 ` : ""}가입 신청을 받고 있어요.`
            : "지금은 가입 신청 기간이 아니에요."}
      </p>
      {joinConfigLoading ? null : (
        <>
          {formOpen ? (
            <Link to="/join/form" className="pubBtn pubBtn--wide">
              <span className="pubBtn__stack">
                가입 하기
                <span className="pubBtn__sub">새로 가입 신청하기</span>
              </span>
              <span className="pubBtn__arrow" aria-hidden="true">→</span>
            </Link>
          ) : (
            <div className="joinClosed">
              <p className="joinClosedLabel">RECRUITING CLOSED</p>
              <p className="joinClosedMessage">가입 문의</p>
              <dl className="joinClosedContact">
                <div>
                  <dt>회장</dt>
                  <dd>{displayPresident?.name || "-"}</dd>
                </div>
                <div>
                  <dt>연락처</dt>
                  <dd>
                    {contactHref ? (
                      <a href={contactHref}>{presidentContact}</a>
                    ) : (
                      presidentContact || "-"
                    )}
                  </dd>
                </div>
              </dl>
              <Link to="/contact" className="pubLink">
                인스타그램 DM으로 문의하기 <span className="pubLink__arrow" aria-hidden="true">→</span>
              </Link>
            </div>
          )}
          <Link to="/join/check" className="pubBtn pubBtn--line pubBtn--wide">
            <span className="pubBtn__stack">
              가입 확인
              <span className="pubBtn__sub">학번으로 신청 내역 확인</span>
            </span>
            <span className="pubBtn__arrow" aria-hidden="true">→</span>
          </Link>
        </>
      )}
    </PublicPage>
  );
};

export default Join;
