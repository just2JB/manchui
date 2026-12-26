import React, { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { leap } from "../../../../../../utils/spring";
import { SETTINGS, readFlag } from "../../model/editorSettings";
import { DANCER_COLORS, DANCER_RADIUS, normalizeStage } from "../../model/formationModel";
import StageFloor from "../../stage/StageFloor";
import { stageLayout } from "../../stage/stageLayout";
import { t } from "../../model/i18n";

/* 움직임은 앱 opening/Gathering.tsx 와 같다 */

/** 모여 있는 초 · 멀리 갈 사람이 먼저 떠나고 가까이 설 사람은 이만큼 늦게 떠난다 · 모두 멈출 때까지 */
const HUDDLE_SEC = 0.12;
const LATE_SEC = 0.09;
const LEAP_SEC = 0.95;
/** 눈에는 다 선 것으로 보일 때 (ms). 편집기가 먼저 떠도 이때까지는 보인다 */
export const GATHER_MS = 620;
/** 모였을 때 가운데에서 떨어진 만큼 (제자리까지 가는 길이의 비율) */
const HUDDLE = 0.14;

/** 다 서고도 기다리는 동안: 왼쪽부터 차례로 뛰었다 앉는다 */
const WAVE_SEC = 1.5;
const HOP_PART = 0.4;
const HOP = {
  when: [0, 0.2, 0.4, 0.58, 0.72, 0.86, 1],
  up: [0, 0.72, 1, 0.66, 0, 0, 0],
  tall: [1, 1.16, 1, 1.14, 0.8, 1.06, 1],
};
const HOP_HIGH = 0.45;
/** 걷힐 때 뛰던 사람이 제자리에 내려앉는 ms. 아래에 나타나는 편집기의 점과 겹쳐 둘로 보이지 않게 한다 */
const LAND_MS = 110;

/** 누가 어디 서는지 모를 때 대신 서는 다섯 (가운데에서 떨어진 만큼, m) */
const STAND_INS = [
  [-1.6, -0.6],
  [-0.8, 0],
  [0, 0.6],
  [0.8, 0],
  [1.6, -0.6],
].map(([dx, dy], i) => ({ dx, dy, color: DANCER_COLORS[i] }));
const NOBODY = "var(--club-text-muted)";

/** 점의 테두리까지 넣은 반지름 */
const EDGE = DANCER_RADIUS + 0.01;

function leapFrames({ dx, dy }, late, unit) {
  const far = (Math.hypot(dx, dy) * (1 - HUDDLE)) / (DANCER_RADIUS * 2);
  const { inputRange, at, along, across } = leap(far, HUDDLE_SEC + late, LEAP_SEC);
  const angle = Math.atan2(dy, dx);
  return inputRange.map((offset, i) => {
    const way = unit * (HUDDLE + (1 - HUDDLE) * at[i]);
    // 가는 쪽으로 돌려서 늘리고 되돌린다
    return {
      offset,
      transform: `translate(${dx * way}px, ${dy * way}px) rotate(${angle}rad) scale(${along[i]}, ${across[i]}) rotate(${-angle}rad)`,
    };
  });
}

/** turn: 왼쪽 끝 0 → 오른쪽 끝 1 (뛰는 차례) */
function hopFrames(turn, unit) {
  const start = (1 - HOP_PART) * turn;
  const rest = { translate: "0 0", scale: "1 1" };
  const hop = HOP.when.map((t, i) => ({
    offset: Math.min(1, start + HOP_PART * t),
    translate: `0 ${-HOP.up[i] * HOP_HIGH * unit}px`,
    scale: `${1 / HOP.tall[i]} ${HOP.tall[i]}`,
  }));
  return [{ offset: 0, ...rest }, ...hop, { offset: 1, ...rest }];
}

/** 무대 칸의 크기를 재서 1m 의 px(unit)와 무대 가운데의 자리(x, y)를 정한다. 그리기 전에 재서 한 박자 늦게 나타나지 않는다 */
function useFit({ base, toView, center }) {
  const ref = useRef(null);
  const [fit, setFit] = useState(null);
  useLayoutEffect(() => {
    const middle = toView(center);
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = ref.current;
      const unit = Math.min(w / base.w, h / base.h);
      const x = (w - base.w * unit) / 2 + (middle.x - base.x) * unit;
      const y = (h - base.h * unit) / 2 + (middle.y - base.y) * unit;
      setFit((now) => (now?.unit === unit && now.x === x && now.y === y ? now : { unit, x, y }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [base, toView, center]);
  return [ref, fit];
}

/**
 * 편집기의 무대와 같은 자리에 그린 바닥과, 가운데에서 첫 대형으로 뛰어가 서는 사람들.
 * 움직임을 미리 다 만들어 브라우저에 맡기므로, 아래에서 편집기를 그리느라 바쁜 동안에도 끊기지 않는다.
 * preview: 무대와 첫 대형 (모르면 null) · still: 처음부터 제자리에 서 있다 · leaving: 걷히기 시작했는지
 */
const Gathering = ({ preview, mirrored, still, leaving }) => {
  // 보는 방향은 편집기가 기억하는 대로
  const [view] = useState(() => ({ flipped: readFlag(SETTINGS.flipped), mirrored: readFlag(SETTINGS.mirrored) }));
  const stage = useMemo(() => normalizeStage(preview ? { ...preview.extra, width: preview.w, depth: preview.h } : {}), [preview]);
  const layout = useMemo(() => stageLayout(stage, view.flipped, mirrored && view.mirrored), [stage, view, mirrored]);
  const people = useMemo(() => {
    if (!preview) return STAND_INS;
    // 사람이 없는 대형: 이 대형의 사람으로 보이지 않게 흐리게
    if (preview.dots.length === 0) return STAND_INS.map((one) => ({ ...one, color: NOBODY }));
    const middle = layout.toView(layout.center);
    return preview.dots.map((dot) => {
      const { x, y } = layout.toView(dot);
      return { dx: x - middle.x, dy: y - middle.y, color: dot.c };
    });
  }, [preview, layout]);
  const [box, fit] = useFit(layout);
  const layer = useRef(null);
  const began = useRef(null);

  useLayoutEffect(() => {
    if (!fit || still) return undefined;
    began.current ??= performance.now();
    const farthest = Math.max(0.01, ...people.map(({ dx, dy }) => Math.hypot(dx, dy)));
    const first = Math.min(...people.map(({ dx }) => dx));
    const span = Math.max(0.01, Math.max(...people.map(({ dx }) => dx)) - first);
    const runs = [...layer.current.children].flatMap((spot, i) => {
      const person = people[i];
      const late = LATE_SEC * (1 - Math.hypot(person.dx, person.dy) / farthest);
      return [
        spot.animate(leapFrames(person, late, fit.unit), LEAP_SEC * 1000),
        spot.firstElementChild.animate(hopFrames((person.dx - first) / span, fit.unit), {
          delay: LEAP_SEC * 1000,
          duration: WAVE_SEC * 1000,
          iterations: Infinity,
        }),
      ];
    });
    // 여는 사이에 칸의 크기가 바뀌었으면 움직이던 데서 잇는다
    const gone = performance.now() - began.current;
    for (const run of runs) run.currentTime = gone;
    return () => runs.forEach((run) => run.cancel());
  }, [fit, people, still]);

  useLayoutEffect(() => {
    if (!leaving || !layer.current) return;
    for (const { firstElementChild: body } of layer.current.children) {
      const { translate, scale } = getComputedStyle(body);
      body.getAnimations().forEach((run) => run.cancel());
      if (translate !== "none") body.animate([{ translate, scale }, { translate: "0 0", scale: "1 1" }], LAND_MS);
    }
  }, [leaving]);

  const { base } = layout;
  return (
    <div className="fmStageView" ref={box} role="progressbar" aria-label={t("대형 여는 중")}>
      {preview ? (
        <svg className="fmStage" viewBox={`${base.x} ${base.y} ${base.w} ${base.h}`} pointerEvents="none" aria-hidden="true">
          <StageFloor stage={stage} layout={layout} />
        </svg>
      ) : null}
      {fit ? (
        <div className="fmGather" ref={layer} style={{ left: fit.x, top: fit.y, "--dot": `${EDGE * 2 * fit.unit}px` }} aria-hidden="true">
          {people.map(({ dx, dy, color }, i) => (
            <span key={i} className="fmGather__spot" style={{ transform: `translate(${dx * fit.unit}px, ${dy * fit.unit}px)` }}>
              <svg className="fmGather__dot" viewBox={`${-EDGE} ${-EDGE} ${EDGE * 2} ${EDGE * 2}`}>
                <circle r={DANCER_RADIUS} fill={color} className="fmDancer__dot" />
                <circle r={DANCER_RADIUS - 0.035} className="fmDancer__shine" />
              </svg>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export default memo(Gathering);
