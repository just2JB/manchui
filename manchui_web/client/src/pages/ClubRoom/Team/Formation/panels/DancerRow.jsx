import React from "react";
import { IoTrashOutline } from "react-icons/io5";
import { DANCER_COLORS } from "../model/formationModel";
import DancerNameInput from "./DancerNameInput";
import { t } from "../model/i18n";

/** 인원 한 줄: 번호를 누르면 고르고, 색 · 이름은 그 자리에서 고친다 */
const DancerRow = ({ dancer, number, selected, coloring, canEdit, onSelect, onColoring, onColor, onRename, onRemove }) => (
  <li className={`fmPanel__row${selected ? " fmPanel__row--selected" : ""}`} data-spot={canEdit ? "dancer-row" : undefined}>
    <button
      type="button"
      className="fmPanel__pick"
      onClick={(e) => onSelect(dancer.id, e.shiftKey || e.ctrlKey || e.metaKey)}
      aria-pressed={selected}
      aria-label={t("{name} 선택", { name: dancer.name })}
    >
      {number}
    </button>
    <button
      type="button"
      className="fmPanel__color"
      style={{ background: dancer.color }}
      disabled={!canEdit}
      onClick={() => onColoring(dancer.id)}
      aria-label={t("{name} 색 바꾸기", { name: dancer.name })}
      aria-expanded={coloring}
    />
    {canEdit ? (
      <DancerNameInput dancer={dancer} onRename={onRename} />
    ) : (
      <span className="fmPanel__nameText">{dancer.name}</span>
    )}
    {dancer.memberId ? <span className="fmPanel__badge">{t("팀원")}</span> : null}
    {canEdit ? (
      <button
        type="button"
        className="fmPanel__remove"
        onClick={() => onRemove([dancer.id])}
        aria-label={t("{name} 빼기", { name: dancer.name })}
        title={t("인원에서 빼기")}
      >
        <IoTrashOutline aria-hidden />
      </button>
    ) : null}
    {canEdit && coloring ? (
      <div className="fmPanel__swatches" role="group" aria-label={t("색 고르기")}>
        {DANCER_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className={`fmSwatch${dancer.color === color ? " fmSwatch--active" : ""}`}
            style={{ background: color }}
            aria-label={t("색 {color}", { color })}
            onClick={() => onColor(dancer.id, color)}
          />
        ))}
      </div>
    ) : null}
  </li>
);

export default DancerRow;
