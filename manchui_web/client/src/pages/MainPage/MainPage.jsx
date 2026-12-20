import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { scrollWindowTopAfterNav } from "../../utils/navScroll";
import { motion, AnimatePresence, MotionConfig, useInView, useReducedMotion, useScroll, useSpring, useTransform, useMotionValueEvent } from "motion/react";
import "../../components/PublicPage/publicButton.css";
import "./MainPage.css";
import { HISTORY_VISIBLE_YEARS, splitAwardHighlights, useClubHistory } from "./historyContent";
import { Reveal, RevealGroup, RevealItem, HudLabel } from "../../components/Reveal/Reveal";
import { INSTAGRAM_URL } from "../../constants/clubLinks";
import VideoSection from "./VideoSection";
import HistoryTimeline from "./HistoryTimeline";
import ActivityModel from "./ActivityModel";
import JoinSection from "./JoinSection";
import { ABOUT_LOGO } from "../../components/ParticleStage/particles";
import RailToc from "./RailToc";
import { TOC_IDS } from "./homeSections";
import TypeText from "../../components/TypeText/TypeText";
import { SCROLL_TOP_EVENT } from "../../utils/navScroll";

const EASE = [0.22, 1, 0.36, 1];
/** 스크롤 맞춤을 켜는 키 (MainPage.css 의 main-snap--wheel) */
const SNAP_KEYS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"]);
/** 이번에 휠이나 스크롤 키를 쓴 적이 있는지: 홈에 다시 와도 처음부터 맞춤을 켠다 */
let snapSeen = false;
/** 마지막 화면: 줄마다 차례로 올라오고, 로고는 흐릿했다가 또렷해진다 */
const HERO_ITEM = {
  hidden: { opacity: 0, y: 22 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};
const HERO_LOGO = {
  hidden: { opacity: 0, scale: 1.06, filter: "blur(14px)" },
  // 다 나타나면 흐림을 아예 뗀다: blur(0px) 라도 남아 있으면 스크롤할 때마다 로고를 다시 칠한다
  shown: { opacity: 1, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" }, transition: { duration: 0.9, ease: EASE } },
};
/**
 * 홈의 마지막 화면 (예전의 첫 화면): 긴 로고와 문구, 가입하기. 첫 화면은 댄서다 (JoinSection).
 * 화면에 들어오면 줄마다 차례로 올라오고, 문구가 한 자씩 적힌다
 */
const CrewEnd = ({ calm }) => {
  const location = useLocation();
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.4 });
  const play = calm || seen;
  // 주요 행적은 맞춤 없이 읽으니, 넘어오다 어중간한 데서 멈추면 마저 데려온다 (내려가던 길에만, 손을 뗐을 때)
  useEffect(() => {
    const section = ref.current;
    if (!section) return undefined;
    let lastY = window.scrollY;
    let down = false;
    let touching = false;
    let idle = 0;
    const settle = () => {
      const { top } = section.getBoundingClientRect();
      if (down && !touching && top > 1 && top < window.innerHeight * 0.62) window.scrollTo({ top: window.scrollY + top, behavior: calm ? "instant" : "smooth" });
    };
    const rest = () => {
      clearTimeout(idle);
      idle = setTimeout(settle, 150);
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 0.5) down = y > lastY;
      lastY = y;
      rest();
    };
    const onTouch = (e) => {
      touching = e.touches.length > 0;
      rest();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchend", onTouch, { passive: true });
    window.addEventListener("touchcancel", onTouch, { passive: true });
    return () => {
      clearTimeout(idle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchend", onTouch);
      window.removeEventListener("touchcancel", onTouch);
    };
  }, [calm]);
  return (
    <section className="copy copy--header" id="crew" ref={ref}>
      <motion.div className="copy-header"
        initial={calm ? false : "hidden"} animate={play ? "shown" : "hidden"}
        variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.1, delayChildren: 0.1 } } }}>
        <p className="copy-header-tagline">
          <TypeText text="BY CHANCE · HOWEVER · YOU DANCE · FOREVER" start={play} delay={0.05} speed={10} calm={calm} />
        </p>
        <motion.h2 className="copy-header-mark" variants={HERO_LOGO}>
          <img className="copy-header-logo" src="/logos/longLogo.svg" alt="만취" width="1749" height="634" draggable="false" />
        </motion.h2>
        <p className="copy-header-crew">
          <TypeText text="MANCHUI DANCE CREW" start={play} delay={0.2} speed={18} calm={calm} />
        </p>
        <p className="copy-header-desc">
          <TypeText text="한양대학교 ERICA 중앙동아리 소속 종합예술 댄스동아리" start={play} delay={0.32} speed={13} calm={calm} />
        </p>
        <motion.div className="copy-header-buttons" variants={HERO_ITEM}>
          <Link to="/join" className="pubBtn" onClick={() => scrollWindowTopAfterNav("/join", location)}>
            가입하기 <span className="pubBtn__arrow" aria-hidden="true">→</span>
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
};

