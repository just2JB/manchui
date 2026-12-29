import React, { memo, useMemo, useRef, useState } from "react";
import { IoAdd, IoPlaySkipForward, IoRemove } from "react-icons/io5";
import { formationTimes, moveFormation, stageFloor } from "../model/formationModel";
import { useTicker } from "../playback/useTicker";
import { useBareStage } from "../stage/useBareStage";
import TimelineCard from "./TimelineCard";
import TimelineMenu from "./TimelineMenu";
import TimelineRuler from "./TimelineRuler";
import { useCardPress } from "./useCardPress";
import { useHoldResize } from "./useHoldResize";
import { useTimelineScroll } from "./useTimelineScroll";
import { t } from "../model/i18n";

/** 대형 카드 사이 틈 (px). 대형 사이가 잘 보이게 */
const CARD_GAP = 4;

/** 마지막 대형 끝으로. 이미 거기 있으면 누를 것이 없다 */
const LastEndButton = ({ time, endMs, onScrub }) => {
  const there = useTicker(time, (t) => t >= endMs - 1);
  return (
    <button
      type="button"
      className="fmTlZoom__btn"
      onClick={() => onScrub(endMs)}
      disabled={there}
      aria-label={t("마지막 대형 끝으로")}
      title={t("마지막 대형 끝으로")}
    >
      <IoPlaySkipForward aria-hidden />
    </button>
  );
};

/**
 * 대형 타임라인 (가로 스크롤).
 *
 * - 가운데 세로선이 지금 시간. 스크롤하면 시간이 움직이고 무대가 그 순간 모습으로 바뀐다 (timeline/useTimelineScroll.js)
 * - 카드 너비 = 머무는 시간. 누르기 · 꾹 눌러 순서 바꾸기 · 메뉴 (useCardPress.js), 오른쪽 끝 끌기로 길이 조절 (useHoldResize.js)
 *
 * time: 재생 위치 시계. 재생 중에는 스크롤만 옮기고 카드 · 눈금은 다시 그리지 않는다
 */
