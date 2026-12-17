import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HudLabel, Reveal } from "../../components/Reveal/Reveal";
import { FLOW_SECONDS, getStage, home, openStage } from "../../components/ParticleStage/particles";
import { askTilt } from "../../utils/tilt";
import { scrollWindowTopAfterNav } from "../../utils/navScroll";
import { createLastGem } from "./lastGem";
import { WORDS } from "./words";
import "./JoinSection.css";

const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** 3D 를 다 받지 못했으면 이만큼만 기다리고 글부터 보여 준다 */
const PATIENCE = 1.6;
/** 다 모이기를 기다리는 동안 바닥글로 못 내려가게 잡아 두는 최대 시간 */
const GATE_SECONDS = 4;
/** 댄서 속으로 들어가 가입 페이지로 바뀌기까지 (초), 그중 주소가 바뀌는 때 */
const DIVE_SECONDS = 1.5;
const DIVE_SWITCH = 0.56;

/** 눌러 보라는 표시를 댄서에 붙인다 */
const point = (mark) => {
  const at = mark && getStage()?.hintAt();
  if (at) mark.style.translate = `${at[0].toFixed(1)}px ${at[1].toFixed(1)}px`;
};

/**
 * 홈의 마지막 화면. 주요 행적의 마지막 마름모에서 선이 풀려 나와 댄서로 감긴다. 내리는 동안 절반이 풀리고, 다 내려오면 마저 감긴다.
 * 칸은 한 화면보다 길고 안의 화면은 붙어 있어서(sticky), 다 모인 모습을 보고 조금 더 내려야 바닥글이 나온다
 */