/** ABOUT 의 로고: 어두운 채로 올라와서, 섹션이 자리 잡는 동안 불이 켜지듯 밝아진다 (크기는 거의 그대로). 지금은 꺼 둔다 (ABOUT_LOGO) */
const AboutLogo = ({ section, calm }) => {
  const { scrollYProgress: enter } = useScroll({ target: section, offset: ["start end", "start start"] });
  const smooth = useSpring(enter, { stiffness: 200, damping: 36, restDelta: 0.0005 });
  const lit = useTransform(smooth, [0.4, 1], [0, 1]);
  const scale = useTransform(smooth, [0.4, 1], [1.05, 1]);
  return <motion.div className="about-logo" aria-hidden="true" style={calm ? undefined : { scale, opacity: lit }} />;
};

/**
 * 왼쪽 세로 목차와 그 상태. 스크롤마다 바뀌는 값은 여기만 들고 있어서, 스크롤해도 홈 전체가 다시 그려지지 않는다
 */
const HomeRail = () => {
  const { scrollY } = useScroll();
  // 화면 가운데를 지난 마지막 섹션이 지금 섹션
  const [activeSection, setActiveSection] = useState(TOC_IDS[0]);
  /** ABOUT 머리가 화면 위에 맞춰졌는지: 그 뒤부터 왼쪽 목차를 보인다 */
  const [pastAbout, setPastAbout] = useState(false);
  // 홈 · 로고를 눌러 맨 위로 가는 중에는 바로 숨긴다 (다 올라가거나 직접 스크롤하면 풀림)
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
    const about = document.getElementById("about")?.getBoundingClientRect();
    setPastAbout(Boolean(about && about.top <= 2));
    const mid = window.innerHeight / 2;
    let current = TOC_IDS[0];
    for (const id of TOC_IDS.slice(1)) {
      const r = document.getElementById(id)?.getBoundingClientRect();
      if (r && r.top <= mid) current = id;
    }
    setActiveSection(current);
  });
  // 첫 화면(댄서)과 마지막 화면 · 바닥글에서는 숨긴다
  return <RailToc visible={!goingTop && pastAbout && activeSection !== TOC_IDS.at(-1)} active={activeSection} />;
};

const INSTAGRAM_LINK = { label: "인스타그램에서 볼 수 있어요", href: INSTAGRAM_URL };

/** 주요 활동. links: 설명 아래 링크 (href: 바깥 주소 · section: 이 페이지 안의 섹션) */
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
    links: [{ label: "영상 모두 보기", section: "videos" }],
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

