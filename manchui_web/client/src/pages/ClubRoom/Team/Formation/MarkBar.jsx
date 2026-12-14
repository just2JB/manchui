import React from "react";
import { IoAdd, IoCheckmark, IoRemove, IoRefreshOutline, IoTrashOutline } from "react-icons/io5";
import { MARK_COLORS, MARK_OBJECTS, MARK_SHAPES, MARK_SIZE_MAX, MARK_SIZE_MIN, markObject } from "./formationModel";

const S = 0.17;

/** 사물을 위에서 본 모양 (실제 크기, m). fit 이 있으면 그 크기 안에 들어가게 줄인다 (버튼 아이콘) */
const ObjectGlyph = ({ obj, color, fit = 0, strokeWidth = 0.045 }) => {
  const k = fit ? fit / Math.max(obj.w, obj.d) : 1;
  const w = obj.w * k;
  const d = obj.d * k;
  const sw = fit ? strokeWidth : 0.04;
  const fill = fit ? "none" : color;
  if (obj.round) {
    return <circle r={w / 2} fill={fill} fillOpacity={0.3} stroke={color} strokeWidth={sw} />;
  }
  return (
    <>
      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={fit ? 0.04 : 0.03} fill={obj.steps ? "none" : fill} fillOpacity={0.3} stroke={color} strokeWidth={sw} />
      {obj.steps
        ? Array.from({ length: obj.steps }, (_, i) => {
            // 뒤(위쪽)로 갈수록 높은 칸: 더 진하게
            const y = -d / 2 + (d * i) / obj.steps;
            const k = (obj.steps - i) / obj.steps;
            return (
              <React.Fragment key={i}>
                {fit ? null : <rect x={-w / 2} y={y} width={w} height={d / obj.steps} fill={color} fillOpacity={0.45 * k} />}
                {i > 0 ? <line x1={-w / 2} y1={y} x2={w / 2} y2={y} stroke={color} strokeWidth={sw * 0.8} /> : null}
              </React.Fragment>
            );
          })
        : null}
      {obj.value === "cube" && !fit ? (
        <>
          <line x1={-w / 2} y1={-d / 2} x2={w / 2} y2={d / 2} stroke={color} strokeWidth={sw * 0.6} strokeOpacity={0.6} />
          <line x1={-w / 2} y1={d / 2} x2={w / 2} y2={-d / 2} stroke={color} strokeWidth={sw * 0.6} strokeOpacity={0.6} />
        </>
      ) : null}
    </>
  );
};

/** 마킹 모양 (가운데가 0,0 인 무대 단위 그림). 무대와 버튼 아이콘에 같이 쓴다. 사물은 size 배율 */
export const MarkGlyph = ({ shape, color, size = 1, strokeWidth = 0.045, fit = 0 }) => {
  const obj = markObject({ shape, size });
  if (obj) return <ObjectGlyph obj={obj} color={color} fit={fit} strokeWidth={strokeWidth} />;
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
      : `빈 곳을 누르면 ${objectKind ? MARK_OBJECTS.find((o) => o.value === current.shape)?.label : "마킹"} 추가`;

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
