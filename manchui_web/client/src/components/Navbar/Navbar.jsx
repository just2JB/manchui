import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";

import FormationMark from "../../pages/Formation/shell/FormationMark";
import { SERVICE_NAME } from "../../pages/Formation/shell/formationBrand";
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
/** 어시스턴트 메뉴: 동아리방과 대형 서비스 */
const ASSISTANT_LINKS = [
  { id: "club", path: "/club", title: "동아리방", sub: "예약 · 팀 · 곡 추천" },
  { id: "formation", path: "/formation", title: SERVICE_NAME, sub: "대형 짜기" },
];

/** 모바일 메뉴 바탕을 덮는 가로 띠 수 */
const MENU_STRIPS = 12;

/**
 * 어시스턴트 버튼 + 펼침 목록 (PC)
 * 동아리방이 꺼져 있으면(준비 중) 동아리방만 안내 창을 띄운다.
 */
const AssistantMenu = ({ clubPreparing, onPreparing }) => {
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
    <div className={`assistantMenu ${open ? "is-open" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="assistantMenu-toggle"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        어시스턴트
        <span className="assistantMenu-caret" aria-hidden="true" />
      </button>
      <div className="assistantMenu-panel" hidden={!open}>
        {ASSISTANT_LINKS.map((item) => {
          const body = (
            <>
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
  const mobileMenuRef = useRef(null);
  const menuButtonRef = useRef(null);

  const location = useLocation();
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

  // 휴대폰의 뒤로 가기로 페이지가 바뀌면 메뉴도 닫는다
  useEffect(() => {
    setMobileMenu(false);
  }, [location.key]);

  // 모바일 메뉴가 열려 있는 동안: 포커스를 메뉴 안에 두고, Esc 로 닫고, 닫히면 열기 버튼으로 되돌린다
  useEffect(() => {
    if (!mobileMenu) return undefined;
    const opener = menuButtonRef.current;
    // 열린 사이 설정을 받아 메뉴 항목이 바뀔 수 있어, 처음 · 끝 버튼은 누를 때마다 다시 찾는다
    const controls = () => [...(mobileMenuRef.current?.querySelectorAll("a[href], button") ?? [])];
    controls()[0]?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") setMobileMenu(false);
      if (e.key !== "Tab") return;
      const list = controls();
      const first = list[0];
      const last = list[list.length - 1];
      if (!first) return;
      const inside = mobileMenuRef.current?.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [mobileMenu]);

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

  /** 홈에서 로고를 다시 누르면 맨 위로 */
  const handleLogoClick = (e) => {
    if (!isSameLinkDestination("/", location)) return;
    e.preventDefault();
    smoothScrollTop();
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
            <Link to="/" className="shortLogo" aria-label="MANCHUI 홈으로" onClick={handleLogoClick}>
              MANCHUI
            </Link>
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
          <Link to="/" className="logo_long" aria-label="MANCHUI 홈으로" onClick={handleLogoClick}>
            <span className="shortLogo mobileShortLogo">MANCHUI</span>
          </Link>
          <div className="mobile-actions">
            <button
              ref={menuButtonRef}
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
          ref={mobileMenuRef}
          className={`mobileMenu ${mobileMenu ? "menuOn" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label="모바일 메뉴"
        >
          {/* 바탕: 가로 띠가 차례로 뻗어 화면을 덮는다 */}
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
                  {SERVICE_NAME}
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
