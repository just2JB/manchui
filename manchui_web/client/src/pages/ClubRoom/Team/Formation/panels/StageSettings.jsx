import React, { useState } from "react";
import { IoBrushOutline, IoTrashOutline } from "react-icons/io5";
import { EXTRA_MAX, GRID_MAX, GRID_MIN, GRID_PRESETS, STAGE_MAX, STAGE_MIN, gridOf, stageFloor } from "../model/formationModel";
import PillSwitch from "../ui/PillSwitch";
import Segments from "../ui/Segments";
import Stepper from "./Stepper";
import { k, t } from "../model/i18n";

const SIZE_PRESETS = [
  { label: k("연습실"), width: 8, depth: 6 },
  { label: k("기본#크기"), width: 10, depth: 8 },
  { label: k("중형"), width: 12, depth: 8 },
  { label: k("대형#크기"), width: 16, depth: 10 },
];

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** 제목 줄이 있는 카드. right: 오른쪽에 놓을 글자나 버튼 · spot: 도우미가 가리킬 이름 */
const Card = ({ title, count = 0, right, spot, children }) => (
  <div className="fmStageSet__card" data-spot={spot}>
    <div className="fmStageSet__head">
      <strong>
        {title}
        {count > 0 ? <span className="fmStageSet__count"> {count}</span> : null}
      </strong>
      {typeof right === "string" ? <span className="fmStageSet__meta">{right}</span> : right}
    </div>
    {children}
  </div>
);

/** 자주 쓰는 값. items: { name, value, on, onPick } */
const Presets = ({ label, items }) => (
  <div className="fmStageSet__presets" role="group" aria-label={label}>
    {items.map(({ name, value, on, onPick }) => (
      <button
        key={name}
        type="button"
        className={`fmStageSet__preset${on ? " fmStageSet__preset--on" : ""}`}
        aria-pressed={on}
        onClick={() => !on && onPick()}
      >
        <span>{name}</span>
        <small>{value}</small>
      </button>
    ))}
  </div>
);

