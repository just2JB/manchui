import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FRAME_MS, MOVE_MS, frameHand, moveHand, planFrame, reached } from "../../../../Formation/helper/coach";
import Hand from "../../../../Formation/helper/Hand";
import { setGrip, slip, useHelper } from "../../../../Formation/helper/helper";
import { useLoop } from "../../../../Formation/helper/useLoop";
import { DANCER_RADIUS } from "../model/formationModel";
import { t } from "../model/i18n";
import { arrowHead } from "./geometry";
import { useFrameValue } from "./useStageFrame";

/** 여러 명을 골라야 하는 버튼을 안내할 때도 감싸는 손을 보인다 */
const FRAME = { kind: "frame" };
/** 움직임 줄이기에서 멈춰 보일 때: 손가락이 누르고 있는 모습 */
const STILL_MS = 700;
/** 꾹 누르지 않고 끌어서 밀린 무대를 되돌리기까지 */
const BACK_MS = 450;

/** 무대 칸에서의 자리 재기 { x, y, unit, width, height }: 화면 좌표(m)의 원점 · 1m 의 px · 칸 크기. 화면을 옮기거나 칸이 바뀌면 다시 잰다 */
function usePlace(on, hostRef, svgRef, viewBox) {
  const [place, setPlace] = useState(null);
  // 무대와 함께 처음 그려질 때는 (PC 에서 모드를 바꾸면) 감싼 칸이 뒤이어 붙는다: 다 붙은 다음에
  useEffect(() => {
    if (!on) return undefined;
    const measure = () => {
      const matrix = svgRef.current?.getScreenCTM();
      if (!matrix) return;
      const { left, top, width, height } = hostRef.current.getBoundingClientRect();
      setPlace({ x: matrix.e - left, y: matrix.f - top, unit: matrix.a, width, height });
    };
    // 그리고 나서 재야 옮긴 화면이 반영되어 있다. 처음 달 때도 한 번 불린다
    const watch = new ResizeObserver(measure);
    watch.observe(hostRef.current);
    return () => watch.disconnect();
  }, [on, hostRef, svgRef, viewBox]);
  return on ? place : null;
}

/**
 * 무대 위에서 손을 그려 어디를 눌러 어디까지 끄는지 보인다 (도우미의 연습 · 여러 명 고르기 안내).
 * gripped: 꾹 눌러 영역 고르기가 준비됐거나 끌고 있다 · 나머지는 FormationStage 의 것
 */
const CoachLayer = ({ hostRef, svgRef, viewer, layout, stage, dancers, frames, gripped }) => {
  const coach = useHelper((now) => now.coach ?? (now.aim?.spot === "crowd" ? FRAME : null));
  const teaching = useHelper((now) => now.practice != null && now.coach != null);
  const on = coach != null;
  useEffect(() => {
    if (!on) return undefined;
    setGrip(gripped);
    return () => setGrip(false);
  }, [on, gripped]);
  // 연습에서 빈 곳을 바로 끌면 무대가 밀린다: 되돌려 놓는다
  const { reset, viewBox } = viewer;
  const slid = teaching && viewer.panned;
  useEffect(() => {
    if (!slid) return undefined;
    const timer = setTimeout(() => {
      reset();
      slip();
    }, BACK_MS);
    return () => clearTimeout(timer);
  }, [slid, viewBox, reset]);

  const place = usePlace(on, hostRef, svgRef, viewBox);
  const { toView } = layout;
  const toPx = useCallback(
    (p) => {
      const at = toView(p);
      return { x: place.x + at.x * place.unit, y: place.y + at.y * place.unit };
    },
    [place, toView],
  );
  if (!on || !place) return null;
  const room = { toPx, unit: place.unit, width: place.width, height: place.height, frames };
  return (
    <div className="fmCoach" aria-hidden="true">
      {coach.kind === "move" ? <Move {...room} coach={coach} dancers={dancers} /> : <Frame {...room} coach={coach} stage={stage} gripped={gripped} />}
    </div>
  );
};

/** 도우미가 감쌀 자리 */
const CoachSpot = ({ name, at, r }) => <span className="fmCoach__spot" data-spot={name} style={{ left: at.x - r, top: at.y - r, width: r * 2, height: r * 2 }} />;

/* ───────── 점선 자리까지 옮기기 ───────── */

/** 고리 위에 선 캐릭터의 키 */
const JELLY = 36;
const TAG_H = 24;

