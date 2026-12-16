import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from "react";
import { Link, useLocation } from "react-router-dom";
import { scrollWindowTopAfterNav } from "../../utils/navScroll";
import { motion, AnimatePresence, MotionConfig, useReducedMotion, useScroll, useSpring, useTransform, useMotionValueEvent } from "motion/react";
import "../../components/PublicPage/publicButton.css";
import "./MainPage.css";
import DarkVeil from "../../components/DarkVeil/LazyDarkVeil";
import { HISTORY_VISIBLE_YEARS, splitAwardHighlights, useClubHistory } from "./historyContent";
import { Reveal, RevealGroup, RevealItem, HudLabel } from "../../components/Reveal/Reveal";
import { INSTAGRAM_URL } from "../../constants/clubLinks";
import { VIDEO_GROUPS } from "../../constants/clubVideos";
import VideoPlayer from "./VideoPlayer";
import VideoSection from "./VideoSection";
import HistoryTimeline from "./HistoryTimeline";
import RailToc from "./RailToc";
import HeroLogo from "./HeroLogo";
import TypeText from "../../components/TypeText/TypeText";
import Splash from "../../components/Splash/Splash";
import { veilState } from "../../components/DarkVeil/veilState";
import { SCROLL_TOP_EVENT } from "../../utils/navScroll";

const EASE = [0.22, 1, 0.36, 1];
/** 스크롤로 흐려져 안 보이는 단추는 눌리지도 않게 */
const clickable = (opacity) => (opacity > 0.05 ? "auto" : "none");
/** 첫 화면: 줄마다 차례로 올라오고, 로고는 흐릿했다가 또렷해진다 */
const HERO_ITEM = {
  hidden: { opacity: 0, y: 22 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};
const HERO_LOGO = {
  hidden: { opacity: 0, scale: 1.06, filter: "blur(14px)" },
  shown: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 0.9, ease: EASE } },
};

/** 스플래시는 한 번 열린 탭에서 처음 들어올 때, 그리고 동아리방에서 홈페이지로 나올 때 (링크 state.splash) */
const SPLASH_KEY = "manchui.splash.v1";
/** 배경이 이보다 오래 걸리면 기다리지 않고 연다 */
const SPLASH_MAX_WAIT_MS = 4000;

const hasSeenSplash = () => {
  try {
    return window.sessionStorage.getItem(SPLASH_KEY) === "1";
  } catch {
    return false;
  }
};
/** 스플래시 로고가 날아와 붙는 경우: 첫 화면 로고는 그 자리에서 바로 보이기만 한다 */
const HERO_LOGO_HANDOFF = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0 } },
};

const INSTAGRAM_LINK = { label: "인스타그램에서 볼 수 있어요", href: INSTAGRAM_URL };

/** 주요 활동 > 축제: 가장 최근 축제의 마지막 무대(만취 단체 안무) 하나만. 나머지는 아래 '영상 보기'에서 */
const FestivalVideo = () => {
  const [turn, setTurn] = useState(0);
  const calm = useReducedMotion();
  const show = VIDEO_GROUPS.find(({ id }) => id === "festival").shows[0];
  const video = show.videos.at(-1);
  return (
    <>
      <VideoPlayer
        videoId={video.id}
        playlistId={show.playlistId}
        label={`${show.year} ${show.name} ${video.title}`}
        turn={turn}
        onPlay={() => setTurn(1)}
      />
      <button
        type="button"
        className="pubLink"
        onClick={() => document.getElementById("videos")?.scrollIntoView({ behavior: calm ? "instant" : "smooth" })}
      >
        영상 모두 보기 <span className="pubLink__arrow pubLink__arrow--down" aria-hidden="true">↓</span>
      </button>
    </>
  );
};

/** 주요 활동. links: 설명 아래 바깥 링크 · Extra: 설명 아래에 더 보여 줄 것 */
const SESSION_ITEMS = [
  {
    id: "challenge",
    title: "만취 챌린지",
    description: "정기적으로 진행하는 만취만의 챌린지 활동을 소개합니다.",
    links: [INSTAGRAM_LINK],
  },
  {
    id: "popup",
    title: "팝업 클래스",
    description: "다양한 장르의 팝업 클래스를 통해 실력을 쌓고 교류합니다.",
    links: [INSTAGRAM_LINK],
  },
  {
    id: "festival",
    title: "축제",
    description: "봄·가을 축제 및 끼페스티벌 등 학교 행사에 참여합니다.",
    Extra: FestivalVideo,
  },
  {
    id: "performance",
    title: "외부 공연",
    description: "안산 유니온 페스타 등 외부 공연 및 대회에 나갑니다.",
  },
  {
    id: "community",
    title: "친목 활동",
    description: "MT, 회식 등 동아리원 간 친목을 다지는 시간입니다.",
  },
];

