import React, { useEffect, useMemo, useRef, useState } from "react";
import { isReducedMotion } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { TAP_MS, tapHand } from "./coach";
import GooRing from "./GooRing";
import Hand from "./Hand";
import { seatRect, settle, useHelper } from "./helper";
import { useHelperLook } from "./helperLook";
import { SEAT } from "./HelperSeat";
import JellyBody from "./JellyBody";
import { usePack } from "./pack";
import { useViewport } from "./useViewport";

/** 요소와 고리 사이 */
const PAD = 3;
/** 위쪽에 혹이 설 자리 */
const HEAD = 34;
const EDGE = 26;

/** 고리를 두를 테두리와 혹의 자리: 화면 밖으로 나가지 않게 */
function ringOf({ rect, side, fx }, screen) {
  const w = rect.w + PAD * 2;
  const h = rect.h + PAD * 2;
  // 알약 · 동그란 버튼은 끝까지 둥글게, 카드와 줄은 모서리만
  const r = rect.h <= 50 ? h / 2 : 16 + PAD;
  const box = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, w, h, r: Math.min(r, w / 2, h / 2) };
  const want = rect.w > 150 ? rect.x + rect.w * 0.78 : box.x;
  const at = Math.min(screen.w - EDGE, Math.max(EDGE, want));
  return {
    box,
    side: side ?? (rect.y < HEAD + 40 && rect.y + rect.h + HEAD < screen.h ? "bottom" : "top"),
    fx: fx ?? (at - rect.x + PAD) / w,
  };
}

const LIFT = 13;
/** 혹이 있는 곳: 젤리는 여기로 날아와서 녹고, 여기에서 다시 뭉친다 */
const bumpOf = ({ box, side, fx }) => ({
  x: box.x + (fx - 0.5) * box.w,
  y: side === "top" ? box.y - box.h / 2 - LIFT : box.y + box.h / 2 + LIFT,
});
const middle = ({ x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2 });

/* ───────── 날아가기 ───────── */

/** 기뻐서 한 번 뛰기: 움츠렸다가(-0.35) 올라갔다(1) 내려온다 */
const HOP_MS = 420;
function hopAt(ms) {
  if (ms < 110) return -0.35 * (ms / 110);
  if (ms < 260) return -0.35 + 1.35 * (1 - (1 - (ms - 110) / 150) ** 2);
  return ms < HOP_MS ? 1 - ((ms - 260) / 160) ** 2 : 0;
}
/** 천천히 떠나 빠르게 가서 부드럽게 앉는다 */
const ease = (p) => (p < 0.4 ? 3.125 * p * p : 1 - (1 - p) ** 3 * (0.5 / 0.216));
/** 가는 사이에 앉을 곳이 옮겨지면 이만큼의 때에 걸쳐 그쪽으로 튼다 */
const TURN_MS = 45;

/** 돌아갈 자리가 아직 놓이지 않았으면 (연습이 끝나며 위 막대에 자리가 생긴다) */
const SEAT_WAIT_MS = 160;

/** 날아가는 몸의 모양: 가는 쪽으로 늘어난다 */
function bodyShape(a, b, p, hop) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const pull = Math.min(0.5, Math.hypot(dx, dy) / 500) * Math.sin(Math.PI * p);
  const turn = Math.atan2(dy, dx);
  const tall = 1 + Math.min(0, hop) * 0.9 + Math.max(0, hop) * 0.12;
  const x = a.x + dx * p - SEAT / 2;
  const y = a.y + dy * p - SEAT / 2 - Math.max(0, hop) * 20;
  return `translate(${x}px, ${y}px) rotate(${turn}rad) scale(${1 + pull}, ${1 - pull * 0.5}) rotate(${-turn}rad) scale(${2 - tall}, ${tall})`;
}

/** 자리에서 요소로, 요소에서 자리로 날아가는 몸. fly(a, b, jump, then) · aim(b) */
function useFlight() {
  const bodyRef = useRef(null);
  const [flight] = useState(() => {
    let frame = 0;
    let to = null;
    const stop = () => {
      cancelAnimationFrame(frame);
      if (bodyRef.current) bodyRef.current.style.opacity = 0;
    };
    const fly = (a, goal, jump, then) => {
      stop();
      to = goal;
      if (isReducedMotion()) {
        then();
        return;
      }
      const wait = jump ? HOP_MS : 0;
      const length = Math.min(460, 260 + Math.hypot(goal.x - a.x, goal.y - a.y) * 0.35);
      const at = { ...goal };
      let start = 0;
      let last = 0;
      const run = (time) => {
        start ||= time;
        const ms = time - start;
        const near = 1 - Math.exp(-(time - (last || time)) / TURN_MS);
        last = time;
        at.x += (to.x - at.x) * near;
        at.y += (to.y - at.y) * near;
        const p = Math.min(1, Math.max(0, (ms - wait) / length));
        const { style } = bodyRef.current;
        style.transform = bodyShape(a, at, ease(p), jump ? hopAt(ms) : 0);
        style.opacity = 1;
        if (p < 1) frame = requestAnimationFrame(run);
        else {
          stop();
          then();
        }
      };
      frame = requestAnimationFrame(run);
    };
    return {
      bodyRef,
      fly,
      stop,
      aim: (goal) => {
        to = goal;
      },
    };
  });
  useEffect(() => flight.stop, [flight]);
  return flight;
}

/* ───────── 그리기 ───────── */

/** 마지막 버튼에는 그 기능의 설명을, 거쳐 가는 버튼에는 이름만으로 모를 때만 */
function wordsOf({ topic, spot, last }, { spots, how }) {
  if (last) return { title: topic.name, note: topic.end ?? topic.say };
  return how[spot] ? { title: spots[spot], note: how[spot] } : null;
}

