import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoLogoInstagram, IoLogoYoutube } from "react-icons/io5";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Reveal } from "../../components/Reveal/Reveal";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, YOUTUBE_URL } from "../../constants/clubLinks";
import { FLOW_SECONDS, getStage, home, openStage } from "../../components/ParticleStage/particles";
import { askTilt } from "../../utils/tilt";
import { scrollWindowTopAfterNav } from "../../utils/navScroll";
import { WORDS } from "./words";
import "./JoinSection.css";

const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** 3D 를 이만큼(초) 기다려도 댄서가 안 서면 글과 가입하기 버튼으로 보여 준다 */
const GIVE_UP = 9;
/** 댄서의 머리로 다가가 결이 풀리고 가입 페이지의 로고가 그려지기까지 (초), 그중 주소가 바뀌는 때 (다 풀린 결이 돌고 있을 때) */
const DIVE_SECONDS = 2.6;
const DIVE_SWITCH = 0.6;
/** 큰 글자가 다 적히고 나서 정보 · 아래 줄 · 위 메뉴가 뜨기까지 (초) */
const INFO_DELAY = 1;
/** 처음 들어올 때 위 메뉴를 숨기고 스크롤을 막아 두는 가장 긴 시간 (ms). 보통은 정보가 뜰 때 함께 풀린다 */
const INTRO_MAX_MS = 20000;
/** 검은 화면이 흐려져 사라지는 시간 (ms). JoinSection.css 의 .home-cover 와 같게 */
const COVER_FADE_MS = 300;
/** 선이 흘러내려 댄서를 그리는 빠르기: 1 이면 FLOW_SECONDS 초. 카메라도 이 빠르기로 흐름을 따라 내려온다 */
const POUR_RATE = 1.15;
const RETURNED_FROM = 0.9; // 되감아 돌아왔을 때 흐름이 시작하는 데: 큰 글자가 적히기 바로 전 (scene.js 의 uInkSpan 0.95)
/** 가입 페이지로 들어가는 동안 막는 키 (글자를 넣는 칸 위에서는 그대로 둔다) */
const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End"]);
/** 브라우저가 한가할 때 (없으면 바로) */
/** 스크롤을 막는 첫 장면(스플래시)은 이 브라우저로 처음 들어왔을 때 한 번만 */
const SEEN_KEY = "manchui:intro-seen";
const seenIntro = () => {
  try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; }
};
/** 첫 화면에서 내려가기 시작했는지. 붙어 있는 동안 내릴 수 있는 길이의 12% 를 넘으면 사라지고, 4% 안으로 돌아오면 다시 나온다 (그 사이에서 깜빡이지 않게) */
const leftTop = (section, was) => {
  if (!section) return false;
  const rect = section.getBoundingClientRect();
  const room = Math.max(rect.height - window.innerHeight, window.innerHeight * 0.3);
  const down = -rect.top / room;
  return was ? down > 0.04 : down > 0.12;
};
/** 스크롤 맞춤을 켜는 화면 (MainPage.css 와 같게). 휠이 왔다는 것이 곧 마우스 · 터치패드라서 그 밖은 따지지 않는다 */
const PC_SNAP = "(min-width: 640px) and (prefers-reduced-motion: no-preference)";
/** 휠 한 번으로 옮겨 간 뒤 이만큼은 휠을 더 받지 않는다 (옮겨 가는 동안 · 휠이 덜 멈춘 꼬리) */
const STEP_MS = 900;
const markIntro = () => {
  try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* 저장하지 못하면 다음에도 한 번 더 본다 */ }
};
const whenIdle = (run) => (window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 1));

/**
 * 홈의 첫 화면: 검은 무대에 댄서와 큰 글자 (둘 다 ParticleStage 가 그린다).
 * 처음 들어오면 다 받을 때까지 검은 화면이다. 그 뒤 카메라가 머리 위 어둠에서 내려오고, 화면 위에서 선이 흘러내려 머리부터 댄서를 그리고,
 * 큰 글자가 왼쪽부터 적힌다. 댄서를 누르면 머리로 들어가 가입 페이지로 간다.
 * 칸은 한 화면보다 길고 안의 화면은 붙어 있어서(sticky), 조금 내리는 동안 카메라가 얼굴 쪽으로 돈 뒤에 소개가 올라온다
 */
