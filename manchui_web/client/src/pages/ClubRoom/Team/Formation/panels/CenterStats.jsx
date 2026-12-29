import React, { useState } from "react";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import { centerStats, formationLabel } from "../model/formationModel";
import { t } from "../model/i18n";

const seconds = (ms) => t("{n}초", { n: Math.round(ms / 1000) });

/** 사람별 센터 시간과, 대형마다 누가 센터인지 */
const CenterTimes = ({ doc, canEdit, onSetCenter }) => {
  const { totalMs, byId, perFormation } = centerStats(doc);
  const nameOf = (id) => doc.dancers.find((d) => d.id === id)?.name;
  const ranked = doc.dancers.filter((d) => byId[d.id] > 0).sort((a, b) => byId[b.id] - byId[a.id]);
  return (
    <>
      <p className="fmCenterStat__hint">{t("대형마다 맨 앞 가운데 사람 기준")}</p>
      {ranked.length === 0 ? (
        <p className="fmCenterStat__hint">{t("센터 없음")}</p>
      ) : (
        <ul className="fmCenterStat__list">
          {ranked.map(({ id, name, color }) => {
            const percent = Math.round((byId[id] / Math.max(1, totalMs)) * 100);
            return (
              <li key={id} className="fmCenterStat__row">
                <span className="fmCenterStat__dot" style={{ background: color }} aria-hidden />
                <span className="fmCenterStat__name">{name}</span>
                <span className="fmCenterStat__bar" aria-hidden>
                  <span style={{ width: `${percent}%`, background: color }} />
                </span>
                <span className="fmCenterStat__value">
                  {seconds(byId[id])} <small>{percent}%</small>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="fmCenterStat__sub">{t("대형별 센터")}</p>
      <ol className="fmCenterStat__forms">
        {doc.formations.map((formation, i) => {
          const { id, autoId, manual, ms } = perFormation[i];
          const label = formationLabel(formation, i);
          return (
            <li key={formation.id ?? i} className="fmCenterStat__form">
              <span className="fmCenterStat__formIdx">{i + 1}</span>
              <span className="fmCenterStat__formName">{label}</span>
              <span className="fmCenterStat__formSec">{seconds(ms)}</span>
              {canEdit ? (
                <select
                  className={`fmCenterStat__select${manual ? " fmCenterStat__select--manual" : ""}`}
                  value={manual ? id : ""}
                  onChange={(e) => onSetCenter(i, e.target.value || null)}
                  aria-label={t("{label} 센터", { label })}
                >
                  <option value="">{t("자동 · {name}", { name: nameOf(autoId) ?? t("없음") })}</option>
                  {doc.dancers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="fmCenterStat__formWho">{nameOf(id) ?? "—"}</span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
};

/** 눌러서 펼치는 센터 시간. 펼쳤을 때만 센다 */
const CenterStats = (props) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="fmCenterStat">
      <button type="button" className="fmCenterStat__toggle" data-spot="center" aria-expanded={open} onClick={() => setOpen((now) => !now)}>
        {t("센터 시간 보기")}
        {open ? <IoChevronUp aria-hidden /> : <IoChevronDown aria-hidden />}
      </button>
      {open ? <CenterTimes {...props} /> : null}
    </div>
  );
};

export default CenterStats;