const Move = ({ coach, dancers, frames, toPx, unit, width, height }) => {
  const { from, to, held } = coach;
  const r = Math.max(12, (DANCER_RADIUS + 0.1) * unit);
  const people = useMemo(
    () => dancers.filter(({ id }) => to[id] && from[id]).map(({ id, color }) => ({ id, color, a: toPx(from[id]), b: toPx(to[id]) })),
    [dancers, from, to, toPx],
  );
  const near = useFrameValue(frames, (frame) => held && reached(frame.positions, to));
  const [lead] = people;
  if (!lead) return null;
  /** 화면에서 위로 가는지. 말은 가는 쪽의 너머에 적는다 */
  const up = lead.b.y < lead.a.y;
  // 끄는 동안에는 그 자리에 도우미가 서 있다
  const off = r + 6 + (held ? JELLY : 0);
  return (
    <>
      <CoachSpot name="coach-to" at={lead.b} r={r} />
      <svg className="fmCoach__art">
        {people.map(({ id, color, a, b }) => {
          const line = held ? null : between(a, b, DANCER_RADIUS * unit + 3, r + 3);
          return (
            <g key={id}>
              {line ? (
                <>
                  <line {...line} className="fmCoach__line" />
                  <polygon points={arrowHead(line, 9)} className="fmCoach__tip" />
                </>
              ) : null}
              <circle
                cx={b.x}
                cy={b.y}
                r={r}
                className={`fmCoach__goal${near ? " fmCoach__goal--near" : ""}`}
                style={{ fill: color, stroke: near ? undefined : color }}
              />
            </g>
          );
        })}
      </svg>
      {held && !near ? null : (
        <Tag x={lead.b.x} y={lead.b.y + (up ? -off - TAG_H : off)} text={held ? t("손 떼기") : t("여기까지")} width={width} height={height} />
      )}
      {held ? null : <Drag people={people} r={DANCER_RADIUS * unit} />}
    </>
  );
};

const MOVE = { length: MOVE_MS, still: STILL_MS };
/** 손이 한 명을 끌면 흐린 사람들이 함께 따라간다 */
const Drag = ({ people, r }) => {
  const [{ a, b }] = people;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const follow = useCallback(
    (ms) => {
      const [seen, , gone] = moveHand(ms);
      return { opacity: gone > 0 ? seen * 0.6 : 0, transform: `translate(${dx * gone}px, ${dy * gone}px)` };
    },
    [dx, dy],
  );
  return (
    <>
      <div ref={useLoop(follow, MOVE)} className="fmCoach__ghosts">
        {people.map(({ id, color, a: at }) => (
          <span key={id} style={{ left: at.x - r, top: at.y - r, width: r * 2, height: r * 2, background: color }} />
        ))}
      </div>
      <Hand loop={MOVE} moves={moveHand} from={a} to={b} />
    </>
  );
};

/** 두 자리 사이의 줄. 양 끝을 그만큼 뺀다 */
function between(a, b, near, far) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < near + far + 6) return null;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return { x1: a.x + ux * near, y1: a.y + uy * near, x2: b.x - ux * far, y2: b.y - uy * far };
}

/* ───────── 빈 곳에서 끌어 감싸기 ───────── */

/** 누를 자리를 감싸는 크기 */
const CORNER = 13;

/** coach: 다시 가리킬 때마다 새것이라, 그때의 자리로 다시 잰다 */
const Frame = ({ coach, stage, frames, gripped, toPx, width, height }) => {
  const box = useMemo(() => coach && planFrame(frames.get().positions, stage), [coach, frames, stage]);
  const corners = useMemo(() => box && [toPx(box.a), toPx(box.b)], [box, toPx]);
  if (!corners) return null;
  const [a, b] = corners;
  /** 상자 안쪽 */
  const sx = b.x < a.x ? -1 : 1;
  const sy = b.y < a.y ? -1 : 1;
  const rect = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
  return (
    <>
      <CoachSpot name="coach-from" at={a} r={CORNER} />
      <CoachSpot name="coach-to" at={b} r={CORNER} />
      <svg className="fmCoach__art">
        <rect {...rect} rx={6} className="fmCoach__box" />
        <circle cx={a.x} cy={a.y} r={5} className="fmCoach__tip" />
        <circle cx={b.x} cy={b.y} r={5} className="fmCoach__tip" />
      </svg>
      {gripped ? null : (
        <>
          <Sweep a={a} b={b} rect={rect} />
          <Tag x={a.x + sx * 22} y={a.y + (sy > 0 ? -TAG_H - 8 : 8)} text={t("여기를 꾹")} side={sx > 0 ? "right" : "left"} width={width} height={height} />
        </>
      )}
      <Tag x={b.x - sx * 22} y={b.y + (sy > 0 ? 8 : -TAG_H - 8)} text={t("여기까지")} side={sx > 0 ? "left" : "right"} width={width} height={height} />
    </>
  );
};

const SWEEP = { length: FRAME_MS, still: STILL_MS };
const grow = (ms) => {
  const [seen, , gone] = frameHand(ms);
  return { opacity: seen, transform: `scale(${gone})` };
};
const Sweep = ({ a, b, rect }) => (
  <>
    <div
      ref={useLoop(grow, SWEEP)}
      className="fmCoach__area"
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, transformOrigin: `${a.x - rect.x}px ${a.y - rect.y}px` }}
    />
    <Hand loop={SWEEP} moves={frameHand} from={a} to={b} />
  </>
);

/** 자리 옆에 붙이는 짧은 말. 무대 칸에 놓을 자리가 없으면 적지 않는다: 안내 줄에도 같은 말이 있다 */
const TAG_W = 120;
const ALIGN = { left: "flex-end", middle: "center", right: "flex-start" };
const Tag = ({ x, y, text, side = "middle", width, height }) => {
  if (y < 0 || y + TAG_H > height) return null;
  const want = { left: x - TAG_W, middle: x - TAG_W / 2, right: x }[side];
  return (
    <div className="fmCoach__tag" style={{ left: Math.max(4, Math.min(width - TAG_W - 4, want)), top: y, width: TAG_W, justifyContent: ALIGN[side] }}>
      <span>{text}</span>
    </div>
  );
};

export default CoachLayer;
