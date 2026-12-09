import React from "react";
import { IoCheckmark, IoRefreshOutline, IoTrashOutline } from "react-icons/io5";
import { MARK_COLORS, MARK_SHAPES } from "./formationModel";

const S = 0.17;

/** 마킹 모양 (가운데가 0,0 인 무대 단위 그림). 무대와 버튼 아이콘에 같이 쓴다 */
export const MarkGlyph = ({ shape, color, strokeWidth = 0.045 }) => {
  const line = (x1, y1, x2, y2) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={strokeWidth} strokeLinecap="square" />
  );
  if (shape === "dot") return <circle r={0.07} fill={color} />;
  if (shape === "x")
    return (
      <>
        {line(-S, -S, S, S)}
        {line(-S, S, S, -S)}
      </>
    );
  if (shape === "plus")
    return (
      <>
        {line(-S, 0, S, 0)}
        {line(0, -S, 0, S)}
      </>
    );
  if (shape === "line") return line(-S * 1.4, 0, S * 1.4, 0);
  // T자: 가로 막대가 무대 뒤쪽
  return (
    <>
      {line(-S, -S, S, -S)}
      {line(0, -S, 0, S)}
    </>
  );
};

const ShapeIcon = ({ shape, color }) => (
  <svg viewBox="-0.45 -0.45 0.9 0.9" width="20" height="20" aria-hidden="true">
    <MarkGlyph shape={shape} color={color} strokeWidth={0.1} />
  </svg>
);

/**
 * 마킹 편집 중 무대 위쪽에 뜨는 알약.
 * 고른 마킹이 있으면 모양·색이 그 마킹에 바로 바뀌고, 없으면 다음에 놓을 마킹의 모양·색이 된다.
 */
const MarkBar = ({ tool, selected, count, max, onShape, onColor, onRotate, onRemove, onDone }) => {
  const current = selected ?? tool;
  return (
    <div className="fmMarkBar" role="toolbar" aria-label="마킹 편집">
      <p className="fmMarkBar__hint">
        {selected ? `고른 마킹 · 끌거나 화살표 키로 옮기기${selected.rot ? ` · ${selected.rot}°` : ""}` : count >= max ? `마킹은 ${max}개까지예요` : "빈 곳을 누르면 마킹 추가"}
      </p>
      <div className="fmMarkBar__row">
        <div className="fmMarkBar__group" role="radiogroup" aria-label="마킹 모양">
          {MARK_SHAPES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={current.shape === s.value}
              className={`fmMarkBar__btn${current.shape === s.value ? " fmMarkBar__btn--on" : ""}`}
              onClick={() => onShape(s.value)}
              title={s.label}
              aria-label={s.label}
            >
              <ShapeIcon shape={s.value} color="currentColor" />
            </button>
          ))}
        </div>
        <span className="fmMarkBar__sep" aria-hidden />
        <div className="fmMarkBar__group" role="radiogroup" aria-label="마킹 색">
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
        <span className="fmMarkBar__sep" aria-hidden />
        {selected ? (
          <>
            <button
              type="button"
              className="fmMarkBar__btn"
              onClick={() => onRotate(-15)}
              title="반시계 15°"
              aria-label="반시계로 15도 돌리기"
            >
              <IoRefreshOutline aria-hidden className="fmSelBar__ccw" />
            </button>
            <button
              type="button"
              className="fmMarkBar__btn"
              onClick={() => onRotate(15)}
              title="시계 15°"
              aria-label="시계로 15도 돌리기"
            >
              <IoRefreshOutline aria-hidden />
            </button>
          </>
        ) : null}
        {selected ? (
          <button type="button" className="fmMarkBar__btn" onClick={onRemove} title="마킹 지우기" aria-label="마킹 지우기">
            <IoTrashOutline aria-hidden />
          </button>
        ) : null}
        <button type="button" className="fmMarkBar__done" onClick={onDone}>
          <IoCheckmark aria-hidden /> 완료
        </button>
      </div>
    </div>
  );
};

export default MarkBar;
