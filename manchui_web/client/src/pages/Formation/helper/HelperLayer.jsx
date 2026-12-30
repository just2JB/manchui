import React, { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { TAP_MS, tapHand } from "./tapHand";
import Hand from "./Hand";
import { seatRect, settle, useHelper } from "./helper";
import { useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import { usePack } from "./pack";
import { RIDER, riderAt } from "./ringArt";
import Ring from "./Ring";
import { useFlight } from "./useFlight";
import { useViewport } from "./useViewport";

/** 요소와 테두리 사이 */
const PAD = 4;
/** 위쪽에 캐릭터가 앉을 자리 */
const HEAD = 36;
const EDGE = 26;

/** 테두리와 캐릭터가 앉을 자리: 화면 밖으로 나가지 않게 */
function ringOf({ no, rect, side, fx }, screen) {
  const w = rect.w + PAD * 2;
  const h = rect.h + PAD * 2;
  // 알약 · 동그란 버튼은 끝까지 둥글게, 카드와 줄은 모서리만
  const r = rect.h <= 50 ? h / 2 : 16 + PAD;
  const box = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, w, h, r: Math.min(r, w / 2, h / 2) };
  const want = rect.w > 150 ? rect.x + rect.w * 0.78 : box.x;
  const at = Math.min(screen.w - EDGE, Math.max(EDGE, want));
  return {
    no,
    box,
    side: side ?? (rect.y < HEAD + 40 && rect.y + rect.h + HEAD < screen.h ? "bottom" : "top"),
    fx: fx ?? (at - rect.x + PAD) / w,
  };
}
const seatOn = ({ box, side, fx }) => riderAt(box, side, fx);
const middle = ({ x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2 });

/** 돌아갈 자리가 아직 없으면 (화면이 바뀌는 중이면) 한 번만 이만큼 기다린다 */
const SEAT_WAIT_MS = 160;

/** 마지막 버튼에는 그 기능의 설명을, 거쳐 가는 버튼에는 이름만으로 모를 때만 */
function wordsOf({ topic, spot, last }, { spots, how }) {
  if (last) return { title: topic.name, note: topic.end ?? topic.say };
  return how[spot] ? { title: spots[spot], note: how[spot] } : null;
}

/** 화면 맨 위의 도우미: 자리에서 날아와 요소 위에 앉고, 끝나면 돌아간다 */
const HelperLayer = () => {
  const aim = useHelper((now) => now.aim);
  const ripples = useHelper((now) => now.ripples);
  const out = useHelper((now) => now.out && !now.asking);
  const back = useHelper((now) => now.back);
  const from = useHelper((now) => now.from);
  const cheer = useHelper((now) => now.cheer);
  const screen = useViewport();
  const pack = usePack();
  const { ink, figure, look } = useHelperLook(pack.looks);
  const target = useMemo(() => (aim ? ringOf(aim, screen) : null), [aim, screen]);
  /** 다 날아와서 앉은 곳(aim.no). 앉아야 테두리와 설명이 나온다 */
  const [sat, setSat] = useState(0);
  const ring = target && sat === target.no ? target : null;
  const words = aim?.topic ? wordsOf(aim, pack) : null;
  const satRef = useRef(0);
  const { bodyRef, flight } = useFlight();

  useEffect(() => {
    const { place, wait, go, hide, squash } = flight;
    if (target) {
      const { no } = target;
      const to = seatOn(target);
      // 앉아 있는 버튼이 스크롤되면 붙어 간다
      if (satRef.current === no) place(to);
      else {
        satRef.current = 0;
        go(from && middle(from), to, () => {
          satRef.current = no;
          setSat(no);
          squash();
        });
      }
      return undefined;
    }
    satRef.current = 0;
    if (!out) {
      hide();
      return undefined;
    }
    if (!back) {
      // 가리킬 것을 찾는 동안 있던 자리에서 기다린다
      if (from) wait(middle(from));
      return undefined;
    }
    let timer = 0;
    const home = (again) => {
      const seat = seatRect();
      if (seat) go(from && middle(from), middle(seat), settle, cheer);
      else if (again) timer = setTimeout(() => home(false), SEAT_WAIT_MS);
      else settle();
    };
    home(true);
    return () => clearTimeout(timer);
  }, [target, out, back, from, cheer, flight]);
  useEffect(() => {
    if (ripples) flight.squash();
  }, [ripples, flight]);

  return (
    <div className="fmHelper__layer" aria-hidden="true">
      <Ring color={ink} look={look} target={ring} />
      {ring && words ? <Say key={aim.spot} words={words} label={aim.label} ring={ring} screen={screen} /> : null}
      {ring && !words && aim.label ? <Step text={aim.label} ring={ring} screen={screen} /> : null}
      {ring && aim.tap ? <Tap key={`tap-${aim.spot}`} ring={ring} screen={screen} /> : null}
      <div ref={bodyRef} className="fmHelper__body">
        <span>
          <JellyBody size={RIDER} color={ink} figure={figure} />
        </span>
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
  const { x, y } = seatOn(ring);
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
