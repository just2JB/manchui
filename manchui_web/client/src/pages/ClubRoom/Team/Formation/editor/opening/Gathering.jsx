import React, { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { leap, springTrack } from "../../../../../../utils/spring";
import { SETTINGS, readFlag } from "../../model/editorSettings";
import { DANCER_COLORS, DANCER_RADIUS, normalizeStage } from "../../model/formationModel";
import StageFloor from "../../stage/StageFloor";
import { stageLayout } from "../../stage/stageLayout";
import { t } from "../../model/i18n";
import { spread } from "./spread";

/* 움직임은 앱 opening/Gathering.tsx 와 같다 */

/** 온 화면에 서 있는 초 · 멀리 갈 사람이 먼저 떠나고 가까이 설 사람은 이만큼 늦게 떠난다 · 모두 멈출 때까지 */
const STAND_SEC = 0.16;
const LATE_SEC = 0.08;
const GATHER_SEC = 0.96;
/** 모이기 시작해서 눈에는 다 선 것으로 보일 때까지 (ms). 편집기가 먼저 떠도 이때까지는 보인다 */
export const GATHER_MS = 640;

/** 바닥이 사람들과 함께 제자리로 줄어드는 표 */
const SHRINK_AT = STAND_SEC + LATE_SEC / 2;
const SHRINK = springTrack({ hz: 2.2, over: 0.012 }, SHRINK_AT, GATHER_SEC);
/** 줄어들기 직전에, 크게 그린 바닥을 걷어서 그 아래의 제 크기로 그린 바닥을 드러내는 초. 한 장으로 하면 기다리는 동안이나 다 선 뒤에 선이 흐리다 */
const SWAP_SEC = 0.07;
const SWAP = [
  { offset: 0, opacity: 1 },
  { offset: (SHRINK_AT - SWAP_SEC) / GATHER_SEC, opacity: 1 },
  { offset: SHRINK_AT / GATHER_SEC, opacity: 0 },
  { offset: 1, opacity: 0 },
];
/** 처음에 무대가 화면보다 큰 만큼: 테두리가 화면 밖에 있다 */
const FILL = 1.04;

/** 온 화면에 서 있을 때 점의 지름: 한 사람이 쓰는 칸의 비율 · 가장 클 때 (px) */
const BIG = 0.34;
const BIGGEST = 52;
const POP_MS = 220;
const POP = [
  { opacity: 0, scale: "0 0", easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  { offset: 0.2, opacity: 1 },
  { opacity: 1, scale: "1 1" },
];

/** 서버의 답을 기다리는 동안: 왼쪽 위부터 차례로 뛰었다 앉는다 */
const WAVE_AFTER_MS = 260;
const WAVE_SEC = 1.6;
const HOP_PART = 0.4;
const HOP = {
  when: [0, 0.2, 0.4, 0.58, 0.72, 0.86, 1],
  up: [0, 0.72, 1, 0.66, 0, 0, 0],
  tall: [1, 1.16, 1, 1.14, 0.8, 1.06, 1],
};
/** 뛰는 높이 (점의 지름이 1) · 모이기 시작할 때 뛰던 사람이 내려앉는 ms */
const HOP_HIGH = 0.85;
const LAND_MS = 110;

/** 누가 어디 서는지 모르는 동안 대신 서는 다섯 */
const STAND_INS = DANCER_COLORS.slice(0, 5).map((color, x) => ({ x, y: 0, color }));

/** 점의 테두리까지 넣은 반지름 */
const EDGE = DANCER_RADIUS + 0.01;

/** 편집기의 무대와 같은 자리. unit: 1m 의 px · (x, y): 본무대 한가운데 */
function placeIn({ base, toView, center }, slot) {
  const unit = Math.min(slot.w / base.w, slot.h / base.h);
  const middle = toView(center);
  return {
    unit,
    x: slot.x + slot.w / 2 + (middle.x - base.x - base.w / 2) * unit,
    y: slot.y + slot.h / 2 + (middle.y - base.y - base.h / 2) * unit,
  };
}

/** 화면을 꽉 채운 바닥(far)이 제자리(near)로 줄어드는 모습들. drawn: 그 장에 그린 크기와 무대 가운데 · (cx, cy): 그 장의 한가운데 */
const shrinkFrames = (far, near, drawn, cx, cy) =>
  SHRINK.at.map((p, i) => {
    const scale = (far.unit + (near.unit - far.unit) * p) / drawn.unit;
    const x = far.x + (near.x - far.x) * p - cx - (drawn.x - cx) * scale;
    const y = far.y + (near.y - far.y) * p - cy - (drawn.y - cy) * scale;
    return { offset: SHRINK.inputRange[i], transform: `translate(${x}px, ${y}px) scale(${scale})` };
  });

const wayOf = ({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y);

/** 한 사람이 뛰어가 서는 모습들. size: 온 화면에 서 있을 때의 지름 · last: 다 섰을 때는 그것의 몇 배인지 */
function leapFrames(person, late, { size, last }) {
  const { from, to } = person;
  const { inputRange, at, along, across } = leap(wayOf(person) / (size * last), STAND_SEC + late, GATHER_SEC);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return at.map((p, i) => {
    const x = from.x + (to.x - from.x) * p;
    const y = from.y + (to.y - from.y) * p;
    // 가면서 제 크기로 작아진다. 가는 쪽으로 돌려서 늘리고 되돌린다
    const grown = last + (1 - last) * (1 - Math.min(1, p));
    const shape = `rotate(${angle}rad) scale(${along[i] * grown}, ${across[i] * grown}) rotate(${-angle}rad)`;
    return { offset: inputRange[i], transform: `translate(${x}px, ${y}px) ${shape}` };
  });
}

/** turn: 왼쪽 위 0 → 오른쪽 아래 1 (뛰는 차례) */
function hopFrames(turn, size) {
  const start = (1 - HOP_PART) * turn;
  const rest = { translate: "0 0", scale: "1 1" };
  const hop = HOP.when.map((when, i) => ({
    offset: Math.min(1, start + HOP_PART * when),
    translate: `0 ${-HOP.up[i] * HOP_HIGH * size}px`,
    scale: `${1 / HOP.tall[i]} ${HOP.tall[i]}`,
  }));
  return [{ offset: 0, ...rest }, ...hop, { offset: 1, ...rest }];
}

/** gone: 시작하고 지난 ms. 화면의 크기가 바뀌어 다시 만들어도 움직이던 데서 잇는다 */
function play(el, frames, options, gone) {
  const run = el.animate(frames, options);
  run.currentTime = gone;
  return run;
}

/**
 * 온 화면이 무대인 것처럼 크게 흩어져 있던 사람들이 첫 대형으로 모인다. 바닥도 함께 줄어들어 편집기의 무대와 같은 자리에 같은 크기로 선다.
 * 서버의 답을 기다리는 동안에는 모이지 않고 온 화면에서 차례로 뛴다.
 * 움직임을 미리 다 만들어 브라우저에 맡기므로, 아래에서 편집기를 그리느라 바쁜 동안에도 끊기지 않는다.
 * preview: 무대와 첫 대형 (모르면 null) · w, h: 덮는 크기 · open: 사람들이 흩어져 서는 곳 · slot: 편집기의 무대가 놓일 칸
 * still: 동작 줄이기. 처음부터 제자리에 서 있다
 */
const Gathering = ({ preview, mirrored, w, h, open, slot, waiting, still }) => {
  // 보는 방향은 편집기가 기억하는 대로
  const [view] = useState(() => ({ flipped: readFlag(SETTINGS.flipped), mirrored: readFlag(SETTINGS.mirrored) }));
  const stage = useMemo(() => normalizeStage(preview ? { ...preview.extra, width: preview.w, depth: preview.h } : {}), [preview]);
  const layout = useMemo(() => stageLayout(stage, view.flipped, mirrored && view.mirrored), [stage, view, mirrored]);
  const far = useMemo(() => ({ unit: Math.max(w / stage.width, h / stage.depth) * FILL, x: w / 2, y: h / 2 }), [stage, w, h]);
  const near = useMemo(() => placeIn(layout, slot), [layout, slot]);

  const crowd = preview?.dots.length ? preview.dots : null;
  // 바로 열리면 대신 설 사람이 필요 없다
  const [standIns] = useState(waiting && !crowd);
  const [seats] = useState(crowd ? crowd.length : STAND_INS.length);
  const { people, dot } = useMemo(() => {
    const inside = ({ x, y }) => ({ x: open.x + x, y: open.y + y });
    if (crowd) {
      const middle = layout.toView(layout.center);
      const spots = crowd.map(layout.toView);
      const { at, room } = spread(spots, open.w, open.h, seats);
      const small = DANCER_RADIUS * 2 * near.unit;
      const size = Math.max(small, Math.min(room * BIG, BIGGEST));
      const to = ({ x, y }) => ({ x: near.x + (x - middle.x) * near.unit, y: near.y + (y - middle.y) * near.unit });
      return {
        people: spots.map((spot, i) => ({ from: inside(at[i]), to: to(spot), color: crowd[i].c ?? "var(--club-text)" })),
        dot: { size, last: small / size },
      };
    }
    const { at, room } = spread(STAND_INS, open.w, open.h);
    // 사람이 없는 대형이면 이 대형의 사람으로 보이지 않게 흐리게
    const stand = ({ color }, i) => ({ from: inside(at[i]), to: inside(at[i]), color: preview ? "var(--club-text-muted)" : color });
    return { people: standIns ? STAND_INS.map(stand) : [], dot: { size: Math.min(room * BIG, BIGGEST), last: 1 } };
  }, [crowd, layout, near, open, preview, seats, standIns]);

  const bigFloor = useRef(null);
  const smallFloor = useRef(null);
  const spots = useRef(null);
  const appeared = useRef(null);
  const left = useRef(null);

  // 나타난다 · 기다리는 동안 차례로 뛴다
  useLayoutEffect(() => {
    if (still) return undefined;
    appeared.current ??= performance.now();
    const gone = performance.now() - appeared.current;
    const bodies = [...spots.current.children].map((spot) => spot.firstElementChild);
    const runs = bodies.map((body) => play(body, POP, { duration: POP_MS, fill: "backwards" }, gone));
    if (waiting) {
      const wave = { delay: WAVE_AFTER_MS, duration: WAVE_SEC * 1000, iterations: Infinity };
      const turnOf = ({ from }) => ((from.x - open.x) / open.w + (from.y - open.y) / open.h) / 2;
      runs.push(...bodies.map((body, i) => play(body, hopFrames(turnOf(people[i]), dot.size), wave, gone)));
    }
    return () => {
      const looks = bodies.map((body) => {
        const { translate, scale } = getComputedStyle(body);
        return { translate, scale };
      });
      for (const run of runs) run.cancel();
      // 뛰던 사람은 내려앉는다
      bodies.forEach((body, i) => {
        if (looks[i].translate !== "none") body.animate([looks[i], { translate: "0 0", scale: "1 1" }], LAND_MS);
      });
    };
  }, [dot, open, people, still, waiting]);

  // 모인다. 기다리는 동안에는 첫 모습에 멈춰 둔다
  useLayoutEffect(() => {
    if (!waiting) left.current ??= performance.now();
    const all = GATHER_SEC * 1000;
    const gone = still ? all : waiting ? 0 : performance.now() - left.current;
    const farthest = Math.max(1, ...people.map(wayOf));
    const moves = [
      [bigFloor.current, shrinkFrames(far, near, far, w / 2, h / 2)],
      [bigFloor.current, SWAP],
      [smallFloor.current, shrinkFrames(far, near, near, slot.x + slot.w / 2, slot.y + slot.h / 2)],
      ...people.map((person, i) => [spots.current.children[i], leapFrames(person, LATE_SEC * (1 - wayOf(person) / farthest), dot)]),
    ];
    const runs = moves.filter(([el]) => el).map(([el, frames]) => play(el, frames, { duration: all, fill: "both" }, gone));
    if (waiting && !still) for (const run of runs) run.pause();
    // 대신 서 있던 사람은 갈 곳이 없다
    if (!waiting && !crowd) {
      const vanish = { opacity: [1, 0], scale: ["1 1", "0 0"] };
      for (const spot of spots.current.children) runs.push(play(spot.firstElementChild, vanish, { duration: LAND_MS, fill: "forwards" }, gone));
    }
    return () => runs.forEach((run) => run.cancel());
  }, [crowd, dot, far, h, near, people, slot, still, w, waiting]);

  const { base } = layout;
  const middle = layout.toView(layout.center);
  // 가까이에서 볼수록 선이 굵어야 줄어드는 동안 굵기가 갑자기 바뀌지 않는다
  const line = far.unit / near.unit;
  return (
    <div className="fmStageView fmGather" role="progressbar" aria-label={t("대형 여는 중")}>
      {preview ? (
        <svg
          ref={smallFloor}
          className="fmGather__floor"
          viewBox={`${base.x} ${base.y} ${base.w} ${base.h}`}
          style={{ left: slot.x, top: slot.y, width: slot.w, height: slot.h }}
          aria-hidden="true"
        >
          <StageFloor stage={stage} layout={layout} />
        </svg>
      ) : null}
      <svg
        ref={bigFloor}
        className="fmGather__floor fmGather__floor--big"
        viewBox={`${middle.x - w / far.unit / 2} ${middle.y - h / far.unit / 2} ${w / far.unit} ${h / far.unit}`}
        style={{ left: 0, top: 0, width: w, height: h, "--line": `${line}px`, "--dash": `${line * 5}px ${line * 4}px` }}
        aria-hidden="true"
      >
        <StageFloor stage={stage} layout={layout} />
      </svg>
      <div ref={spots} style={{ "--dot": `${(dot.size * EDGE) / DANCER_RADIUS}px` }} aria-hidden="true">
        {people.map(({ color }, i) => (
          <span key={i} className="fmGather__spot">
            <svg className="fmGather__dot" viewBox={`${-EDGE} ${-EDGE} ${EDGE * 2} ${EDGE * 2}`}>
              <circle r={DANCER_RADIUS} fill={color} className="fmDancer__dot" />
              <circle r={DANCER_RADIUS - 0.035} className="fmDancer__shine" />
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
};

export default memo(Gathering);