export default function JoinSection({ calm }) {
  const root = useRef(null);
  const pin = useRef(null);
  const gem = useRef(null);
  const title = useRef(null);
  const hint = useRef(null);
  const [lit, setLit] = useState(calm);
  const [word, setWord] = useState(0);
  const [leaving, setLeaving] = useState(false);
  /** 댄서가 나와 있는지. 3D 를 못 켜는 기기에서는 댄서 대신 버튼으로 가입한다 */
  const [standing, setStanding] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // 세 화면 앞에서부터 미리 받아 둔다
  useEffect(() => {
    let alive = true;
    const io = new IntersectionObserver((entries) => {
      if (!entries.at(-1).isIntersecting) return; // 빠르게 내리면 여러 번 바뀐 것이 한 번에 온다. 마지막이 지금이다
      io.disconnect();
      void import("../Join/Join").catch(() => {});
      void openStage().then((stage) => {
        if (alive) void stage?.loadDancer().then(() => { if (alive) setStanding(stage.dancerReady); }, () => {}); // 못 받으면 버튼으로 가입한다
      });
    }, { rootMargin: "300% 0px" });
    io.observe(root.current);
    return () => {
      alive = false;
      io.disconnect();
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
        const { text, shapes } = WORDS[Number(title.current.dataset.word)];
        return { text, shapes, font: `${fontWeight} 100px ${fontFamily}`, left: left - base.left, top: top - base.top, width, height };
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
  // 버튼이 빠지면 글자의 자리도 옮겨진다
  useEffect(() => { if (standing) getStage()?.readInk(); }, [standing]);
  const nextWord = () => setWord((i) => (i + 1) % WORDS.length);

  // 움직임을 줄인 화면: 다 모인 모습으로 가만히
  useEffect(() => {
    if (!calm) return undefined;
    const screen = pin.current;
    const place = () => {
      home.top = screen.getBoundingClientRect().top;
      home.near = home.top < window.innerHeight;
      point(hint.current);
    };
    Object.assign(home, { flow: FLOW_SECONDS, hold: 0 });
    setLit(true);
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
    const html = document.documentElement;
    const section = root.current;
    const screen = pin.current; // 페이지를 떠나는 순간 ref 가 먼저 비워진다
    const step = createLastGem(gem.current, section);
    let raf = 0;
    let last = 0;
    let waited = 0;
    let arrived = false;
    let gate = 0; // 0 아직 · 1 잡는 중 · 2 놓아줌 (한 번만)
    let gated = 0;
    Object.assign(home, { near: false, flow: 0, hold: 0 });

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
      last = now;
      const h = window.innerHeight;
      const rect = section.getBoundingClientRect();
      home.top = screen.getBoundingClientRect().top;
      home.near = rect.top < h && rect.bottom > 0;
      const enter = clamp01(1 - rect.top / h);
      arrived = enter > (arrived ? 0.8 : 0.95);
      step(dt, home.flow / FLOW_SECONDS, home);

      const stage = getStage();
      const ready = Boolean(stage?.dancerReady);
      waited = arrived ? waited + dt : 0;
      // 내리는 만큼 풀려 나오고, 되돌아가면 거꾸로 마름모로 감겨 들어간다
      const goal = ready ? FLOW_SECONDS * (arrived ? 1 : 0.55 * clamp01((enter - 0.08) / 0.87)) : 0;
      home.flow = home.flow < goal ? Math.min(goal, home.flow + dt * (arrived ? 1 : 1.5)) : Math.max(goal, home.flow - dt * 2.6);
      const room = rect.height - h;
      home.hold = room > 1 ? clamp01(-rect.top / room) * clamp01((home.flow - 1.3) / 0.6) : 0;
      setLit(home.flow > 1.15 || waited > PATIENCE);
      point(hint.current);

      // 처음 한 번은 댄서가 다 모일 때까지 바닥글을 접어 둔다: 세게 굴려도 여기서 멈춘다
      if (gate === 0 && rect.top > 0 && rect.top < h) {
        gate = 1;
        html.classList.add("join-gate");
      }
      if (gate === 1) {
        if (rect.top < h * 0.1) gated += dt; // 무대가 못 와도 시간이 지나면 놓아준다
        if (home.flow >= FLOW_SECONDS * 0.9 || gated > GATE_SECONDS || rect.top > h) {
          gate = rect.top > h ? 0 : 2;
          html.classList.remove("join-gate");
        }
      }
    };
    const io = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (entries.at(-1).isIntersecting) raf = requestAnimationFrame(tick);
      else home.near = false;
    }, { rootMargin: "120% 0px" });
    io.observe(section);

    // 넘어오다 어중간한 데서 멈추면 마저 데려온다 (내려가던 길에만)
    let lastY = window.scrollY;
    let down = false;
    let touching = false;
    let idle = 0;
    const settle = () => {
      const { top } = section.getBoundingClientRect();
      if (down && !touching && top > 1 && top < window.innerHeight * 0.62) window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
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
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      io.disconnect();
      html.classList.remove("join-gate");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchend", onTouch);
      window.removeEventListener("touchcancel", onTouch);
      home.near = false;
    };
  }, [calm]);

  // 가입하기: 댄서의 등 뒤로 돌아 그 속으로 들어가면 가입 페이지다
  useEffect(() => {
    if (!leaving) return undefined;
    const stay = (e) => e.preventDefault();
    const timer = setTimeout(() => navigate("/join"), DIVE_SECONDS * DIVE_SWITCH * 1000);
    window.addEventListener("wheel", stay, { passive: false });
    window.addEventListener("touchmove", stay, { passive: false });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("wheel", stay);
      window.removeEventListener("touchmove", stay);
    };
  }, [leaving, navigate]);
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
    if (!stage || e.target.closest("a, button")) return null;
    return stage.hitsInk(e.clientX, e.clientY) ? "word" : stage.hitsDancer(e.clientX, e.clientY) ? "dancer" : null;
  };
  const onPress = (e) => {
    const on = onStage(e);
    if (on) askTilt();
    if (on === "word") nextWord();
    else if (on === "dancer" && !dive(e.clientX, e.clientY)) navigate("/join");
  };

  const show = { whileInView: undefined, animate: lit ? "shown" : "hidden" };
  return (
    <>
      <svg ref={gem} className="join-gem" aria-hidden="true">
        <g data-gem="">
          <rect x="-7" y="-7" width="14" height="14" fill="currentColor" opacity="0.2" />
          <rect x="-4" y="-4" width="8" height="8" fill="currentColor" />
        </g>
      </svg>
      <section className={`toJoin ${lit ? "is-lit" : ""} ${leaving ? "is-leaving" : ""}`} id="toJoin" ref={root}>
        <div
          className="toJoin-pin"
          ref={pin}
          onClick={onPress}
          onPointerMove={(e) => {
            const on = onStage(e);
            e.currentTarget.style.cursor = on ? "pointer" : "";
            root.current.toggleAttribute("data-over", on === "dancer");
          }}
          onPointerLeave={() => root.current.removeAttribute("data-over")}
        >
          <div className="toJoin-inner">
            <HudLabel index="06">JOIN THE CREW</HudLabel>
            <h2 className={`toJoin-title ${WORDS[word].tall ? "toJoin-title--tall" : ""}`}>
              <button type="button" ref={title} data-word={word} onClick={nextWord}>{WORDS[word].text}</button>
            </h2>
            {standing ? null : (
              <Reveal variant="up" delay={0.4} className="toJoin-buttons" {...show}>
                <Link to="/join" className="pubBtn" onClick={onJoin}>
                  가입하기 <span className="pubBtn__arrow" aria-hidden="true">→</span>
                </Link>
              </Reveal>
            )}
          </div>
          {standing ? (
            <Link to="/join" className="toJoin-hint" ref={hint} onClick={onJoin}>
              <span className="toJoin-hint__gem" aria-hidden="true" />
              눌러서 가입하기
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}
