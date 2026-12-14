import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { MdKeyboardArrowDown, MdOutlineMeetingRoom } from "react-icons/md";
import FormationMark from "../../pages/Formation/FormationMark";
import {
  isSameLinkDestination,
  scrollWindowTopAfterNav,
  smoothScrollTop,
} from "../../utils/navScroll";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import "./Navbar.css";

const PREPARING_FEATURE_MSG = "준비 중인 기능입니다.";
const ALL_PAGES = [
  { name: "홈", nameEn: "HOME", path: "/" },
  {
    name: "주요 활동",
    nameEn: "SESSION",
    path: "/",
    scrollToId: "session",
  },
  { name: "가입", nameEn: "JOIN", path: "/join" },
  { name: "문의", nameEn: "CONTACT", path: "/contact" },
  { name: "굿즈", nameEn: "GOODS", path: "/goods" },
];

function isNavItemActive(page, location) {
  if (page.scrollToId) {
    return location.pathname === "/" && location.hash === `#${page.scrollToId}`;
  }
  if (page.path === "/") {
    return location.pathname === "/" && location.hash !== "#session";
  }
  return location.pathname === page.path;
}
/** 어시스턴트 메뉴: 동아리방과 대형 서비스 '여기?' */
const ASSISTANT_LINKS = [
  { id: "club", path: "/club", title: "동아리방", sub: "예약 · 팀 · 곡 추천" },
  { id: "formation", path: "/formation", title: "여기?", sub: "대형 짜기" },
];

/**
 * 어시스턴트 버튼 + 드롭다운 (PC · 모바일 위쪽 줄 공용)
 * 동아리방이 꺼져 있으면(준비 중) 동아리방만 안내 창을 띄운다.
 */
/** 모바일 메뉴 바탕을 덮는 가로 띠 수 */
const MENU_STRIPS = 12;