const QNA_ITEMS = [
  {
    q: "가입 오디션이 있나요?",
    a: "만취는 가입 오디션이 없이, 누구나 춤에 대한 관심만 있다면 참여할 수 있는 동아리입니다.",
  },
  {
    q: "정기적인 연습 날짜가 정해져 있나요?",
    a: "정해져 있지 않습니다! 공연 스케줄이 생긴다면 참여하는 사람들의 스케줄을 고려하여 팀 내에서 자율적으로 일정을 정합니다.",
  },
  {
    q: "가입하면 모든 활동에 참여해야 하나요?",
    a: "원하는 활동만 참여하셔도 됩니다! 자신이 할 수 있는 만큼 참여하면 되고, 바쁘시면 안 하셔도 괜찮습니다. 부원들의 의견을 존중하기 때문에 강요하지 않아요 :)",
  },
  {
    q: "춤을 처음 추는데 가입해도 잘 활동할 수 있을까요?",
    a: "네, 문제 없습니다! 춤을 처음 추더라도 쉽게 참여할 수 있는 챌린지나 클래스 활동이 있고, 큰 무대를 준비하더라도 알려 드리면서 진행하기 때문에 처음이셔도 전혀 문제 없습니다!",
  },
];

const renderAwardsTextWithHighlight = (text) =>
  splitAwardHighlights(text).map((part, idx) =>
    part.strong ? (
      <strong key={`${part.text}-${idx}`}>{part.text}</strong>
    ) : (
      <React.Fragment key={`${part.text}-${idx}`}>{part.text}</React.Fragment>
    ),
  );