/** 활동마다 빈자리에 뜨는 사물 (things.js): 폰 · 스피커 · 폭죽 · 모자 · 술잔 */
const ACTIVITY_MODELS = ["actChallenge", "actClass", "actFestival", "actShow", "actParty"];
const FAQ_MODELS = ["actAsk"];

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
  const [sessionIndex, setSessionIndex] = useState(0);
  const [openFaqIndices, setOpenFaqIndices] = useState(() => new Set([0]));
  const history = useClubHistory();
  const [showAllHistory, setShowAllHistory] = useState(false);
  const hiddenHistoryCount = showAllHistory ? 0 : Math.max(0, history.length - HISTORY_VISIBLE_YEARS);
  const visibleHistory = history.slice(hiddenHistoryCount);

  const { scrollY } = useScroll();
  const aboutRef = useRef(null);

  // PC: 스크롤이 멈추면 가까운 섹션 머리에 화면을 맞춘다 (CSS scroll-snap, 이 페이지에서만)
  // 떠날 때는 다음 페이지가 맨 위로 올리기 전에 풀어야 한다 (useLayoutEffect).
  // 남아 있으면 다음 페이지의 바닥글 끝(맞춤 지점)으로 끌려가 스크롤이 내려간 채 열린다
  // 맞춤은 휠이나 스크롤 키를 쓰는 사람에게만 켠다 (손가락으로 쓸어 넘기는 화면은 그대로)
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("main-snap");
    const on = () => { snapSeen = true; root.classList.add("main-snap--wheel"); };
    const onKey = (e) => { if (SNAP_KEYS.has(e.key) && !e.target.closest?.("input, textarea, select, [contenteditable]")) on(); };
    if (snapSeen) on();
    window.addEventListener("wheel", on, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", on);
      window.removeEventListener("keydown", onKey);
      root.classList.remove("main-snap", "main-snap--free", "main-snap--wheel");
    };
  }, []);
  // 주요 행적은 자유롭게 읽게: 자주 묻는 질문 머리를 지나 마지막 화면 머리에 닿기 전까지는 맞춤을 끈다.
  // 자주 묻는 질문 · 마지막 화면 머리에 맞춰 있을 때는 켜져 있어서, 휠 한 번이면 주요 행적 머리로 들어온다
  // (꺼 두면 브라우저가 다음 맞춤 지점인 마지막 화면으로 건너뛰어 주요 행적을 지나쳐 버린다)
  // 마지막 화면에서 더 내려 바닥글로 갈 때도 끈다: 켜 두면 휠 한 칸으로는 자꾸 되돌아온다
  // (상태로 두지 않고 바로 바꾼다: 상태가 바뀔 때마다 홈 전체가 다시 그려진다)
  useMotionValueEvent(scrollY, "change", () => {
    const a = document.getElementById("awards")?.getBoundingClientRect();
    const end = document.getElementById(TOC_IDS.at(-1))?.getBoundingClientRect();
    document.documentElement.classList.toggle("main-snap--free", Boolean(a && end && a.top < -1 && Math.abs(end.top) > 1));
  });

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
      <HomeRail />
      <JoinSection calm={Boolean(calmMotion)} />
      <section className={`about ${ABOUT_LOGO ? "" : "about--bare"}`} id="about" ref={aboutRef}>
        {ABOUT_LOGO ? <AboutLogo section={aboutRef} calm={calmMotion} /> : null}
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
            <ActivityModel names={ACTIVITY_MODELS} index={sessionIndex} />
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
                          {item.links ? (
                            <ul className="activity-row__links">
                              {item.links.map(({ label, href, section }) => (
                                <li key={label}>
                                  {section ? (
                                    <button
                                      type="button"
                                      className="pubLink"
                                      onClick={() => document.getElementById(section)?.scrollIntoView({ behavior: calmMotion ? "instant" : "smooth" })}
                                    >
                                      {label} <span className="pubLink__arrow pubLink__arrow--down" aria-hidden="true">↓</span>
                                    </button>
                                  ) : (
                                    <a className="pubLink" href={href} target="_blank" rel="noopener noreferrer">
                                      {label} <span className="pubLink__arrow pubLink__arrow--out" aria-hidden="true">↗</span>
                                    </a>
                                  )}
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
            <ActivityModel names={FAQ_MODELS} index={0} />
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
      <CrewEnd calm={Boolean(calmMotion)} />
    </div>
    </MotionConfig>
  );
};

export default MainPage;
