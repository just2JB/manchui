import { memo } from "react";
import { t } from "../model/i18n";

/** 배치 모양만 (점들을 감싼 범위에 맞춰 크게) */
const PresetThumb = memo(function PresetThumb({ spots }) {
  if (spots.length === 0) return <svg className="fmPs__thumb" aria-hidden="true" />;
  const xs = spots.map((p) => p.x);
  const ys = spots.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(maxX - minX, maxY - minY, 1.5);
  const r = span * 0.065;
  const half = span / 2 + r * 2.2;
  return (
    <svg
      className="fmPs__thumb"
      viewBox={`${(minX + maxX) / 2 - half} ${(minY + maxY) / 2 - half} ${half * 2} ${half * 2}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      {spots.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={r} className="fmPs__dot" />
      ))}
    </svg>
  );
});

/** 프리셋 종류와 그 배치들 */
export default function PresetPicker({ preset }) {
  const { catalog, category, item } = preset;
  return (
    <section className="fmPs__section" aria-label={t("모양#고르기")}>
      {category ? (
        <>
          <div className="fmPs__cats" role="tablist" aria-label={t("프리셋 종류")}>
            {catalog.map((kind) => {
              const on = kind.id === category.id;
              return (
                <button
                  key={kind.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`fmPs__cat${on ? " fmPs__cat--on" : ""}`}
                  onClick={() => preset.pickCategory(kind)}
                >
                  {kind.label}
                  <span>{kind.items.length}</span>
                </button>
              );
            })}
          </div>
          <div className="fmPs__grid" role="radiogroup" aria-label={t("{label} 프리셋", { label: category.label })}>
            {category.items.map((option) => {
              const on = option === item;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`fmPs__card${on ? " fmPs__card--on" : ""}`}
                  onClick={() => preset.pickItem(option.key)}
                >
                  <PresetThumb spots={option.spots} />
                  <span className="fmPs__cardName">{option.presetLabel}</span>
                  {option.label ? <span className="fmPs__cardSub">{option.label}</span> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <p className="fmPs__hint">{t("참여하는 사람 없음")}</p>
      )}
    </section>
  );
}
