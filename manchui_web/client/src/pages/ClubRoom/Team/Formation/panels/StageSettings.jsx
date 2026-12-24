import React, { useState } from "react";
import { IoAdd, IoBrushOutline, IoRemove, IoTrashOutline } from "react-icons/io5";
import { EXTRA_MAX, GRID_MAX, GRID_MIN, GRID_PRESETS, MARK_SHAPES, STAGE_MAX, STAGE_MIN, gridOf, stageFloor } from "../model/formationModel";
import { MarkGlyph } from "../stage/MarkGlyph";

const SIZE_PRESETS = [
  { label: "연습실", width: 8, depth: 6 },
  { label: "기본", width: 10, depth: 8 },
  { label: "중형", width: 12, depth: 8 },
  { label: "대형", width: 16, depth: 10 },
];

const half = (v) => Math.round(Number(v) * 2) / 2;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const tenth = (v) => Math.round(Number(v) * 10) / 10;

/** − 값 + : 버튼은 반 칸씩 (1칸 = 격자 한 칸), 가운데 숫자는 눌러서 바로 입력 */
const Stepper = ({ label, value, min, max, step = 0.5, round = half, unit = "칸", disabled, onChange, compact }) => {
  const set = (raw) => {
    const v = clamp(round(raw), min, max);
    if (Number.isFinite(v) && v !== value) onChange(v);
  };
  return (
    <div className={`fmStepper${compact ? " fmStepper--compact" : ""}`}>
      <span className="fmStepper__label">{label}</span>
      <div className="fmStepper__box">
        <button
          type="button"
          className="fmStepper__btn"
          disabled={disabled || value <= min}
          onClick={() => set(value - step)}
          aria-label={`${label} 줄이기`}
        >
          <IoRemove aria-hidden />
        </button>
        <input
          key={value}
          className="fmStepper__input"
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          defaultValue={value}
          disabled={disabled}
          aria-label={`${label}(${unit})`}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => set(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <button
          type="button"
          className="fmStepper__btn"
          disabled={disabled || value >= max}
          onClick={() => set(value + step)}
          aria-label={`${label} 늘리기`}
        >
          <IoAdd aria-hidden />
        </button>
      </div>
    </div>
  );
};

const Switch = ({ on, onChange, label }) => (
  <label className={`fmPill${on ? " fmPill--on" : ""}`}>
    <span className="fmPill__text">{on ? "있음" : "없음"}</span>
    <input
      type="checkbox"
      role="switch"
      className="fmPill__input"
      checked={on}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
    />
    <span className="fmPill__track" aria-hidden="true">
      <span className="fmPill__thumb" />
    </span>
  </label>
);

/** 작은 무대 그림: 무대 아래 공간 · 돌출 무대까지 바로 보인다 (관객은 아래) */
const StageMini = ({ stage }) => {
  const floor = stageFloor(stage);
  return (
    <svg className="fmStageMini" viewBox={floor.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {floor.front ? (
        <rect x={floor.front.x} y={floor.front.y} width={floor.front.w} height={floor.front.h} className="fmThumbFront" />
      ) : null}
      <polygon points={floor.outline} className="fmStageMini__floor" />
    </svg>
  );
};

/** 무대 설정: 크기 · 무대 아래 공간 · 돌출 무대 · 관객 방향 · 삭제 */
const StageSettings = ({
  doc,
  canEdit,
  flipped,
  onToggleFlipped,
  onResize,
  onStartMarking,
  onClearMarks,
  onDelete,
}) => {
  const marks = doc.stage.marks ?? [];
  const stage = doc.stage;
  const thrust = stage.thrust ?? null;
  const update = (patch) => onResize({ ...stage, ...patch });
  const updateThrust = (patch) => update({ thrust: { ...thrust, ...patch } });

  // 돌출 무대 위치 슬라이더: 끄는 동안은 그림만, 놓으면 한 번 기록
  const [offsetDraft, setOffsetDraft] = useState(null);
  const offsetMax = thrust ? Math.max(0, (stage.width - thrust.width) / 2) : 0;
  const offset = offsetDraft ?? thrust?.offset ?? 0;
  const commitOffset = () => {
    if (offsetDraft == null) return;
    if (offsetDraft !== thrust?.offset) updateThrust({ offset: offsetDraft });
    setOffsetDraft(null);
  };
  const previewStage = thrust && offsetDraft != null ? { ...stage, thrust: { ...thrust, offset: offsetDraft } } : stage;

  const floorOn = ["front", "back", "left", "right"].some((side) => stage[side] > 0);

  return (
    <section className="fmPanel fmStageSet" aria-labelledby="fm-panel-stage">
      <h2 id="fm-panel-stage" className="fmPanel__title">
        무대
      </h2>

      {canEdit ? (
        <>
          <div className="fmStageSet__card">
            <div className="fmStageSet__head">
              <strong>크기</strong>
              <span>
                {stage.width} × {stage.depth}칸
              </span>
            </div>
            <div className="fmStageSet__presets" role="group" aria-label="크기 프리셋">
              {SIZE_PRESETS.map((p) => {
                const on = stage.width === p.width && stage.depth === p.depth;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`fmStageSet__preset${on ? " fmStageSet__preset--on" : ""}`}
                    aria-pressed={on}
                    onClick={() => !on && update({ width: p.width, depth: p.depth })}
                  >
                    <span>{p.label}</span>
                    <small>
                      {p.width}×{p.depth}
                    </small>
                  </button>
                );
              })}
            </div>
            <div className="fmStageSet__pair">
              <Stepper label="가로" value={stage.width} min={STAGE_MIN} max={STAGE_MAX} onChange={(width) => update({ width })} />
              <Stepper label="세로" value={stage.depth} min={STAGE_MIN} max={STAGE_MAX} onChange={(depth) => update({ depth })} />
            </div>
          </div>

          <div className="fmStageSet__card">
            <div className="fmStageSet__head">
              <strong>격자</strong>
              <span>한 칸 {gridOf(stage)}m</span>
            </div>
            <div className="fmStageSet__presets fmStageSet__presets--2" role="group" aria-label="격자 크기 추천">
              {GRID_PRESETS.map((p) => {
                const on = gridOf(stage) === p.value;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`fmStageSet__preset${on ? " fmStageSet__preset--on" : ""}`}
                    aria-pressed={on}
                    onClick={() => !on && update({ grid: p.value })}
                  >
                    <span>{p.label}</span>
                    <small>{p.value}m</small>
                  </button>
                );
              })}
            </div>
            <Stepper
              label="한 칸"
              unit="m"
              value={gridOf(stage)}
              min={GRID_MIN}
              max={GRID_MAX}
              step={0.1}
              round={tenth}
              onChange={(grid) => update({ grid })}
            />
          </div>

          <div className="fmStageSet__card">
            <div className="fmStageSet__head">
              <strong>무대 아래 공간</strong>
              {floorOn ? (
                <button
                  type="button"
                  className="fmPanel__linkBtn"
                  onClick={() => update({ front: 0, back: 0, left: 0, right: 0 })}
                >
                  모두 없애기
                </button>
              ) : (
                <span>무대 둘레 바닥</span>
              )}
            </div>
            <div className="fmStageSet__cross">
              <div className="fmStageSet__cell fmStageSet__cell--back">
                <Stepper compact label="뒤" value={stage.back ?? 0} min={0} max={EXTRA_MAX} onChange={(back) => update({ back })} />
              </div>
              <div className="fmStageSet__cell fmStageSet__cell--left">
                <Stepper compact label="왼쪽" value={stage.left ?? 0} min={0} max={EXTRA_MAX} onChange={(left) => update({ left })} />
              </div>
              <div className="fmStageSet__cell fmStageSet__cell--mini">
                <StageMini stage={previewStage} />
                <span className="fmStageSet__audience">관객</span>
              </div>
              <div className="fmStageSet__cell fmStageSet__cell--right">
                <Stepper compact label="오른쪽" value={stage.right ?? 0} min={0} max={EXTRA_MAX} onChange={(right) => update({ right })} />
              </div>
              <div className="fmStageSet__cell fmStageSet__cell--front">
                <Stepper compact label="앞" value={stage.front ?? 0} min={0} max={EXTRA_MAX} onChange={(front) => update({ front })} />
              </div>
            </div>
          </div>

          <div className="fmStageSet__card">
            <div className="fmStageSet__head">
              <strong>돌출 무대</strong>
              <Switch
                on={Boolean(thrust)}
                label="돌출 무대"
                onChange={(on) =>
                  update({ thrust: on ? { width: Math.min(4, stage.width), depth: 2, offset: 0 } : null })
                }
              />
            </div>
            {thrust ? (
              <>
                <div className="fmStageSet__pair">
                  <Stepper
                    label="폭"
                    value={thrust.width}
                    min={0.5}
                    max={stage.width}
                    onChange={(width) => updateThrust({ width, offset: clamp(thrust.offset, -(stage.width - width) / 2, (stage.width - width) / 2) })}
                  />
                  <Stepper label="깊이" value={thrust.depth} min={0.5} max={EXTRA_MAX} onChange={(depth) => updateThrust({ depth })} />
                </div>
                <div className="fmStageSet__slide">
                  <div className="fmStageSet__slideHead">
                    <span>위치</span>
                    <span className="fmStageSet__slideValue">
                      {offset === 0 ? "가운데" : `${offset < 0 ? "왼쪽" : "오른쪽"} ${Math.abs(offset)}칸`}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="fmStageSet__range"
                    min={-offsetMax}
                    max={offsetMax}
                    step={0.5}
                    value={offset}
                    disabled={offsetMax === 0}
                    onChange={(e) => setOffsetDraft(Number(e.target.value))}
                    onPointerUp={commitOffset}
                    onKeyUp={commitOffset}
                    onBlur={commitOffset}
                    aria-label="돌출 무대 위치"
                  />
                  <div className="fmStageSet__ends">
                    <button type="button" onClick={() => updateThrust({ offset: -offsetMax })}>
                      왼쪽 끝
                    </button>
                    <button type="button" onClick={() => updateThrust({ offset: 0 })}>
                      가운데
                    </button>
                    <button type="button" onClick={() => updateThrust({ offset: offsetMax })}>
                      오른쪽 끝
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <div className="fmStageSet__card">
            <div className="fmStageSet__head">
              <strong>마킹 · 사물</strong>
              {marks.length > 0 ? (
                <button type="button" className="fmPanel__linkBtn" onClick={onClearMarks}>
                  모두 지우기
                </button>
              ) : (
                <span>바닥 테이프 · 큐브 · 계단</span>
              )}
            </div>
            <div className="fmStageSet__marksInfo">
              <span className="fmStageSet__marksIcons" aria-hidden="true">
                {MARK_SHAPES.slice(0, 3).map((s) => (
                  <svg key={s.value} viewBox="-0.45 -0.45 0.9 0.9" width="18" height="18">
                    <MarkGlyph shape={s.value} color="currentColor" strokeWidth={0.1} />
                  </svg>
                ))}
              </span>
              <span>{marks.length > 0 ? `${marks.length}개 표시됨` : "T자 · X자 · +자 · 선 · 점"}</span>
            </div>
            <button type="button" className="fmStageSet__markBtn" onClick={onStartMarking}>
              <IoBrushOutline aria-hidden /> 마킹 · 사물 놓기
            </button>
          </div>
        </>
      ) : (
        <div className="fmStageSet__card">
          <StageMini stage={stage} />
          <p className="fmPanel__hint">
            무대 {stage.width} × {stage.depth}칸
            {thrust ? ` · 돌출 ${thrust.width}×${thrust.depth}칸` : ""}
          </p>
        </div>
      )}

      <div className="fmStageFacing" role="radiogroup" aria-label="관객 방향">
        <span className="fmStageFacing__label">관객 방향</span>
        {[
          { value: false, label: "아래" },
          { value: true, label: "위" },
        ].map((option) => (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={flipped === option.value}
            className={`fmStageFacing__option${flipped === option.value ? " fmStageFacing__option--on" : ""}`}
            onClick={() => flipped !== option.value && onToggleFlipped()}
          >
            {option.label}
          </button>
        ))}
      </div>
      {canEdit ? (
        <button type="button" className="fmPanel__danger" onClick={() => void onDelete()}>
          <IoTrashOutline aria-hidden /> 이 대형 전체 삭제
        </button>
      ) : null}
    </section>
  );
};

export default StageSettings;