const AssistantMenu = ({ compact = false, clubPreparing, onPreparing }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        rootRef.current?.querySelector(".assistantMenu-toggle")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`assistantMenu ${compact ? "assistantMenu--compact" : ""} ${open ? "is-open" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="assistantMenu-toggle"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        어시스턴트
        <MdKeyboardArrowDown className="assistantMenu-caret" aria-hidden />
      </button>
      <div className="assistantMenu-panel" hidden={!open}>
        {ASSISTANT_LINKS.map((item) => {
          const icon =
            item.id === "formation" ? (
              <FormationMark size={28} className="assistantMenu-mark" />
            ) : (
              <span className="assistantMenu-icon" aria-hidden="true">
                <MdOutlineMeetingRoom />
              </span>
            );
          const body = (
            <>
              {icon}
              <span className="assistantMenu-text">
                <span className="assistantMenu-title">{item.title}</span>
                <span className="assistantMenu-sub">
                  {item.id === "club" && clubPreparing ? "준비 중" : item.sub}
                </span>
              </span>
              <span className="assistantMenu-arrow" aria-hidden="true">→</span>
            </>
          );
          if (item.id === "club" && clubPreparing) {
            return (
              <button
                type="button"
                key={item.id}
                className="assistantMenu-item assistantMenu-item--prep"
                onClick={() => {
                  setOpen(false);
                  onPreparing();
                }}
              >
                {body}
              </button>
            );
          }
          return (
            <Link key={item.id} className="assistantMenu-item" to={item.path} onClick={() => setOpen(false)}>
              {body}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

/** siteRestricted일 때는 가입만 표시 */
const RESTRICTED_PAGES = [{ name: "가입", nameEn: "JOIN", path: "/join" }];

const Navbar = ({ siteRestricted = false, assistantEnabled = true }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const location = useLocation();
  const nav = useNavigate();
  const modal = useManchuiModal();

  const showPreparingOnly = assistantEnabled === false;

  const showPreparingFeatureModal = () => {
    void modal(PREPARING_FEATURE_MSG, "alert");
  };

  const handleScroll = () => {
    const isAtTop = window.scrollY < 10;
    setScrolled(!isAtTop);
  };
  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const pages = siteRestricted ? RESTRICTED_PAGES : ALL_PAGES;

  const closeMobileMenu = () => {
    setMobileMenu(false);
  };

  const afterMobileNavClick = (page) => {
    closeMobileMenu();
    if (page?.scrollToId) {
      if (
        location.pathname === "/" &&
        location.hash === `#${page.scrollToId}`
      ) {
        requestAnimationFrame(() =>
          document
            .getElementById(page.scrollToId)
            ?.scrollIntoView({ behavior: "smooth" }),
        );
      }
      return;
    }
    scrollWindowTopAfterNav(page.path, location);
  };

  const toMainPage = () => {
    if (isSameLinkDestination("/", location)) {
      smoothScrollTop();
      return;
    }
    nav("/");
  };
  return (
    <div className="navbar">
      <div
        className={`navbar-top ${scrolled ? "navbar-top--scrolled" : ""}`}
        style={{
          top:
            location.pathname.includes("/join") && location.pathname.length > 6
              ? "-80px"
              : "0px",
        }}
      >
        <div className="desktop">
          <div className="logoBox">
            <div className="shortLogo" onClick={() => toMainPage()}>
              MANCHUI
            </div>
          </div>
          <div className="menu">
            {pages.map((page) => (
              <div
                key={page.scrollToId ? `scroll-${page.scrollToId}` : page.path}
                className="linkBox"
              >
                <Link
                  className="link"
                  to={
                    page.scrollToId
                      ? { pathname: "/", hash: page.scrollToId }
                      : page.path
                  }
                  style={{
                    color: isNavItemActive(page, location) ? "#ffffff" : "",
                  }}
                  onClick={() => {
                    if (page.scrollToId) {
                      if (
                        location.pathname === "/" &&
                        location.hash === `#${page.scrollToId}`
                      ) {
                        document
                          .getElementById(page.scrollToId)
                          ?.scrollIntoView({ behavior: "smooth" });
                      }
                      return;
                    }
                    scrollWindowTopAfterNav(page.path, location);
                  }}
                >
                  {page.name}
                </Link>
              </div>
            ))}
          </div>
          <div className="loginButtonBox">
            <AssistantMenu clubPreparing={showPreparingOnly} onPreparing={showPreparingFeatureModal} />
          </div>
        </div>
        <div className="mobile">
          <div className="logo_long" onClick={() => toMainPage()}>
            <span className="shortLogo mobileShortLogo">MANCHUI</span>
          </div>
          <div className="mobile-actions">
            <button
              type="button"
              className="menu_btn"
              onClick={() => setMobileMenu(true)}
              aria-label="메뉴 열기"
            >
              <span className="menuIcon" aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
        <div
          className={`mobileMenu ${mobileMenu ? "menuOn" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="모바일 메뉴"
        >
          {/* 바탕: 가로 띠가 차례로 뻗어 화면을 덮는다 (스플래시가 걷힐 때와 같은 띠) */}
          <div className="mobileMenu-strips" aria-hidden="true">
            {Array.from({ length: MENU_STRIPS }, (_, i) => (
              <span key={i} style={{ "--i": i }} />
            ))}
          </div>
          <div className="mobileMenu-shell">
            <header className="mobileMenu-top">
              <span className="mobileMenu-top-spacer" aria-hidden="true" />
              <button
                type="button"
                className="mobileMenu-close"
                onClick={() => setMobileMenu(false)}
                aria-label="메뉴 닫기"
              >
                <span className="menuIcon menuIcon--close" aria-hidden="true">
                <span />
                <span />
              </span>
              </button>
            </header>
            <nav className="mobileMenu-nav" aria-label="페이지 이동">
              <ul className="mobileMenu-list">
                {pages.map((page, i) => (
                  <li
                    key={
                      page.scrollToId ? `scroll-${page.scrollToId}` : page.path
                    }
                    className="mobileMenu-item"
                    style={{ "--i": i }}
                  >
                    <Link
                      className={`mobileMenu-link ${isNavItemActive(page, location) ? "mobileMenu-link--active" : ""}`}
                      to={
                        page.scrollToId
                          ? { pathname: "/", hash: page.scrollToId }
                          : page.path
                      }
                      onClick={() => afterMobileNavClick(page)}
                    >
                      {page.nameEn}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mobileMenu-bottom">
              <div className="mobileMenu-divider" aria-hidden="true" />
              <div className="mobileMenu-assistant">
                {showPreparingOnly ? (
                  <button
                    type="button"
                    className="mobileMenu-loginCta mobileMenu-loginCta--prep"
                    onClick={() => {
                      closeMobileMenu();
                      showPreparingFeatureModal();
                    }}
                  >
                    동아리방
                  </button>
                ) : (
                  <Link className="mobileMenu-loginCta" to="/club" onClick={() => closeMobileMenu()}>
                    동아리방
                  </Link>
                )}
                <Link
                  className="mobileMenu-loginCta mobileMenu-loginCta--outline"
                  to="/formation"
                  onClick={() => closeMobileMenu()}
                >
                  <FormationMark size={22} className="assistantMenu-mark" />
                  여기?
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Navbar;
