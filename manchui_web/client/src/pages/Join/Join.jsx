import React from "react";
import "./Join.css";
import { Link, useNavigate } from "react-router-dom";
import { useAppSettings } from "../../context/AppSettingsContext";
import { LOADING_TEXT } from "../../constants/loadingText";
import PublicPage from "../../components/PublicPage/PublicPage";

const Join = () => {
  const nav = useNavigate();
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
    <>
      <PublicPage label="JOIN THE CREW" title="만취 가입하기">
        <p>
          {joinConfigLoading
            ? LOADING_TEXT
            : formOpen
              ? `${generation != null ? `${generation}기 ` : ""}가입 신청을 받고 있어요.`
              : "지금은 가입 신청 기간이 아니에요."}
        </p>
        <div className="joinActions">
          {joinConfigLoading ? (
            <p className="joinLoading" aria-live="polite">
              {LOADING_TEXT}
            </p>
          ) : formOpen ? (
            <button
              type="button"
              className="joinBtn joinBtnPrimary"
              onClick={() => nav("/join/form")}
            >
              <span className="joinBtnLabel">가입 하기</span>
              <span className="joinBtnSub">새로 가입 신청하기</span>
            </button>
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
              <Link to="/contact" className="joinClosedDm">
                인스타그램 DM으로 문의하기 <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
          {!joinConfigLoading ? (
            <button
              type="button"
              className="joinBtn joinBtnSecondary"
              onClick={() => nav("/join/check")}
            >
              <span className="joinBtnLabel">가입 확인</span>
              <span className="joinBtnSub">학번으로 신청 내역 확인</span>
            </button>
          ) : null}
        </div>
      </PublicPage>
    </>
  );
};

export default Join;