export default function JoinSection({ calm }) {
  const root = useRef(null);
  const pin = useRef(null);
  const title = useRef(null);
  /** 댄서가 거의 다 모였는지 */
  const [lit, setLit] = useState(calm);
  /** 큰 글자가 다 적히고 잠시 본 뒤: 정보와 아래 줄을 띄운다 (한 번 뜨면 그대로) */
  const [shown, setShown] = useState(calm);
  const [word, setWord] = useState(0);
  const [leaving, setLeaving] = useState(false);
  /** 첫 화면에서 내려가기 시작했다: 정보와 큰 글자가 사라진다. 다시 맨 위로 오면 돌아온다 */
  const [away, setAway] = useState(false);
  /** 댄서: null 받는 중 · true 서 있다 · false 3D 를 못 켜서 글과 가입하기 버튼으로 보여 준다 */
  const [standing, setStanding] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  /** 처음 들어올 때 다 받을 때까지 덮는 검은 화면. 무대가 이미 있거나(무대가 있는 페이지에서 옴) 주요 활동으로 바로 들어오면 없다 (MainPage 의 #session) */
  const [covered, setCovered] = useState(() => location.hash !== "#session" && !getStage());
  const firstEntry = useRef(covered);
  /** 들어올 때마다(검은 화면으로 시작할 때): 정보가 뜰 때까지 위 메뉴를 숨긴다. 그 전에 내려가면 바로 나온다 */
  const [bare, setBare] = useState(() => covered && !calm);
  const bareOn = bare && !shown && standing !== false;
  useEffect(() => {
    if (!bareOn) return undefined;
    const html = document.documentElement;
    const scrolledOff = () => { if (window.scrollY > 40) setBare(false); };
    html.classList.add("home-bare");
    scrolledOff();
    window.addEventListener("scroll", scrolledOff, { passive: true });
    const loose = setTimeout(() => setBare(false), INTRO_MAX_MS); // 무엇이 잘못돼도 오래 숨겨 두지 않는다
    return () => {
      clearTimeout(loose);
      html.classList.remove("home-bare");
      window.removeEventListener("scroll", scrolledOff);
    };
  }, [bareOn]);
  /** 맨 처음 들어왔을 때만: 정보가 뜰 때까지 스크롤을 막는다 (정보와 함께 풀린다). 다음부터는 그리는 동안에도 내려갈 수 있다 */
  const [intro, setIntro] = useState(() => covered && !seenIntro());
  const introPlanned = useRef(intro); // 이번에 처음 화면 연출을 보여 주는지. 다른 페이지에서 와서 못 본 사람은 본 것으로 치지 않는다
  const introOn = intro && !calm && standing !== false;
  useEffect(() => {
    if (introPlanned.current && shown && standing) markIntro(); // 댄서와 큰 글자를 끝까지 본 뒤에야 본 것으로 친다
  }, [shown, standing]);
  useEffect(() => {
    if (!introOn) return undefined;
    const html = document.documentElement;
    const stay = (e) => e.preventDefault();
    const stayKey = (e) => {
      if (SCROLL_KEYS.has(e.key) && !e.target.closest?.("input, textarea, select, [contenteditable]")) e.preventDefault();
    };
    html.classList.add("home-intro");
    window.addEventListener("wheel", stay, { passive: false });
    window.addEventListener("touchmove", stay, { passive: false });
    window.addEventListener("keydown", stayKey);
    const loose = setTimeout(() => { setIntro(false); setShown(true); }, INTRO_MAX_MS); // 무엇이 잘못돼도 오래 막아 두지 않는다
    return () => {
      clearTimeout(loose);
      html.classList.remove("home-intro");
      window.removeEventListener("wheel", stay);
      window.removeEventListener("touchmove", stay);
      window.removeEventListener("keydown", stayKey);
    };
  }, [introOn]);
  /** 걷힌 뒤에도 흐려져 사라질 때까지는 둔다. 다 사라지고 나서 선이 흘러내린다 (카메라가 내려오는 것이 가리지 않게) */
  const [coverOn, setCoverOn] = useState(covered);
  const coverNow = useRef(coverOn);
  coverNow.current = coverOn;
  useEffect(() => {
    if (covered || !coverOn) return undefined;
    const gone = setTimeout(() => setCoverOn(false), COVER_FADE_MS);
    return () => clearTimeout(gone);
  }, [covered, coverOn]);
  // 덮여 있는 동안은 스크롤하지 못한다. 댄서와 글꼴을 다 받으면(못 받으면 GIVE_UP 뒤에) 걷는다
  useEffect(() => {
    if (!covered) return undefined;
    const html = document.documentElement;
    html.classList.add("home-loading");
    return () => html.classList.remove("home-loading");
  }, [covered]);
  useEffect(() => {
    if (!covered || standing === null) return undefined;
    let alive = true;
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    const fonts = Promise.race([document.fonts?.ready ?? Promise.resolve(), wait(1500)]); // 글꼴이 안 오면 오래 기다리지 않는다
    // 셰이더가 다 만들어져야 내려오는 장면이 처음부터 보인다 (느린 기기는 오래 걸려서 끝을 둔다)
    const drawn = Promise.race([getStage()?.whenBuilt?.() ?? Promise.resolve(), wait(4000)]);
    void Promise.all([fonts, drawn]).then(() => {
      if (!alive) return;
      if (standing) getStage()?.readInk(); // 받은 글꼴로 큰 글자를 다시 잰다
      setCovered(false);
    });
    return () => { alive = false; };
  }, [covered, standing]);

  // 무대(댄서)를 차린다. 차리는 동안 화면이 한 번 길게 멈춰서, 첫 그림이 나간 뒤에 시작한다
  useEffect(() => {
    let alive = true;
    const later = () => whenIdle(() => { void import("../Join/Join").catch(() => {}); }); // 가입 페이지는 댄서가 선 뒤에 미리 받아 둔다
    const fail = () => {
      if (!alive) return;
      setStanding((now) => now ?? false);
      // 3D 없이 보여 준 정보와 위 메뉴는, 댄서가 늦게 와도 다시 감추지 않는다
      setShown(true);
      setIntro(false);
      later();
    };
    let giveUp = 0;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        giveUp = setTimeout(fail, GIVE_UP * 1000); // 정말 차리기 시작한 때부터 잰다 (뒤에 열린 탭은 그림을 그리지 않는다)
        void openStage().then((stage) => {
          if (!alive) return;
          if (!stage) { fail(); return; }
          stage.loadDancer().then(() => {
            if (!alive) return;
            clearTimeout(giveUp); // 섰으면 정보는 글자가 다 적힌 뒤에 나온다 (늦게 서도 미리 띄우지 않게)
            setStanding(stage.dancerReady);
            later();
          }, fail);
        });
      });
    });
    return () => {
      alive = false;
      clearTimeout(giveUp);
      cancelAnimationFrame(frame);
    };
  }, []);

  // 큰 글자는 무대가 그려서 댄서와 겹친 자리의 색을 바꾼다. 무대가 없으면 아래의 글자가 그대로 보인다
  // (떠날 때 무대가 다음 페이지를 알기 전에 치워야 해서 useLayoutEffect)
  useLayoutEffect(() => {
    const section = root.current, screen = pin.current;
    const ink = {
      place: () => {
        const base = screen.getBoundingClientRect(), { left, top, width, height } = title.current.getBoundingClientRect();
        const { fontWeight, fontFamily } = getComputedStyle(title.current);
        const { text, shapes, tall } = WORDS[Number(title.current.dataset.word)];
        // 한글 · 한자는 획이 굵고 커서 가로 번짐을 짧게
        return { text, shapes, font: `${fontWeight} 100px ${fontFamily}`, left: left - base.left, top: top - base.top, width, height, bleed: tall ? 0.4 : 1 };
      },
      drawn: () => section.setAttribute("data-inked", ""),
    };
    home.ink = ink;
    getStage()?.readInk();
    return () => { if (home.ink === ink) home.ink = null; };
  }, []);
  // 글자를 누르면 영어 → 한글 → 한자
  const turned = useRef(word);
  useEffect(() => {
    if (turned.current === word) return;
    turned.current = word;
    getStage()?.readInk(true);
  }, [word]);
  // 가입하기 버튼이 들고 나면 글자의 자리도 옮겨진다
  useEffect(() => { if (standing !== null) getStage()?.readInk(); }, [standing]);
  const nextWord = () => setWord((i) => (i + 1) % WORDS.length);

  // 움직임을 줄인 화면: 다 모인 모습으로 가만히
  useEffect(() => {
    if (!calm) return undefined;
    const screen = pin.current;
    const place = () => {
      const { top, bottom } = screen.getBoundingClientRect();
      home.top = top;
      home.near = top < window.innerHeight && bottom > 0; // 지나 내려가면 무대를 쉬게 한다
      home.away = leftTop(root.current, home.away);
      setAway(home.away);
    };
    Object.assign(home, { flow: FLOW_SECONDS, hold: 0 });
    setLit(true);
    setShown(true);
    place();
    const placed = setTimeout(place, 600); // 댄서가 그려진 뒤의 자리
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      clearTimeout(placed);
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      home.near = false;
    };
  }, [calm, standing]);

  useEffect(() => {
    if (calm) return undefined;
    const section = root.current;
    const screen = pin.current; // 페이지를 떠나는 순간 ref 가 먼저 비워진다
    let raf = 0;
    let last = 0;
    let doneFor = 0;
    Object.assign(home, { near: false, flow: 0, hold: 0, away: false, entry: firstEntry.current ? "first" : "back" });

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
      last = now;
      const h = window.innerHeight;
      const rect = section.getBoundingClientRect();
      home.top = screen.getBoundingClientRect().top;
      home.near = rect.top < h && rect.bottom > 0;
      home.away = leftTop(section, home.away);
      setAway(home.away);
      // 선은 머리 위 한 점에서 흘러내려 머리부터 그리고, 카메라가 그 흐름을 따라 내려온다 (scene.js 의 CRANE)

      const stage = getStage();
      const ready = Boolean(stage?.dancerReady && stage.built); // 그릴 준비가 안 됐으면 흐름도 기다린다
      // 검은 화면이 걷히고, 다른 페이지에서 돌아왔으면 그 페이지의 사물이 다 풀린 뒤에 그리기 시작한다
      // 다이브를 거꾸로 되감아 왔으면 댄서는 벌써 감겨 있으니 큰 글자가 적히는 데(RETURNED_FROM)부터 간다
      const from = stage?.returned ? RETURNED_FROM : 0;
      if (!coverNow.current && !stage?.settling) home.flow = ready ? Math.min(FLOW_SECONDS, Math.max(home.flow, from) + dt * POUR_RATE) : Math.max(0, home.flow - dt * 2.6);
      const room = rect.height - h;
      home.hold = room > 1 ? clamp01(-rect.top / room) * clamp01((home.flow - 1.3) / 0.6) : 0;
      const formed = home.flow > 1.15;
      setLit(formed);
      // 큰 글자는 flow 가 다 차면 다 적힌다 (scene.js 의 uInkSpan). 그 뒤 INFO_DELAY 초
      doneFor = home.flow >= FLOW_SECONDS ? doneFor + dt : 0;
      if (doneFor >= INFO_DELAY) {
        setShown(true);
        setIntro(false);
      }
    };
    const io = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (entries.at(-1).isIntersecting) raf = requestAnimationFrame(tick);
      else home.near = false;
    }, { rootMargin: "10% 0px" });
    io.observe(section);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      home.near = false;
    };
  }, [calm]);

  // 가입하기: 댄서의 머리로 다가가면 결이 머리부터 풀려 돌고, 그 결을 따라가면 가입 페이지다. 그동안 스크롤은 제자리
  useEffect(() => {
    if (!leaving) return undefined;
    const stay = (e) => e.preventDefault();
    const stayKey = (e) => {
      if (SCROLL_KEYS.has(e.key) && !e.target.closest?.("input, textarea, select, [contenteditable]")) e.preventDefault();
    };
    const timer = setTimeout(() => navigate("/join"), DIVE_SECONDS * DIVE_SWITCH * 1000);
    window.addEventListener("wheel", stay, { passive: false });
    window.addEventListener("touchmove", stay, { passive: false });
    window.addEventListener("keydown", stayKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("wheel", stay);
      window.removeEventListener("touchmove", stay);
      window.removeEventListener("keydown", stayKey);
    };
  }, [leaving, navigate]);
  // PC: 첫 화면에서 휠을 한 번만 내려도 ABOUT 머리로, ABOUT 머리에서 한 번 올리면 맨 위로 간다.
  // CSS 맞춤(MainPage.css)만으로는 휠이 부드럽게 오거나 맞춤이 꺼진 브라우저에서 첫 화면 중간에 멈춰 서므로 직접 옮긴다
  useEffect(() => {
    if (calm) return undefined;
    const pc = window.matchMedia(PC_SNAP);
    let until = 0;
    const step = (e) => {
      if (!pc.matches || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const html = document.documentElement;
      if (html.classList.contains("home-intro") || html.classList.contains("home-loading")) return; // 막아 둔 동안은 그대로
      const about = document.getElementById("about");
      if (!about) return;
      const y = window.scrollY, head = Math.round(about.getBoundingClientRect().top + y);
      const now = performance.now();
      if (now < until && y <= head + 2) { e.preventDefault(); return; }
      const to = e.deltaY > 0 && y < head - 2 ? head : e.deltaY < 0 && y > 2 && y <= head + 2 ? 0 : null;
      if (to === null) return;
      e.preventDefault();
      until = now + STEP_MS;
      window.scrollTo({ top: to, behavior: "smooth" });
    };
    window.addEventListener("wheel", step, { passive: false });
    return () => window.removeEventListener("wheel", step);
  }, [calm]);
  const dive = (x, y) => {
    const stage = getStage();
    if (calm || !stage || home.flow < FLOW_SECONDS * 0.6) return false;
    stage.press(x, y);
    stage.dive("join", DIVE_SECONDS);
    setLeaving(true);
    return true;
  };
  const onJoin = (e) => {
    const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    if (plain && dive(e.clientX || left + width / 2, e.clientY || top + height / 2)) e.preventDefault();
    else scrollWindowTopAfterNav("/join", location);
  };
  /** 누른 자리: 큰 글자 · 댄서 · 빈 곳 */
  const onStage = (e) => {
    const stage = getStage();
    if (!stage || e.target.closest("a, button, .toJoin-foot")) return null; // 아래 줄의 빈자리를 눌러도 댄서로 들어가지 않게
    return stage.hitsInk(e.clientX, e.clientY) ? "word" : stage.hitsDancer(e.clientX, e.clientY) ? "dancer" : null;
  };
  const onPress = (e) => {
    const on = onStage(e);
    if (on === "word") {
      askTilt();
      nextWord();
    } else if (on === "dancer") {
      askTilt(); // 폰을 기울이는 것을 쓰겠냐는 물음(iOS)도 정말 누른 때에만
      if (!dive(e.clientX, e.clientY)) navigate("/join");
    }
  };
  const toAbout = () => document.getElementById("about")?.scrollIntoView({ behavior: calm ? "instant" : "smooth" });

  const show = { whileInView: undefined, animate: lit || standing === false ? "shown" : "hidden" };
  const state = [lit && "is-lit", shown && "is-shown", away && "is-away", leaving && "is-leaving", standing === null && "is-waiting", standing === false && "is-plain"];
  return (
    <section className={["toJoin", ...state].filter(Boolean).join(" ")} id="toJoin" ref={root}>
      <span className="toJoin-snap" aria-hidden="true" />
      <div
        className="toJoin-pin"
        ref={pin}
        onClick={onPress}
        onPointerMove={(e) => { e.currentTarget.style.cursor = onStage(e) ? "pointer" : ""; }}
      >
        {/* 큰 글자는 화면 아래쪽, 동아리 정보는 화면 양쪽 가장자리에 세로로, 맨 아래 줄에 링크와 안내 */}
        <p className="toJoin-side toJoin-side--left"><span lang="en">HANYANG UNIV. ERICA</span>한양대학교 ERICA 중앙동아리</p>
        <p className="toJoin-side toJoin-side--right"><span lang="en">DANCE CREW</span>종합예술 댄스동아리</p>
        <div className="toJoin-inner">
          <h1 className={`toJoin-title ${WORDS[word].tall ? "toJoin-title--tall" : ""}`}>
            <button type="button" ref={title} data-word={word} onClick={nextWord}>{WORDS[word].text}</button>
          </h1>
          {standing === false ? (
            <Reveal variant="up" delay={0.4} className="toJoin-buttons" {...show}>
              <Link to="/join" className="pubBtn" onClick={onJoin}>
                가입하기 <span className="pubBtn__arrow" aria-hidden="true">→</span>
              </Link>
            </Reveal>
          ) : null}
        </div>
        <div className="toJoin-foot">
          <div className="toJoin-social">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="만취 인스타그램"><IoLogoInstagram aria-hidden="true" /></a>
            <a href={YOUTUBE_URL} target="_blank" rel="noopener noreferrer" aria-label="만취 유튜브"><IoLogoYoutube aria-hidden="true" /></a>
          </div>
          {/* 아래로 내려 보라는 안내: 조금 내리면 사라진다 (JoinSection.css) */}
          <div className="toJoin-next">
            <button type="button" onClick={toAbout}>
              만취 알아보기 <span aria-hidden="true">↓</span>
            </button>
          </div>
          <a className="toJoin-handle" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">{INSTAGRAM_HANDLE}</a>
        </div>
      </div>
      {coverOn
        ? createPortal(<div className={`home-cover ${covered ? "" : "is-gone"}`} aria-hidden="true" />, document.body)
        : null}
    </section>
  );
}
