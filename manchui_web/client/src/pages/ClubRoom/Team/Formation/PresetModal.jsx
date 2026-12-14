import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IoChevronBack, IoChevronForward, IoClose, IoCubeOutline } from "react-icons/io5";
import { TbArrowsMaximize, TbArrowsMinimize } from "react-icons/tb";
import FormationStage from "./FormationStage";
import {
  SPACING_PRESETS,
  assignSpots,
  centerSpotsOn,
  presetCatalog,
  sidePositions,
  spaceSpots,
  spotsSpacingEven,
  spreadSpots,
} from "./formationModel";

const Formation3D = React.lazy(() => import("./Formation3D"));

const NO_SELECTION = new Set();
/** 프리셋 간격 (%) */
const SPACING_MIN = 10;
const SPACING_MAX = 300;
const SPACING_STEP = 10;
const noop = () => {};
const presetIdOf = (key) => String(key ?? "").split(":")[0];

/** 프리셋 칸의 작은 미리보기: 무대 없이 댄서 대형 모양만 (점들을 감싼 범위에 맞춰 크게) */
function PresetThumb({ spots }) {
  if (spots.length === 0) return <svg className="fmPs__thumb" aria-hidden="true" />;
  const xs = spots.map((p) => p.x);
  const ys = spots.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1.5);
  const r = span * 0.065;
  const pad = r * 2.2;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const half = span / 2 + pad;
  return (
    <svg
      className="fmPs__thumb"
      viewBox={`${cx - half} ${cy - half} ${half * 2} ${half * 2}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {spots.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={r} className="fmPs__dot" />
      ))}
    </svg>
  );
}

/**
 * 프리셋 고르기 창.
 * - 참여 인원: 고른 사람만 프리셋 자리로, 빠진 사람은 무대 양쪽 끝으로
 * - 카테고리별로 묶고, 참여 인원수에 맞는 여러 가지 배치를 보여 준다
 * - 센터: 고른 댄서를 가운데·앞 자리에 (무대에서 댄서를 눌러도 된다)
 * - 앞 대형(base)에서 가는 동선을 무대에 겹쳐 비교
 * "이 대형 추가"를 누르면 onConfirm(positions)
 */
/**
 * onlyIds 가 있으면 "고른 사람만 배치": 지금 대형에서 그 사람들만 템플릿 모양으로, 나머지는 그대로.
 * 템플릿은 고른 사람들 자리 가운데에 놓는다.
 */
const PresetModal = ({ doc, base, baseLabel, flipped, view3d = false, onlyIds = null, onConfirm, onClose }) => {
  const [joinedIds, setJoinedIds] = useState(() => new Set(onlyIds ?? doc.dancers.map((d) => d.id)));
  const joined = useMemo(() => doc.dancers.filter((d) => joinedIds.has(d.id)), [doc.dancers, joinedIds]);
  const left = useMemo(() => doc.dancers.filter((d) => !joinedIds.has(d.id)), [doc.dancers, joinedIds]);
  const withSides = !onlyIds && left.length > 0 && joined.length > 0;
  const catalog = useMemo(
    () => presetCatalog(joined.length, doc.stage, { withSides }),
    [joined.length, doc.stage, withSides],
  );
  const [categoryId, setCategoryId] = useState(catalog[0]?.id ?? null);
  const [itemKey, setItemKey] = useState(catalog[0]?.items[0]?.key ?? null);
  const [centerId, setCenterId] = useState(null);
  const [compare, setCompare] = useState(true);
  // 미리보기 3D (편집 화면이 3D 보기면 3D 로 시작)
  const [show3d, setShow3d] = useState(view3d);
  // 간격 (%): 100 = 프리셋 그대로. 무대 왼쪽 아래 버튼으로 10%씩
  const [spacing, setSpacing] = useState(100);
  // 발안발 · 발발 등으로 정한 가로 간격 (m). 정하면 % 대신 이것
  const [gapTarget, setGapTarget] = useState(null);
  // 댄서 설정(참여 인원 · 센터)은 한 단계 안쪽 화면
  const [dancerView, setDancerView] = useState(false);
  const activeCenterId = centerId && joinedIds.has(centerId) ? centerId : null;
  const allJoined = joined.length === doc.dancers.length;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggleJoined = (id) =>
    setJoinedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // 인원수가 바뀌어 고른 배치가 없어지면: 같은 모양의 다른 배치 → 같은 카테고리 첫 칸
  const allItems = catalog.flatMap((c) => c.items);
  const fallbackCategory = catalog.find((c) => c.id === categoryId) ?? catalog[0];
  const item =
    allItems.find((i) => i.key === itemKey) ??
    allItems.find((i) => presetIdOf(i.key) === presetIdOf(itemKey)) ??
    fallbackCategory?.items[0];
  const category = catalog.find((c) => c.items.includes(item)) ?? fallbackCategory;

  const positions = useMemo(() => {
    if (!item) return base.positions;
    let spots = gapTarget
      ? spaceSpots(item.spots, gapTarget, doc.stage)
      : spreadSpots(item.spots, spacing / 100, doc.stage);
    if (onlyIds) {
      // 고른 사람들 지금 자리의 가운데로
      const pts = joined.map((d) => base.positions[d.id]).filter(Boolean);
      if (pts.length > 0) {
        const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
        spots = centerSpotsOn(spots, c, doc.stage);
      }
    }
    return {
      ...base.positions,
      ...(onlyIds ? {} : sidePositions(left, doc.stage, base.positions)),
      ...assignSpots(spots, joined, doc.stage, base.positions, activeCenterId),
    };
  }, [item, joined, left, doc.stage, base.positions, activeCenterId, spacing, gapTarget, onlyIds]);
  const selected = useMemo(() => (activeCenterId ? new Set([activeCenterId]) : NO_SELECTION), [activeCenterId]);
  const gapEven = !!item && spotsSpacingEven(item.spots);
  const stepSpacing = (d) => {
    const from = gapTarget ? 100 : spacing;
    setGapTarget(null);
    setSpacing(Math.min(SPACING_MAX, Math.max(SPACING_MIN, from + d)));
  };
  const itemTitle = item ? [item.presetLabel, item.label].filter(Boolean).join(" · ") : "";
  const nameOf = (dancer) => dancer.name || `댄서 ${doc.dancers.indexOf(dancer) + 1}`;

  return createPortal(
    <div className="fmPreset" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmPreset__dialog fmPs" role="dialog" aria-modal="true" aria-label={onlyIds ? "고른 사람 템플릿 배치" : "프리셋으로 대형 추가"}>
        <header className="fmPs__head">
          <div className="fmPs__title">
            <h2>{onlyIds ? "고른 사람 템플릿 배치" : "프리셋으로 대형 추가"}</h2>
            <span>{joined.length}명 참여</span>
          </div>
          <button type="button" className="fmIconBtn" onClick={onClose} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </header>

        {doc.dancers.length === 0 ? (
          <p className="fmPreset__empty">먼저 댄서를 추가해 주세요.</p>
        ) : (
          <div className="fmPs__body">
            {/* 미리보기: 실제 무대에 놓인 모습 */}
            <section className="fmPs__preview" aria-label="미리보기">
              <div className="fmPs__stage fmPreset__stage">
                {show3d ? (
                  <React.Suspense fallback={<div className="fm3d" />}>
                    <Formation3D
                      stage={doc.stage}
                      dancers={doc.dancers}
                      positions={positions}
                      previousPositions={compare ? base.positions : null}
                      selectedIds={selected}
                      flipped={flipped}
                      onSelect={(id) => setCenterId(id && joinedIds.has(id) ? id : null)}
                    />
                  </React.Suspense>
                ) : (
                  <FormationStage
                    stage={doc.stage}
                    dancers={doc.dancers}
                    marks={doc.stage.marks}
                    positions={positions}
                    previousPositions={base.positions}
                    showGhost={compare}
                    flipped={flipped}
                    selectedIds={selected}
                    canEdit={false}
                    multiSelectMode={false}
                    onSelectionChange={(ids) => {
                      const id = [...ids][0] ?? null;
                      setCenterId(id && joinedIds.has(id) ? id : null);
                    }}
                    onDragStart={noop}
                    onDrag={noop}
                    onDragEnd={noop}
                  />
                )}
                <button
                  type="button"
                  className={`fmPs__view3d${show3d ? " fmPs__view3d--on" : ""}`}
                  aria-pressed={show3d}
                  onClick={() => setShow3d((v) => !v)}
                  title="3D 로 보기"
                >
                  <IoCubeOutline aria-hidden /> 3D
                </button>
                <div className="fmPs__spread" role="group" aria-label="간격">
                  <button
                    type="button"
                    className="fmPs__spreadBtn"
                    onClick={() => stepSpacing(-SPACING_STEP)}
                    disabled={!gapTarget && spacing <= SPACING_MIN}
                    aria-label="간격 좁히기"
                    title="간격 좁히기"
                  >
                    <TbArrowsMinimize aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="fmPs__spreadValue"
                    onClick={() => {
                      setSpacing(100);
                      setGapTarget(null);
                    }}
                    disabled={spacing === 100 && !gapTarget}
                    title="원래 간격으로"
                    aria-label={`간격 ${gapTarget ? `${gapTarget}m` : `${spacing}%`}, 누르면 원래대로`}
                  >
                    {gapTarget ? `${gapTarget}m` : `${spacing}%`}
                  </button>
                  <button
                    type="button"
                    className="fmPs__spreadBtn"
                    onClick={() => stepSpacing(SPACING_STEP)}
                    disabled={!gapTarget && spacing >= SPACING_MAX}
                    aria-label="간격 넓히기"
                    title="간격 넓히기"
                  >
                    <TbArrowsMaximize aria-hidden />
                  </button>
                </div>
              </div>
              {gapEven ? (
                <div className="fmPs__gaps" role="group" aria-label="가로 간격">
                  {SPACING_PRESETS.map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      className={`fmPs__gap${gapTarget === sp.value ? " fmPs__gap--on" : ""}`}
                      aria-pressed={gapTarget === sp.value}
                      onClick={() => setGapTarget(gapTarget === sp.value ? null : sp.value)}
                      title={`옆 사람과 ${sp.value}m`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="fmPs__caption">
                <span className="fmPs__captionText">
                  {compare ? <span className="fmPs__from">{baseLabel} →</span> : null}
                  <strong>{itemTitle || "—"}</strong>
                </span>
                <button
                  type="button"
                  className={`fmPs__toggle${compare ? " fmPs__toggle--on" : ""}`}
                  aria-pressed={compare}
                  onClick={() => setCompare((v) => !v)}
                >
                  이전 대형과 비교
                </button>
              </div>
            </section>

            <div className="fmPs__controls">
              {dancerView ? (
                <div className="fmPs__sub">
                  <button type="button" className="fmPs__back" onClick={() => setDancerView(false)}>
                    <IoChevronBack aria-hidden />
                    댄서 설정
                  </button>
                  <section className="fmPs__section">
                    <div className="fmPs__labelRow">
                      <h3 className="fmPs__label">
                        참여 인원 <span>{joined.length}/{doc.dancers.length}</span>
                      </h3>
                      <button
                        type="button"
                        className="fmPs__link"
                        onClick={() => setJoinedIds(allJoined ? new Set() : new Set(doc.dancers.map((d) => d.id)))}
                      >
                        {allJoined ? "모두 빼기" : "모두 넣기"}
                      </button>
                    </div>
                    <div className="fmPs__chips" role="group" aria-label="프리셋에 넣을 댄서">
                      {doc.dancers.map((dancer) => {
                        const on = joinedIds.has(dancer.id);
                        return (
                          <button
                            key={dancer.id}
                            type="button"
                            aria-pressed={on}
                            className={`fmPs__chip${on ? " fmPs__chip--on" : ""}`}
                            style={{ "--chip-color": dancer.color }}
                            onClick={() => toggleJoined(dancer.id)}
                          >
                            <span className="fmPs__chipDot" aria-hidden="true" />
                            {nameOf(dancer)}
                          </button>
                        );
                      })}
                    </div>
                    {!allJoined && joined.length > 0 ? (
                      <p className="fmPs__hint">빠진 사람은 무대 양쪽 끝으로 가요.</p>
                    ) : null}
                  </section>

                  {joined.length > 1 ? (
                    <section className="fmPs__section">
                      <h3 className="fmPs__label">센터</h3>
                      <div className="fmPs__chips" role="radiogroup" aria-label="센터">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={!activeCenterId}
                          className={`fmPs__chip${!activeCenterId ? " fmPs__chip--on" : ""}`}
                          onClick={() => setCenterId(null)}
                        >
                          정하지 않음
                        </button>
                        {joined.map((dancer) => {
                          const on = activeCenterId === dancer.id;
                          return (
                            <button
                              key={dancer.id}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              className={`fmPs__chip${on ? " fmPs__chip--on" : ""}`}
                              style={{ "--chip-color": dancer.color }}
                              onClick={() => setCenterId(on ? null : dancer.id)}
                            >
                              <span className="fmPs__chipDot" aria-hidden="true" />
                              {nameOf(dancer)}
                            </button>
                          );
                        })}
                      </div>
                      <p className="fmPs__hint">미리보기 무대에서 댄서를 눌러도 센터로 정해져요.</p>
                    </section>
                  ) : null}
                </div>
              ) : (
                <>
                  <section className="fmPs__section" aria-label="모양">
                    {catalog.length === 0 ? (
                      <p className="fmPs__hint">프리셋에 넣을 사람을 한 명 이상 골라 주세요.</p>
                    ) : (
                      <>
                        <div className="fmPs__cats" role="tablist" aria-label="프리셋 종류">
                          {catalog.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              role="tab"
                              aria-selected={c.id === category.id}
                              className={`fmPs__cat${c.id === category.id ? " fmPs__cat--on" : ""}`}
                              onClick={() => {
                                setCategoryId(c.id);
                                setItemKey(c.items[0]?.key ?? null);
                              }}
                            >
                              {c.label}
                              <span>{c.items.length}</span>
                            </button>
                          ))}
                        </div>
                        <div className="fmPs__grid" role="radiogroup" aria-label={`${category.label} 프리셋`}>
                          {category.items.map((option) => {
                            const on = item?.key === option.key;
                            return (
                              <button
                                key={option.key}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                className={`fmPs__card${on ? " fmPs__card--on" : ""}`}
                                onClick={() => setItemKey(option.key)}
                              >
                                <PresetThumb spots={option.spots} />
                                <span className="fmPs__cardName">{option.presetLabel}</span>
                                {option.label ? <span className="fmPs__cardSub">{option.label}</span> : null}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </section>
                  <button type="button" className="fmPs__section fmPs__more" onClick={() => setDancerView(true)}>
                    <span className="fmPs__moreText">
                      <strong className="fmPs__label">댄서 설정</strong>
                      <span className="fmPs__hint">
                        {joined.length}/{doc.dancers.length}명 참여 · 센터 {activeCenterId ? nameOf(doc.dancers.find((d) => d.id === activeCenterId)) : "자동"}
                      </span>
                    </span>
                    <IoChevronForward aria-hidden className="fmPs__moreIcon" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <footer className="fmPs__foot">
          <button type="button" className="fmPs__btn" onClick={onClose}>
            취소
          </button>
          <button
            type="button"
            className="fmPs__btn fmPs__btn--primary"
            disabled={!item || joined.length === 0}
            onClick={() => onConfirm(positions)}
          >
            {onlyIds ? "이렇게 배치" : "이 대형 추가"}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default PresetModal;