/** 화면 맨 위의 젤리: 자리에서 날아와 요소를 감싸고, 끝나면 돌아간다 */
const HelperLayer = () => {
  const aim = useHelper((now) => now.aim);
  const ripples = useHelper((now) => now.ripples);
  const out = useHelper((now) => now.out);
  const from = useHelper((now) => now.from);
  const cheer = useHelper((now) => now.cheer);
  const asking = useHelper((now) => now.asking);
  const screen = useViewport();
  const pack = usePack();
  const { ink, figure, look } = useHelperLook(pack.looks);
  const target = useMemo(() => (aim ? ringOf(aim, screen) : null), [aim, screen]);
  /** 요소까지 날아와서 녹았는지. 떠나온 자리가 없으면 바로 녹는다 */
  const [landed, setLanded] = useState(false);
  if (landed !== (target != null && (landed || !from))) setLanded(!landed);
  const ring = landed ? target : null;
  const words = aim?.topic ? wordsOf(aim, pack) : null;
  const lastRef = useRef(null);
  const { bodyRef, fly, stop, aim: retarget } = useFlight();

  useEffect(() => {
    const before = lastRef.current;
    lastRef.current = target;
    if (target) {
      const to = bumpOf(target);
      if (!before && from) fly(middle(from), to, false, () => setLanded(true));
      // 자리로 돌아가던 길이면 그만두고 여기서 바로 감싼다
      else if (!before) stop();
      // 날아가는 사이에 요소가 움직였으면 (키보드가 올라오면) 그쪽으로 튼다
      else retarget(to);
      return undefined;
    }
    // 물어보는 창이 놓이는 동안에는 돌아가지 않는다
    if (!out || asking) return undefined;
    const start = before ? bumpOf(before) : from && middle(from);
    let timer = 0;
    const home = (again) => {
      const seat = seatRect();
      if (seat && start) fly(start, middle(seat), cheer, settle);
      else if (again && start) timer = setTimeout(() => home(false), SEAT_WAIT_MS);
      else settle();
    };
    home(true);
    return () => clearTimeout(timer);
  }, [target, out, asking, from, cheer, fly, stop, retarget]);
  // 다시 달리면 (개발 모드) 처음부터 날아온다
  useEffect(
    () => () => {
      lastRef.current = null;
    },
    [],
  );

  return (
    <div className="fmHelper__layer" aria-hidden="true">
      <GooRing color={ink} figure={figure} look={look} target={ring} ripples={ripples} />
      {ring && words ? <Say key={aim.spot} words={words} label={aim.label} ring={ring} screen={screen} /> : null}
      {ring && !words && aim.label ? <Step text={aim.label} ring={ring} screen={screen} /> : null}
      {ring && aim.tap ? <Tap key={`tap-${aim.spot}`} ring={ring} screen={screen} /> : null}
      <div ref={bodyRef} className="fmHelper__body" style={{ width: SEAT, height: SEAT }}>
        <JellyBody size={SEAT} color={ink} figure={figure} />
      </div>
    </div>
  );
};

const TAP = { length: TAP_MS, still: 700, wait: 500 };
/** 손이 다 들어가는 길이 */
const REACH = 48;
/** 손이 그 버튼을 눌러 보인다 */
const Tap = ({ ring, screen }) => {
  const { x, y } = ring.box;
  // 화면 아래쪽 끝의 버튼은 옆에서 누른다
  const turn = y + REACH < screen.h ? 0 : x + REACH < screen.w ? -90 : 90;
  const at = { x, y: y + (turn ? 0 : 4) };
  return <Hand loop={TAP} moves={tapHand} from={at} to={at} turn={turn} />;
};

const SAY_W = 264;
const SAY_GAP = 10;
/** 설명이 두 줄일 때까지의 높이 */
const SAY_H = 84;
const SIDE = 10;

/** 몇 번째인지 */
const Step = ({ text, ring, screen }) => {
  const { x, y } = bumpOf(ring);
  const beside = x < screen.w - 80 ? { left: x + 22 } : { right: screen.w - x + 22 };
  return (
    <span className="fmHelper__step" style={{ top: y - 11, ...beside }}>
      {text}
    </span>
  );
};

/** 이름과 설명. 캐릭터의 반대쪽에 두고, 자리가 없으면 캐릭터 너머에 둔다 */
const Say = ({ words, label, ring, screen }) => {
  const hush = useHelper((now) => now.hush);
  const { box, side } = ring;
  const top = box.y - box.h / 2 - (side === "top" ? HEAD : 0) - SAY_GAP;
  const bottom = box.y + box.h / 2 + (side === "bottom" ? HEAD : 0) + SAY_GAP;
  const above = top - SAY_H >= 0;
  const below = bottom + SAY_H <= screen.h;
  const under = side === "top" ? below || !above : !above;
  const want = box.x - SAY_W / 2;
  const left = Math.max(SIDE, Math.min(want, screen.w - SAY_W - SIDE));
  const align = left > want ? "flex-start" : left < want ? "flex-end" : "center";
  return (
    <div
      className={`fmSay${under ? " fmSay--under" : ""}${hush ? " fmSay--hush" : ""}`}
      style={{ left, width: SAY_W, justifyContent: align, ...(under ? { top: Math.min(bottom, screen.h - SAY_H) } : { bottom: screen.h - top }) }}
    >
      <div className="fmSay__card">
        <p className="fmSay__title">
          <span>{t(words.title)}</span>
          {label ? <span className="fmSay__step">{label}</span> : null}
        </p>
        <p className="fmSay__note">{t(words.note)}</p>
      </div>
    </div>
  );
};

export default HelperLayer;
