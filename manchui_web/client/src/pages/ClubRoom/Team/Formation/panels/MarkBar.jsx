import React from "react";
import { IoAdd, IoCheckmark, IoRemove, IoRefreshOutline, IoTrashOutline } from "react-icons/io5";
import { MARK_COLORS, MARK_OBJECTS, MARK_SHAPES, MARK_SIZE_MAX, MARK_SIZE_MIN, markObject } from "../model/formationModel";
import { MarkGlyph } from "../stage/MarkGlyph";

const ShapeIcon = ({ shape, color }) => (
  <svg viewBox="-0.45 -0.45 0.9 0.9" width="20" height="20" aria-hidden="true">
    <MarkGlyph shape={shape} color={color} strokeWidth={0.1} fit={0.75} />
  </svg>
);

/**
 * 마킹 · 사물 편집 중 무대 위쪽에 뜨는 바.
 *  윗줄: 테이프 / 사물 고르기 → 그 종류의 모양들 · 완료
 *  아랫줄: 색, 고른 게 있으면 돌리기(각도) · 크기(사물) · 지우기
 * 고른 게 있으면 모양 · 색이 그것에 바로 바뀌고, 없으면 다음에 놓을 것의 모양 · 색이 된다.
 */
const MarkBar = ({ tool, selected, count, max, onShape, onColor, onRotate, onSize, onRemove, onDone }) => {
  const current = selected ?? tool;
  const objectKind = Boolean(markObject(current));
  const isObject = Boolean(selected && markObject(selected));
  const size = selected?.size || 1;
  const kindName = isObject ? "사물" : "마킹";
  const shapes = objectKind ? MARK_OBJECTS : MARK_SHAPES;
  const hint = selected
    ? `고른 ${kindName} · 끌어서 옮기기`
    : count >= max
      ? `마킹 · 사물은 ${max}개까지예요`
      : `${objectKind ? MARK_OBJECTS.find((o) => o.value === current.shape)?.label : "마킹"} · 무대 빈 곳을 눌러서 추가`;

  return (
    <div className="fmMarkBar" role="toolbar" aria-label="마킹 · 사물 편집">
      <p className="fmMarkBar__hint">{hint}</p>
      <div className="fmMarkBar__row">
        <div className="fmMarkBar__kind" role="radiogroup" aria-label="종류">
          {[
            { key: false, label: "테이프", first: MARK_SHAPES[0].value },
            { key: true, label: "사물", first: MARK_OBJECTS[0].value },
          ].map((k) => (
            <button
              key={k.label}
              type="button"
              role="radio"
              aria-checked={objectKind === k.key}
              className={`fmMarkBar__kindBtn${objectKind === k.key ? " fmMarkBar__kindBtn--on" : ""}`}
              onClick={() => objectKind !== k.key && onShape(k.first)}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="fmMarkBar__group" role="radiogroup" aria-label="모양">
          {shapes.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={current.shape === s.value}
              className={`fmMarkBar__btn${objectKind ? " fmMarkBar__btn--obj" : ""}${current.shape === s.value ? " fmMarkBar__btn--on" : ""}`}
              onClick={() => onShape(s.value)}
              title={s.label}
              aria-label={s.label}
            >
              <ShapeIcon shape={s.value} color="currentColor" />
              {objectKind ? <span className="fmMarkBar__objLabel">{s.label}</span> : null}
            </button>
          ))}
        </div>
        <button type="button" className="fmMarkBar__done" onClick={onDone}>
          <IoCheckmark aria-hidden /> 완료
        </button>
      </div>
      <div className="fmMarkBar__row fmMarkBar__row--sub">
        <div className="fmMarkBar__group" role="radiogroup" aria-label="색">
          {MARK_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={current.color === c}
              className={`fmMarkBar__color${current.color === c ? " fmMarkBar__color--on" : ""}`}
              style={{ background: c }}
              onClick={() => onColor(c)}
              aria-label={`색 ${c}`}
            />
          ))}
        </div>
        {selected ? (
          <>
            <span className="fmMarkBar__sep" aria-hidden />
            <div className="fmMarkBar__step" role="group" aria-label="돌리기">
              <button type="button" className="fmMarkBar__btn" onClick={() => onRotate(-15)} title="반시계 15°" aria-label="반시계로 15도 돌리기">
                <IoRefreshOutline aria-hidden className="fmSelBar__ccw" />
              </button>
              <span className="fmMarkBar__value">{selected.rot || 0}°</span>
              <button type="button" className="fmMarkBar__btn" onClick={() => onRotate(15)} title="시계 15°" aria-label="시계로 15도 돌리기">
                <IoRefreshOutline aria-hidden />
              </button>
            </div>
            {isObject ? (
              <div className="fmMarkBar__step" role="group" aria-label="크기">
                <button
                  type="button"
                  className="fmMarkBar__btn"
                  onClick={() => onSize(Math.max(MARK_SIZE_MIN, Math.round((size - 0.25) * 4) / 4))}
                  disabled={size <= MARK_SIZE_MIN}
                  aria-label="작게"
                  title="작게"
                >
                  <IoRemove aria-hidden />
                </button>
                <span className="fmMarkBar__value">×{size}</span>
                <button
                  type="button"
                  className="fmMarkBar__btn"
                  onClick={() => onSize(Math.min(MARK_SIZE_MAX, Math.round((size + 0.25) * 4) / 4))}
                  disabled={size >= MARK_SIZE_MAX}
                  aria-label="크게"
                  title="크게"
                >
                  <IoAdd aria-hidden />
                </button>
              </div>
            ) : null}
            <button type="button" className="fmMarkBar__btn fmMarkBar__del" onClick={onRemove} title="지우기" aria-label={`${kindName} 지우기`}>
              <IoTrashOutline aria-hidden />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default MarkBar;