const FormationTimeline = ({
  doc,
  time,
  durationMs,
  loop,
  activeIndex,
  canEdit = false,
  maxReached = false,
  onScrub,
  onSelect,
  onReorder,
  onDuplicate,
  onDelete,
  onRename,
  onAdd,
  onHoldPreviewStart,
  onHoldPreview,
  onHoldPreviewEnd,
  tempoMarks = null,
  beatGrid = null,
}) => {
  const { formations, dancers } = doc;
  const pressRef = useRef(null);
  const { scrollRef, onScroll, halfWidth, pxPerMs, zoomIn, zoomOut, canZoomIn, canZoomOut } = useTimelineScroll({
    time,
    pressRef,
    onScrub,
  });
  const times = useMemo(() => formationTimes(doc), [doc]);
  const lastEndMs = times[times.length - 1].end;
  const lengthMs = Math.max(durationMs, 1000);

  const [menu, setMenu] = useState(null); // { index, x, y }
  const { reorder, press } = useCardPress({
    scrollRef,
    pressRef,
    times,
    pxPerMs,
    halfWidth,
    canEdit,
    onSelect,
    onReorder,
    onMenu: setMenu,
  });
  const { resizing, resize } = useHoldResize({
    formations,
    pxPerMs,
    onStart: onHoldPreviewStart,
    onPreview: onHoldPreview,
    onEnd: onHoldPreviewEnd,
  });

  const stage = useBareStage(doc.stage);
  const floor = useMemo(() => stageFloor(stage), [stage]);

  // 순서를 바꾸는 중이면 나머지 카드는 바뀔 순서대로 미리 자리를 옮겨 보여 준다
  const placed = useMemo(() => {
    if (!reorder) return null;
    const moved = moveFormation(doc, reorder.from, reorder.to);
    const movedTimes = formationTimes(moved);
    return new Map(moved.formations.map((f, i) => [f.id, { index: i, time: movedTimes[i] }]));
  }, [doc, reorder]);
  const slot = placed?.get(formations[reorder.from].id).time;

  return (
    <div className={`fmTl${reorder ? " fmTl--reordering" : ""}`}>
      <div className="fmTl__scroll" ref={scrollRef} onScroll={onScroll}>
        <div className="fmTl__content" style={{ width: lengthMs * pxPerMs + halfWidth * 2, paddingLeft: halfWidth }}>
          <TimelineRuler
            lengthMs={lengthMs}
            pxPerMs={pxPerMs}
            loop={loop}
            beatGrid={beatGrid}
            tempoMarks={tempoMarks}
            onScrub={onScrub}
          />
          <div className="fmTl__track" style={{ width: lengthMs * pxPerMs }}>
            {slot ? (
              <div
                className="fmTl__slot"
                style={{ left: slot.start * pxPerMs, width: Math.max(2, (slot.end - slot.start) * pxPerMs) }}
                aria-hidden="true"
              />
            ) : null}
            {formations.map((formation, index) => {
              const spot = placed?.get(formation.id) ?? { index, time: times[index] };
              const lifted = reorder?.from === index;
              const wide = (spot.time.end - spot.time.start) * pxPerMs;
              const gap = wide > CARD_GAP * 3 ? CARD_GAP : 0;
              // 끄는 카드는 손가락을 따라가고, 나머지는 새 순서 자리로
              const start = lifted ? times[index].start * pxPerMs + reorder.dx : spot.time.start * pxPerMs;
              return (
                <TimelineCard
                  key={formation.id}
                  formation={formation}
                  index={index}
                  order={spot.index + 1}
                  startMs={spot.time.start}
                  left={start + gap / 2}
                  width={Math.max(2, wide - gap)}
                  active={index === activeIndex}
                  noted={Boolean(formation.note?.trim())}
                  lifted={lifted}
                  badge={lifted ? (reorder.to === reorder.from ? t("그대로") : t("→ {n}번째", { n: reorder.to + 1 })) : null}
                  hold={resizing === index ? `${(formation.holdMs / 1000).toFixed(2)}s` : null}
                  resizable={canEdit && !reorder}
                  floor={floor}
                  dot={Math.max(stage.width, stage.depth) * 0.035}
                  dancers={dancers}
                  press={press}
                  resize={resize}
                  onSelect={onSelect}
                />
              );
            })}
            {canEdit ? (
              <button
                type="button"
                className="fmTl__add"
                data-spot="add"
                style={{ left: lastEndMs * pxPerMs + 8 }}
                onClick={(e) => onAdd(e.currentTarget.getBoundingClientRect())}
                disabled={maxReached}
                aria-haspopup="menu"
                aria-label={t("대형 추가 (복제 · 프리셋)")}
                title={t("대형 추가")}
              >
                <IoAdd aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <div className="fmTl__playhead" aria-hidden="true" />
      {/* 확대·축소 (Ctrl+휠 · 두 손가락으로도) · 마지막 대형 끝으로 */}
      <div className="fmTlZoom" data-spot="time-zoom">
        <button
          type="button"
          className="fmTlZoom__btn"
          onClick={zoomOut}
          disabled={!canZoomOut}
          aria-label={t("타임라인 축소")}
          title={t("축소")}
        >
          <IoRemove aria-hidden />
        </button>
        <button
          type="button"
          className="fmTlZoom__btn"
          onClick={zoomIn}
          disabled={!canZoomIn}
          aria-label={t("타임라인 확대")}
          title={t("확대")}
        >
          <IoAdd aria-hidden />
        </button>
        <LastEndButton time={time} endMs={lastEndMs} onScrub={onScrub} />
      </div>

      {menu && formations[menu.index] ? (
        <TimelineMenu
          menu={menu}
          name={formations[menu.index].name}
          canDuplicate={!maxReached}
          canDelete={formations.length > 1}
          onRename={onRename}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </div>
  );
};

export default memo(FormationTimeline);
