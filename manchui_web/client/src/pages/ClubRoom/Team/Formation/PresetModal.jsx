import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { IoClose } from "react-icons/io5";
import FormationStage from "./FormationStage";
import { assignSpots, presetCatalog, sidePositions } from "./formationModel";

const NO_SELECTION = new Set();
const noop = () => {};
const presetIdOf = (key) => String(key ?? "").split(":")[0];

/** 프리셋 칸의 작은 미리보기 */
function PresetThumb({ spots, stage }) {
  const r = Math.min(0.28, Math.max(stage.width, stage.depth) * 0.03);
  return (
    <svg
      className="fmPreset__thumb"
      viewBox={`0 0 ${stage.width} ${stage.depth}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <rect x={0} y={0} width={stage.width} height={stage.depth} className="fmPreset__thumbFloor" />
      {spots.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={r} className="fmPreset__thumbDot" />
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
const PresetModal = ({ doc, base, baseLabel, flipped, onConfirm, onClose }) => {
  const [joinedIds, setJoinedIds] = useState(() => new Set(doc.dancers.map((d) => d.id)));
  const joined = useMemo(() => doc.dancers.filter((d) => joinedIds.has(d.id)), [doc.dancers, joinedIds]);
  const left = useMemo(() => doc.dancers.filter((d) => !joinedIds.has(d.id)), [doc.dancers, joinedIds]);
  const withSides = left.length > 0 && joined.length > 0;
  const catalog = useMemo(
    () => presetCatalog(joined.length, doc.stage, { withSides }),
    [joined.length, doc.stage, withSides],
  );
  const [categoryId, setCategoryId] = useState(catalog[0]?.id ?? null);
  const [itemKey, setItemKey] = useState(catalog[0]?.items[0]?.key ?? null);
  const [centerId, setCenterId] = useState(null);
  const [compare, setCompare] = useState(true);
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
    return {
      ...base.positions,
      ...sidePositions(left, doc.stage, base.positions),
      ...assignSpots(item.spots, joined, doc.stage, base.positions, activeCenterId),
    };
  }, [item, joined, left, doc.stage, base.positions, activeCenterId]);
  const selected = useMemo(() => (activeCenterId ? new Set([activeCenterId]) : NO_SELECTION), [activeCenterId]);
  const itemTitle = item ? [item.presetLabel, item.label].filter(Boolean).join(" · ") : "";
  const nameOf = (dancer) => dancer.name || `댄서 ${doc.dancers.indexOf(dancer) + 1}`;

  return createPortal(
    <div className="fmPreset" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmPreset__dialog" role="dialog" aria-modal="true" aria-label="프리셋으로 대형 추가">
        <header className="fmPreset__head">
          <h2>
            프리셋으로 대형 추가 <span>{joined.length}명</span>
          </h2>
          <button type="button" className="fmIconBtn" onClick={onClose} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </header>

        {doc.dancers.length === 0 ? (
          <p className="fmPreset__empty">먼저 댄서를 추가해 주세요.</p>
        ) : (
          <div className="fmPreset__body">
            <div className="fmPreset__stage">
              <FormationStage
                stage={doc.stage}
                dancers={doc.dancers}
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
            </div>

            <div className="fmPreset__bar">
              <span className="fmPreset__caption">
                {compare ? `${baseLabel} → ` : null}
                <strong>{itemTitle || "—"}</strong>
              </span>
              <label className="fmSwitch">
                <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
                <span>이전 대형과 비교</span>
              </label>
            </div>

            <div className="fmPreset__people">
              <div className="fmPreset__peopleHead">
                <span>
                  참여 인원 {joined.length}/{doc.dancers.length}
                </span>
                <button
                  type="button"
                  className="fmPreset__link"
                  onClick={() => setJoinedIds(allJoined ? new Set() : new Set(doc.dancers.map((d) => d.id)))}
                >
                  {allJoined ? "모두 빼기" : "모두 넣기"}
                </button>
              </div>
              <div className="fmPreset__chips" role="group" aria-label="프리셋에 넣을 댄서">
                {doc.dancers.map((dancer) => {
                  const on = joinedIds.has(dancer.id);
                  return (
                    <button
                      key={dancer.id}
                      type="button"
                      aria-pressed={on}
                      className={`fmPreset__chip${on ? " fmPreset__chip--on" : ""}`}
                      style={{ "--chip-color": dancer.color }}
                      onClick={() => toggleJoined(dancer.id)}
                    >
                      <span className="fmPreset__chipDot" aria-hidden="true" />
                      {nameOf(dancer)}
                    </button>
                  );
                })}
              </div>
              {!allJoined && joined.length > 0 ? (
                <p className="fmPreset__note">빠진 사람은 무대 양쪽 끝으로 가요.</p>
              ) : null}
            </div>

            <div className="fmPreset__cond">
              <label className="fmPreset__field">
                <span>센터</span>
                <select value={activeCenterId ?? ""} onChange={(e) => setCenterId(e.target.value || null)}>
                  <option value="">정하지 않음</option>
                  {joined.map((dancer) => (
                    <option key={dancer.id} value={dancer.id}>
                      {nameOf(dancer)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {catalog.length === 0 ? (
              <p className="fmPreset__empty">프리셋에 넣을 사람을 한 명 이상 골라 주세요.</p>
            ) : (
              <>
                <div className="fmPreset__tabs" role="tablist" aria-label="프리셋 종류">
                  {catalog.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={c.id === category.id}
                      className={`fmPreset__tab${c.id === category.id ? " fmPreset__tab--on" : ""}`}
                      onClick={() => {
                        setCategoryId(c.id);
                        setItemKey(c.items[0]?.key ?? null);
                      }}
                    >
                      {c.label} <span>{c.items.length}</span>
                    </button>
                  ))}
                </div>

                <div className="fmPreset__grid" role="radiogroup" aria-label={`${category.label} 프리셋`}>
                  {category.items.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      role="radio"
                      aria-checked={item?.key === option.key}
                      className={`fmPreset__option${item?.key === option.key ? " fmPreset__option--on" : ""}`}
                      onClick={() => setItemKey(option.key)}
                    >
                      <PresetThumb spots={option.spots} stage={doc.stage} />
                      <span className="fmPreset__optionName">{option.presetLabel}</span>
                      {option.label ? <span className="fmPreset__optionSub">{option.label}</span> : null}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <footer className="fmPreset__foot">
          <button type="button" className="fmBtn" onClick={onClose}>
            취소
          </button>
          <button
            type="button"
            className="fmBtn fmBtn--primary"
            disabled={!item || joined.length === 0}
            onClick={() => onConfirm(positions)}
          >
            이 대형 추가
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default PresetModal;