const LinkButton = ({ children, onClick }) => (
  <button type="button" className="fmPanel__linkBtn" onClick={onClick}>
    {children}
  </button>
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

/** 크기 · 격자 · 무대 아래 공간 · 돌출 무대 · 마킹과 사물 (편집할 때만) */
const StageEdit = ({ stage, onResize, onStartMarking, onClearMarks }) => {
  const { width, depth, front = 0, back = 0, left = 0, right = 0 } = stage;
  const grid = gridOf(stage);
  const markCount = stage.marks?.length ?? 0;
  const thrust = stage.thrust ?? null;
  const update = (patch) => onResize({ ...stage, ...patch });
  const updateThrust = (patch) => update({ thrust: { ...thrust, ...patch } });

  // 돌출 무대 위치 슬라이더: 끄는 동안은 그림만, 놓으면 한 번 기록
  const [draft, setDraft] = useState(null);
  // 폭이 w 일 때 가운데에서 옆으로 갈 수 있는 만큼 (반 칸 단위)
  const reach = (w) => Math.max(0, Math.ceil(width - w) / 2);
  const offsetMax = thrust ? reach(thrust.width) : 0;
  const offset = clamp(draft ?? thrust?.offset ?? 0, -offsetMax, offsetMax);
  const far = Math.abs(offset);
  const toLeft = far === offsetMax ? t("왼쪽 끝") : t("왼쪽 {n}칸", { n: far });
  const toRight = far === offsetMax ? t("오른쪽 끝") : t("오른쪽 {n}칸", { n: far });
  const place = offset === 0 ? t("가운데") : offset < 0 ? toLeft : toRight;
  const commitOffset = () => {
    if (draft == null) return;
    if (draft !== thrust?.offset) updateThrust({ offset: draft });
    setDraft(null);
  };

  return (
    <>
      <Card spot="stage-size" title={t("크기")} right={t("{width} × {depth}칸", { width, depth })}>
        <Presets
          label={t("크기 프리셋")}
          items={SIZE_PRESETS.map((p) => ({
            name: t(p.label),
            value: `${p.width}×${p.depth}`,
            on: width === p.width && depth === p.depth,
            onPick: () => update({ width: p.width, depth: p.depth }),
          }))}
        />
        <div className="fmStageSet__pair">
          <Stepper label={t("가로")} value={width} min={STAGE_MIN} max={STAGE_MAX} onChange={(v) => update({ width: v })} />
          <Stepper label={t("세로")} value={depth} min={STAGE_MIN} max={STAGE_MAX} onChange={(v) => update({ depth: v })} />
        </div>
      </Card>

      <Card spot="stage-grid" title={t("격자")} right={t("한 칸 {grid}m", { grid })}>
        <Presets
          label={t("격자 크기 추천")}
          items={GRID_PRESETS.map((p) => ({
            name: t(p.label),
            value: `${p.value}m`,
            on: grid === p.value,
            onPick: () => update({ grid: p.value }),
          }))}
        />
        <Stepper label={t("한 칸")} unit="m" value={grid} min={GRID_MIN} max={GRID_MAX} step={0.1} onChange={(v) => update({ grid: v })} />
      </Card>

      <Card
        spot="stage-around"
        title={t("무대 아래 공간")}
        right={
          front + back + left + right > 0 ? (
            <LinkButton onClick={() => update({ front: 0, back: 0, left: 0, right: 0 })}>{t("모두 없애기")}</LinkButton>
          ) : (
            t("무대 둘레 바닥")
          )
        }
      >
        <div className="fmStageSet__cross">
          <div className="fmStageSet__cell--back">
            <Stepper compact label={t("뒤")} value={back} min={0} max={EXTRA_MAX} onChange={(v) => update({ back: v })} />
          </div>
          <div className="fmStageSet__cell--left">
            <Stepper compact label={t("왼쪽")} value={left} min={0} max={EXTRA_MAX} onChange={(v) => update({ left: v })} />
          </div>
          <div className="fmStageSet__cell--mini">
            <StageMini stage={thrust ? { ...stage, thrust: { ...thrust, offset } } : stage} />
            <span className="fmStageSet__audience">{t("관객")}</span>
          </div>
          <div className="fmStageSet__cell--right">
            <Stepper compact label={t("오른쪽")} value={right} min={0} max={EXTRA_MAX} onChange={(v) => update({ right: v })} />
          </div>
          <div className="fmStageSet__cell--front">
            <Stepper compact label={t("앞")} value={front} min={0} max={EXTRA_MAX} onChange={(v) => update({ front: v })} />
          </div>
        </div>
      </Card>

      <Card
        spot="stage-front"
        title={t("돌출 무대")}
        right={
          <PillSwitch
            label={t("돌출 무대")}
            checked={thrust != null}
            onChange={(on) => update({ thrust: on ? { width: Math.min(4, width), depth: 2, offset: 0 } : null })}
          />
        }
      >
        {thrust ? (
          <>
            <div className="fmStageSet__pair">
              <Stepper
                label={t("폭")}
                value={thrust.width}
                min={0.5}
                max={width}
                onChange={(v) => updateThrust({ width: v, offset: clamp(thrust.offset, -reach(v), reach(v)) })}
              />
              <Stepper label={t("깊이")} value={thrust.depth} min={0.5} max={EXTRA_MAX} onChange={(v) => updateThrust({ depth: v })} />
            </div>
            {offsetMax > 0 ? (
              <div className="fmStageSet__slide">
                <div className="fmStageSet__slideHead">
                  <span>{t("위치")}</span>
                  <span className="fmStageSet__slideValue">{place}</span>
                </div>
                <input
                  type="range"
                  className="fmStageSet__range"
                  min={-offsetMax}
                  max={offsetMax}
                  step={0.5}
                  value={offset}
                  onChange={(e) => setDraft(Number(e.target.value))}
                  onPointerUp={commitOffset}
                  onKeyUp={commitOffset}
                  onBlur={commitOffset}
                  aria-label={t("돌출 무대 위치")}
                  aria-valuetext={place}
                />
                <div className="fmStageSet__ends">
                  <button type="button" onClick={() => updateThrust({ offset: -offsetMax })}>
                    {t("왼쪽 끝")}
                  </button>
                  <button type="button" onClick={() => updateThrust({ offset: 0 })}>
                    {t("가운데")}
                  </button>
                  <button type="button" onClick={() => updateThrust({ offset: offsetMax })}>
                    {t("오른쪽 끝")}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </Card>

      <Card
        spot="stage-marks"
        title={t("마킹 · 사물")}
        count={markCount}
        right={markCount > 0 ? <LinkButton onClick={onClearMarks}>{t("모두 지우기")}</LinkButton> : t("바닥 테이프 · 큐브 · 계단")}
      >
        <button type="button" className="fmStageSet__markBtn" onClick={onStartMarking}>
          <IoBrushOutline aria-hidden /> {t("마킹 · 사물 놓기")}
        </button>
      </Card>
    </>
  );
};

/** 무대 설정. 편집할 수 없으면 무대 모양과 관객 방향만 */
const StageSettings = ({ stage, canEdit, flipped, onToggleFlipped, onResize, onStartMarking, onClearMarks, onDelete }) => (
  <section className="fmStageSet" aria-label={t("무대 설정")}>
    {canEdit ? (
      <StageEdit stage={stage} onResize={onResize} onStartMarking={onStartMarking} onClearMarks={onClearMarks} />
    ) : (
      <Card
        title={t("크기")}
        right={[
          t("{width} × {depth}칸", { width: stage.width, depth: stage.depth }),
          stage.thrust && t("돌출 {width}×{depth}칸", { width: stage.thrust.width, depth: stage.thrust.depth }),
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <StageMini stage={stage} />
      </Card>
    )}

    <Card
      spot="stage-audience"
      title={t("관객 방향")}
      right={
        <Segments
          label={t("관객 방향")}
          options={[
            [false, t("아래")],
            [true, t("위")],
          ]}
          value={flipped}
          onChange={(up) => up !== flipped && onToggleFlipped()}
        />
      }
    />

    {canEdit ? (
      <button type="button" className="fmStageSet__delete" data-spot="stage-delete" onClick={onDelete}>
        <IoTrashOutline aria-hidden /> {t("이 대형 전체 삭제")}
      </button>
    ) : null}
  </section>
);

export default StageSettings;
