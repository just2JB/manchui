import { IoChevronBack } from "react-icons/io5";
import { t } from "../model/i18n";

/** color 가 없으면 사람이 아닌 고르기 ('정하지 않음') */
function Chip({ name, color, on, radio = false, onClick }) {
  return (
    <button
      type="button"
      {...(radio ? { role: "radio", "aria-checked": on } : { "aria-pressed": on })}
      className={`fmPs__chip${on ? " fmPs__chip--on" : ""}`}
      style={color ? { "--chip-color": color } : undefined}
      onClick={onClick}
    >
      {color ? <span className="fmPs__chipDot" aria-hidden="true" /> : null}
      {name}
    </button>
  );
}

/** 프리셋 창 한 단계 안쪽: 참여 인원과 센터 */
export default function PresetDancers({ preset, dancers, onBack }) {
  const { joined, allJoined, center } = preset;
  return (
    <div className="fmPs__sub">
      <button type="button" className="fmPs__back" onClick={onBack}>
        <IoChevronBack aria-hidden />
        {t("댄서 설정")}
      </button>

      <section className="fmPs__section">
        <div className="fmPs__labelRow">
          <h3 className="fmPs__label">
            {t("참여 인원")} <span>{joined.length}/{dancers.length}</span>
          </h3>
          <button type="button" className="fmPs__link" onClick={preset.toggleAll}>
            {allJoined ? t("모두 빼기") : t("모두 넣기")}
          </button>
        </div>
        <div className="fmPs__chips" role="group" aria-label={t("프리셋에 넣을 댄서")}>
          {dancers.map((d) => (
            <Chip key={d.id} name={d.name} color={d.color} on={preset.isJoined(d.id)} onClick={() => preset.toggleJoined(d.id)} />
          ))}
        </div>
        {!allJoined && joined.length > 0 ? <p className="fmPs__hint">{t("빠진 사람은 무대 양쪽 끝에 배치")}</p> : null}
      </section>

      {joined.length > 1 ? (
        <section className="fmPs__section">
          <h3 className="fmPs__label">{t("센터")}</h3>
          <div className="fmPs__chips" role="radiogroup" aria-label={t("센터")}>
            <Chip radio name={t("정하지 않음")} on={!center} onClick={() => preset.pickCenter(null)} />
            {joined.map((d) => {
              const on = d.id === center?.id;
              return <Chip key={d.id} radio name={d.name} color={d.color} on={on} onClick={() => preset.pickCenter(on ? null : d.id)} />;
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