const MainPage = () => {
  const location = useLocation();
  const calmMotion = useReducedMotion();
  // 첫 화면 준비: 배경(WebGL) 첫 장면 + 글꼴 + 로고 그림
  const [usedSplash] = useState(
    () => (location.state?.splash || !hasSeenSplash()) && !window.location.hash,
  );
  // 동아리방에서 나온 표시는 한 번만 쓴다: 새로고침 · 뒤로 가기로 다시 오면 스플래시 없이
  useEffect(() => {
    if (!location.state?.splash) return;
    try {
      const { usr: _used, ...rest } = window.history.state ?? {};
      window.history.replaceState(rest, "");
    } catch {
      /* 못 지워도 같은 기록으로 돌아올 때 한 번 더 보일 뿐 */
    }
  }, [location.state]);
  const [showSplash, setShowSplash] = useState(usedSplash);
  const [heroGo, setHeroGo] = useState(!usedSplash);
  // 이미 한 번 그려 둔 배경이면 (다른 페이지에서 돌아옴) 기다리지 않고 바로 보인다
  const [bgReady, setBgReady] = useState(() => veilState.warm);
  const [assetsReady, setAssetsReady] = useState(false);
  const pageReady = (calmMotion || bgReady) && assetsReady;
  const [sessionIndex, setSessionIndex] = useState(0);
  const [openFaqIndices, setOpenFaqIndices] = useState(() => new Set([0]));
  const history = useClubHistory();
  const [showAllHistory, setShowAllHistory] = useState(false);
  const hiddenHistoryCount = showAllHistory ? 0 : Math.max(0, history.length - HISTORY_VISIBLE_YEARS);
  const visibleHistory = history.slice(hiddenHistoryCount);

  // 첫 화면 글자는 화면보다 조금 늦게 따라 올라가며 흐려진다
  const { scrollY } = useScroll();
  // 왼쪽 세로 목차: 화면 가운데를 지난 마지막 섹션이 지금 섹션
  const [activeSection, setActiveSection] = useState("top");
  /** ABOUT 머리가 화면 위에 맞춰졌는지: 그 뒤부터 왼쪽 목차를 보인다 */
  const [pastAbout, setPastAbout] = useState(false);
  useMotionValueEvent(scrollY, "change", () => {
    const about = document.getElementById("about")?.getBoundingClientRect();
    setPastAbout(Boolean(about && about.top <= 2));
    const mid = window.innerHeight / 2;
    let current = "top";
    for (const id of ["about", "session", "videos", "awards", "qna", "toJoin"]) {
      const r = document.getElementById(id)?.getBoundingClientRect();
      if (r && r.top <= mid) current = id;
    }
    setActiveSection(current);
  });
  // 홈 · 로고를 눌러 맨 위로 가는 중에는 왼쪽 목차를 바로 숨긴다 (다 올라가거나 직접 스크롤하면 풀림)
  const [goingTop, setGoingTop] = useState(false);
  useEffect(() => {
    const start = () => setGoingTop(true);
    const stop = () => setGoingTop(false);
    window.addEventListener(SCROLL_TOP_EVENT, start);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      window.removeEventListener(SCROLL_TOP_EVENT, start);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
  useMotionValueEvent(scrollY, "change", (y) => {
    if (y < 4) setGoingTop(false);
  });
  // 바탕이 꽉 찬 섹션(주요 활동 · 영상 · FAQ)이 화면을 다 덮으면 배경 그리기를 쉰다
  const [bgCovered, setBgCovered] = useState(false);
  useMotionValueEvent(scrollY, "change", () => {
    const h = window.innerHeight;
    const covered = ["session", "videos", "awards"].some((id) => {
      const r = document.getElementById(id)?.getBoundingClientRect();
      return r && r.top <= 2 && r.bottom >= h - 2; // 소수점 어긋남 허용
    });
    setBgCovered(covered);
  });
  const heroY = useTransform(scrollY, [0, 700], [0, 230]);
  const heroOpacity = useTransform(scrollY, [160, 560], [1, 0]);
  const heroPointer = useTransform(heroOpacity, clickable);
  // 아래 안내는 내려오는 첫 화면 글과 겹치기 전에 먼저 사라진다
  const hintOpacity = useTransform(scrollY, [0, 140], [1, 0]);
  const hintPointer = useTransform(hintOpacity, clickable);
  // 아래에서 자라나는 어둠: 화면의 3분의 1쯤 내리면 다 자란다
  const heroFade = useTransform(scrollY, (y) => Math.min(1, Math.max(0, y / (window.innerHeight * 0.36))));
  // ABOUT 의 로고 창은 어두운 채로 올라와서, 섹션이 자리 잡는 동안 불이 켜지듯 밝아진다 (크기는 거의 그대로)
  const aboutRef = useRef(null);
  const { scrollYProgress: aboutEnter } = useScroll({ target: aboutRef, offset: ["start end", "start start"] });
  const aboutSmooth = useSpring(aboutEnter, { stiffness: 200, damping: 36, restDelta: 0.0005 });
  const aboutDark = useTransform(aboutSmooth, [0.4, 1], [1, 0]);
  const wallScale = useTransform(aboutSmooth, [0.4, 1], [1.05, 1]);
  // 마지막 큰 글자 두 줄은 서로 반대쪽에서 밀려와 만난다 (섹션이 자리 잡기 조금 전에 좌우 여백 선에 딱 맞는다)
  const joinRef = useRef(null);
  const { scrollYProgress: joinEnter } = useScroll({ target: joinRef, offset: ["start end", "start start"] });
  const joinSmooth = useSpring(joinEnter, { stiffness: 160, damping: 32, restDelta: 0.0005 });
  const joinLineA = useTransform(joinSmooth, [0, 0.9], ["-9vw", "0vw"]);
  const joinLineB = useTransform(joinSmooth, [0, 0.9], ["16vw", "0vw"]);

  // PC: 스크롤이 멈추면 가까운 섹션 머리에 화면을 맞춘다 (CSS scroll-snap, 이 페이지에서만)
  // 떠날 때는 다음 페이지가 맨 위로 올리기 전에 풀어야 한다 (useLayoutEffect).
  // 남아 있으면 다음 페이지의 바닥글 끝(맞춤 지점)으로 끌려가 스크롤이 내려간 채 열린다
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("main-snap");
    return () => root.classList.remove("main-snap", "main-snap--free");
  }, []);
  // 주요 행적은 자유롭게 읽게: 주요 활동 머리를 지나 가입 안내 머리에 닿기 전까지는 맞춤을 끈다.
  // 주요 활동 · 가입 안내 머리에 맞춰 있을 때는 켜져 있어서, 휠 한 번이면 주요 행적 머리로 들어온다
  // (꺼 두면 브라우저가 다음 맞춤 지점인 가입 안내로 건너뛰어 주요 행적을 지나쳐 버린다)
  const [snapFree, setSnapFree] = useState(false);
  useMotionValueEvent(scrollY, "change", () => {
    const a = document.getElementById("awards")?.getBoundingClientRect();
    const j = document.getElementById("toJoin")?.getBoundingClientRect();
    setSnapFree(Boolean(a && j && a.top < -1 && j.top > 1));
  });
  useEffect(() => {
    document.documentElement.classList.toggle("main-snap--free", snapFree);
  }, [snapFree]);

  useEffect(() => {
    let alive = true;
    const logo = new Image();
    logo.src = "/logos/longLogo.svg";
    const fonts = document.fonts?.load
      ? document.fonts.load('700 1em "Moderniz"')
      : Promise.resolve();
    Promise.allSettled([fonts, logo.decode?.() ?? Promise.resolve()]).then(() => {
      if (alive) setAssetsReady(true);
    });
    // 무엇이 늦어도 이 시간이 지나면 연다
    const giveUp = window.setTimeout(() => {
      setBgReady(true);
      setAssetsReady(true);
    }, SPLASH_MAX_WAIT_MS);
    return () => {
      alive = false;
      window.clearTimeout(giveUp);
    };
  }, []);

  useLayoutEffect(() => {
    if (location.hash === "#session") {
      requestAnimationFrame(() => {
        document
          .getElementById("session")
          ?.scrollIntoView({ behavior: "instant" });
      });
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.hash]);

  return (
    <MotionConfig reducedMotion={calmMotion ? "always" : "user"}>
    <div className={`main-page ${calmMotion ? "main-page--calm" : ""}`}>
      {showSplash ? (
        <Splash
          ready={pageReady}
          targetSelector=".copy-header-logo"
          onLeave={() => setHeroGo(true)}
          onDone={() => {
            setShowSplash(false);
            try {
              window.sessionStorage.setItem(SPLASH_KEY, "1");
            } catch {
              /* 저장 못 해도 다음에 한 번 더 보일 뿐 */
            }
          }}
        />
      ) : null}
      <div className={`main-page-bg ${calmMotion || bgReady ? "is-ready" : ""}`} aria-hidden="true">
        {!calmMotion && (
          <Suspense fallback={null}>
            <DarkVeil
              hueShift={245}
              noiseIntensity={0.28}
              scanlineIntensity={1}
              speed={0.35}
              scanlineFrequency={1}
              warpAmount={1.2}
              offsetY={-0.7}
              onReady={() => setBgReady(true)}
              resolutionScale={0.5}
              fps={30}
              paused={bgCovered}
              interactive
              rotated
            />
          </Suspense>
        )}
      </div>
      <RailToc visible={heroGo && !goingTop && pastAbout && activeSection !== "toJoin"} active={activeSection} />
      <section className="copy copy--header" id="top">
        <motion.div className="hero-fade" aria-hidden="true" style={calmMotion ? undefined : { scaleY: heroFade }} />
        <motion.div className="copy-header"
          style={calmMotion ? undefined : { y: heroY, opacity: heroOpacity, pointerEvents: heroPointer }}
          initial={calmMotion ? false : "hidden"} animate={heroGo || calmMotion ? "shown" : "hidden"}
          variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } } }}>
          {/* 문구들은 스플래시가 걷히면 타이핑되어 나온다 */}
          <p className="copy-header-tagline">
            <TypeText text="BY CHANCE · HOWEVER · YOU DANCE · FOREVER" start={heroGo} delay={0.05} speed={10} calm={calmMotion} />
          </p>
          <motion.h1 variants={usedSplash ? HERO_LOGO_HANDOFF : HERO_LOGO}>
            <HeroLogo calm={calmMotion} />
          </motion.h1>
          <p className="copy-header-crew">
            <TypeText text="MANCHUI DANCE CREW" start={heroGo} delay={0.2} speed={18} calm={calmMotion} />
          </p>
          <p className="copy-header-desc">
            <TypeText text="한양대학교 ERICA 중앙동아리 소속 종합예술 댄스동아리" start={heroGo} delay={0.32} speed={13} calm={calmMotion} />
          </p>
          <motion.div className="copy-header-buttons" variants={HERO_ITEM}>
            <Link to="/join" className="pubBtn" onClick={() => scrollWindowTopAfterNav("/join", location)}>
              가입하기 <span className="pubBtn__arrow" aria-hidden="true">→</span>
            </Link>
            <button type="button" className="pubBtn pubBtn--line"
              onClick={() => document.getElementById("session")?.scrollIntoView({ behavior: calmMotion ? "instant" : "smooth" })}>
              활동 보기 <span className="pubBtn__arrow pubBtn__arrow--down" aria-hidden="true">↓</span>
            </button>
          </motion.div>
        </motion.div>
        <motion.div className="hero-controls" style={calmMotion ? undefined : { opacity: hintOpacity, pointerEvents: hintPointer }}>
          <button type="button" onClick={() => document.getElementById("about")?.scrollIntoView({ behavior: calmMotion ? "instant" : "smooth" })}>
            만취 알아보기 <span aria-hidden="true">↓</span>
          </button>
        </motion.div>
      </section>
      <section className="about" id="about" ref={aboutRef}>
        {/* 검은 벽을 한글 로고 모양으로 도려낸 창: 안쪽으로 첫 화면의 붉은 배경이 비친다 */}
        {calmMotion ? null : <motion.div className="about-dark" aria-hidden="true" style={{ opacity: aboutDark }} />}
        <motion.div className="about-wall" aria-hidden="true" style={calmMotion ? undefined : { scale: wallScale }} />
        <div className="about-inner">
          <div>
            <HudLabel index="01">ABOUT US</HudLabel>
            <Reveal as="h2" variant="wipe" delay={0.1} className="about-title">
              만 가지를 취하다
            </Reveal>
            <RevealGroup className="about-body" stagger={0.12} delay={0.25}>
              <RevealItem as="p" variant="right" className="about-p">
                한양대학교 ERICA 중앙동아리 소속{" "}
                <span className="about-accent">종합예술댄스동아리 만취</span>는
                &apos;만 가지를 취하다&apos;라는 뜻으로 여러 장르의 춤을
                섭렵하겠다는 의미를 가진 댄스 동아리입니다.
              </RevealItem>
              <RevealItem as="p" variant="right" className="about-p">
                힙합을 베이스로, K-pop, 걸리쉬, 여러 댄서들의 코레오, 왁킹,
                락킹, 팝핀, 보깅까지!{" "}
                <span className="about-accent">다양한 장르</span>의 스트릿댄스를
                도전해오고 있습니다.
              </RevealItem>
              <RevealItem as="p" variant="right" className="about-p">
                춤에 대한 열정만 있다면{" "}
                <span className="about-accent">
                  누구나 만취에 들어와 함께 배우고, 공유하며 춤출 수 있습니다!
                </span>
              </RevealItem>
            </RevealGroup>
          </div>
        </div>
      </section>
      <section className="session" id="session">
        <div className="session-inner">
          <div className="session-head">
            <HudLabel index="02">ACTIVITIES</HudLabel>
            <Reveal as="h2" variant="wipe" delay={0.1} className="session-heading">주요 활동</Reveal>
            <Reveal as="p" variant="up" delay={0.2} className="session-count">
              <span>0{sessionIndex + 1}</span> / 0{SESSION_ITEMS.length}
            </Reveal>
          </div>
          <RevealGroup as="ol" className="activity-list" stagger={0.07} delay={0.15}>
            {SESSION_ITEMS.map((item, i) => {
              const open = i === sessionIndex;
              return (
                <RevealItem as="li" key={item.id} className={`activity-row ${open ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className="activity-row__head"
                    id={`activity-tab-${i}`}
                    aria-expanded={open}
                    aria-controls={`activity-panel-${i}`}
                    onClick={() => setSessionIndex(i)}
                  >
                    <span className="activity-row__num">0{i + 1}</span>
                    <span className="activity-row__title">{item.title}</span>
                    <span className="activity-row__icon" aria-hidden="true" />
                  </button>
                  <AnimatePresence initial={false}>
                    {open ? (
                      <motion.div
                        key="body"
                        id={`activity-panel-${i}`}
                        role="region"
                        aria-labelledby={`activity-tab-${i}`}
                        className="activity-row__body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: calmMotion ? 0 : 0.34, ease: EASE }}
                      >
                        <div className="activity-row__inner">
                          <p className="activity-row__desc">{item.description}</p>
                          {item.Extra ? <item.Extra /> : null}
                          {item.links ? (
                            <ul className="activity-row__links">
                              {item.links.map(({ label, href }) => (
                                <li key={href}>
                                  <a className="pubLink" href={href} target="_blank" rel="noopener noreferrer">
                                    {label} <span className="pubLink__arrow pubLink__arrow--out" aria-hidden="true">↗</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </RevealItem>
              );
            })}
          </RevealGroup>
        </div>
      </section>
      <VideoSection index="03" />
      <section className="faq" id="awards">
        <div className="faq-inner">
          <div className="faq-head">
            <HudLabel index="04">FAQ</HudLabel>
            <Reveal as="h2" variant="wipe" delay={0.1} className="faq-heading">자주 묻는 질문</Reveal>
            <Reveal variant="up" delay={0.2} className="faq-more">
              <Link to="/contact" className="pubLink" onClick={() => scrollWindowTopAfterNav("/contact", location)}>
                다른 질문은 문의하기 <span className="pubLink__arrow" aria-hidden="true">→</span>
              </Link>
            </Reveal>
          </div>
          <RevealGroup as="ul" className="faq-list" stagger={0.08} delay={0.15}>
            {QNA_ITEMS.map((item, i) => {
              const isOpen = openFaqIndices.has(i);
              return (
                <RevealItem as="li" key={item.q} className={`faq-item ${isOpen ? "faq-item--open" : ""}`}>
                  <h3 className="faq-q">
                    <button
                      type="button"
                      className="faq-question"
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${i}`}
                      id={`faq-question-${i}`}
                      onClick={() =>
                        setOpenFaqIndices((prev) => {
                          const next = new Set(prev);
                          if (next.has(i)) next.delete(i);
                          else next.add(i);
                          return next;
                        })
                      }
                    >
                      <span className="faq-num" aria-hidden="true">Q{i + 1}</span>
                      <span className="faq-q-text">{item.q}</span>
                      <span className="faq-icon" aria-hidden="true" />
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        id={`faq-answer-${i}`}
                        role="region"
                        aria-labelledby={`faq-question-${i}`}
                        className="faq-answer-outer"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: calmMotion ? 0 : 0.3, ease: EASE }}
                      >
                        <motion.p
                          className="faq-answer"
                          initial={calmMotion ? false : { y: -6 }}
                          animate={{ y: 0 }}
                          transition={{ duration: 0.3, ease: EASE }}
                        >
                          {item.a}
                        </motion.p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </RevealItem>
              );
            })}
          </RevealGroup>
        </div>
      </section>
      <section className="qna qna--awards" id="qna">
        <HudLabel index="05">HISTORY</HudLabel>
        <Reveal as="h2" variant="wipe" delay={0.1} className="qna-heading">주요 행적</Reveal>
        {hiddenHistoryCount > 0 ? (
          <button type="button" className="qna-history-more" onClick={() => setShowAllHistory(true)}>
            이전 행적 {hiddenHistoryCount}개 더 보기 <span aria-hidden="true">↑</span>
          </button>
        ) : null}
        <div className="qna-timeline">
          <HistoryTimeline items={visibleHistory} calm={calmMotion} renderText={renderAwardsTextWithHighlight} />
        </div>
      </section>
      <section className="toJoin" id="toJoin" ref={joinRef}>
        <div className="toJoin-inner">
          <HudLabel index="06">JOIN THE CREW</HudLabel>
          <div className="toJoin-stage">
            <h2 className="toJoin-title">
              <motion.span className="toJoin-title-line" style={calmMotion ? undefined : { x: joinLineA }}>
                <Reveal as="span" variant="chars" duration={0.7}>누구나</Reveal>
              </motion.span>{" "}
              <motion.span className="toJoin-title-line toJoin-title-line--end" style={calmMotion ? undefined : { x: joinLineB }}>
                <Reveal as="span" variant="chars" duration={0.7} delay={0.2}>함께</Reveal>
              </motion.span>
            </h2>
            <Reveal variant="up" delay={0.35} className="toJoin-buttons">
              <Link to="/join" className="pubBtn" onClick={() => scrollWindowTopAfterNav("/join", location)}>
                가입하기 <span className="pubBtn__arrow" aria-hidden="true">→</span>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>
    </div>
    </MotionConfig>
  );
};

export default MainPage;
