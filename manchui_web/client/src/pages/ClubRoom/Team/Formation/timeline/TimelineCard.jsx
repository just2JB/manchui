import React, { memo } from "react";
import { formationLabel, formationShort, formatTime } from "../model/formationModel";
import { t } from "../model/i18n";

/** 짓지 않은 이름이 두 자리 번호까지 다 들어가는 폭 */
const LABEL_FROM = 104;

/** 카드 안 작은 무대 그림. floor: stageFloor() 가 준 것 · dot: 점 반지름 */
const Thumb = memo(({ floor, dot, dancers, positions }) => (
  <svg className="fmTl__thumb" viewBox={floor.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    {floor.front ? (
      <rect x={floor.front.x} y={floor.front.y} width={floor.front.w} height={floor.front.h} className="fmThumbFront" />
    ) : null}
    <polygon points={floor.outline} className="fmTl__thumbFloor" />
    {dancers.map(({ id, color }) => {
      const p = positions[id];
      return p ? <circle key={id} cx={p.x} cy={p.y} r={dot} fill={color} /> : null;
    })}
  </svg>
));
Thumb.displayName = "Thumb";

/**
 * 대형 카드 한 장.
 * order: 보이는 번호 (순서를 바꾸는 중이면 바뀔 번호) · lifted: 끌려 다니는 중 · badge: 오른쪽 위 글자
 * hold: 길이를 끄는 중이면 몇 초인지 · press · resize: useCardPress · useHoldResize 의 것
 */
const TimelineCard = ({
  formation,
  index,
  order,
  startMs,
  left,
  width,
  active,
  noted,
  lifted,
  badge,
  hold,
  resizable,
  floor,
  dot,
  dancers,
  press,
  resize,
  onSelect,
}) => {
  const label = formationLabel(formation, index);
  return (
    <div
      role="button"
      tabIndex={0}
      data-spot={active && resizable ? "card" : undefined}
      aria-label={t("{label}, {time}부터", { label, time: formatTime(startMs) })}
      aria-current={active ? "true" : undefined}
      className={`fmTl__card${active ? " fmTl__card--active" : ""}${index % 2 === 1 ? " fmTl__card--alt" : ""}${lifted ? " fmTl__card--dragging" : ""}`}
      style={{ left, width, transform: lifted ? "translateY(-6px) scale(1.04)" : undefined }}
      onPointerDown={(e) => press.down(e, index)}
      onPointerMove={press.move}
      onPointerUp={press.up}
      onPointerCancel={press.cancel}
      onContextMenu={(e) => press.context(e, index)}
      onKeyDown={(e) => {
        // 스페이스는 화면 전체의 재생 · 멈춤 단축키
        if (e.key !== "Enter") return;
        e.preventDefault();
        onSelect(index);
      }}
    >
      {width >= 56 ? <Thumb floor={floor} dot={dot} dancers={dancers} positions={formation.positions} /> : null}
      <span className="fmTl__label">
        <span className="fmTl__num">{order}</span>
        {width >= 64 ? <span className="fmTl__name">{width >= LABEL_FROM ? label : formationShort(formation, index)}</span> : null}
      </span>
      {badge ? <span className="fmTl__badge">{badge}</span> : null}
      {hold ? <span className="fmTl__badge fmTl__badge--hold">{hold}</span> : null}
      {noted ? <span className="fmTl__cmtDot" aria-hidden="true" /> : null}
      {resizable ? (
        <span
          className="fmTl__handle"
          aria-hidden="true"
          title={t("끌어서 머무는 시간 바꾸기")}
          onPointerDown={(e) => resize.down(e, index)}
          onPointerMove={resize.move}
          onPointerUp={resize.up}
          onPointerCancel={resize.up}
        />
      ) : null}
    </div>
  );
};

export default memo(TimelineCard);
