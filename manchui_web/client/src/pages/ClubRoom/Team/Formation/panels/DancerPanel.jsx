import React, { useState } from "react";
import { IoClose, IoPersonAdd, IoSearch } from "react-icons/io5";
import { MAX_DANCERS } from "../model/formationModel";
import CenterStats from "./CenterStats";
import DancerRow from "./DancerRow";
import { nameMatches } from "./nameSearch";
import TeamMemberPicker from "./TeamMemberPicker";
import { t } from "../model/i18n";

/** 인원: 이름 찾기 · 고르기 · 색과 이름 바꾸기 · 빼기 · 추가 · 센터 시간 */
const DancerPanel = ({
  doc,
  members,
  selectedIds,
  canEdit,
  onSelectDancer,
  onSelectIds,
  onSetCenter,
  onRename,
  onColor,
  onRemove,
  onAddMembers,
  onAddGuest,
}) => {
  const { dancers, formations } = doc;
  const [query, setQuery] = useState("");
  const [coloringId, setColoringId] = useState(null);

  const linked = new Set(dancers.map((d) => d.memberId).filter(Boolean));
  const freeMembers = members.filter((m) => !linked.has(String(m._id)));
  const room = MAX_DANCERS - dancers.length;
  const full = room <= 0;

  const searching = query.trim() !== "";
  const shown = dancers
    .map((dancer, index) => ({ dancer, number: index + 1 }))
    .filter(({ dancer }) => nameMatches(dancer.name, query));
  const shownIds = shown.map(({ dancer }) => dancer.id);
  const allPicked = shownIds.length > 0 && shownIds.every((id) => selectedIds.has(id));

  return (
    <section className="fmPanel" aria-label={t("인원")}>
      {dancers.length + freeMembers.length > 1 ? (
        <div className="fmFind">
          <IoSearch aria-hidden className="fmFind__icon" />
          <input
            type="search"
            className="fmFind__input"
            placeholder={t("이름 또는 초성")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.stopPropagation();
                setQuery("");
              }
            }}
            aria-label={t("인원 이름 찾기")}
          />
          {query ? (
            <button type="button" className="fmFind__clear" onClick={() => setQuery("")} aria-label={t("찾기 지우기")}>
              <IoClose aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}

      {dancers.length === 0 ? (
        <p className="fmPanel__empty">{t("아직 댄서가 없어요")}</p>
      ) : (
        <>
          <div className="fmFind__bar">
            <span>{searching ? t("{n}명 찾음", { n: shown.length }) : selectedIds.size > 0 ? t("{n}명 고름", { n: selectedIds.size }) : null}</span>
            {shownIds.length > 0 ? (
              <button type="button" className="fmPanel__linkBtn" onClick={() => onSelectIds(allPicked ? [] : shownIds)}>
                {allPicked ? t("선택 해제") : searching ? t("찾은 사람 모두 선택") : t("모두 선택")}
              </button>
            ) : null}
          </div>
          <ul className="fmPanel__list">
            {shown.map(({ dancer, number }) => (
              <DancerRow
                key={dancer.id}
                dancer={dancer}
                number={number}
                selected={selectedIds.has(dancer.id)}
                coloring={coloringId === dancer.id}
                canEdit={canEdit}
                onSelect={onSelectDancer}
                onColoring={(id) => setColoringId((now) => (now === id ? null : id))}
                onColor={(id, color) => {
                  onColor([id], color);
                  setColoringId(null);
                }}
                onRename={onRename}
                onRemove={onRemove}
              />
            ))}
          </ul>
        </>
      )}

      {canEdit ? (
        <div className="fmPanel__add">
          {freeMembers.length > 0 ? (
            <TeamMemberPicker members={freeMembers} query={query} room={room} onAdd={onAddMembers} />
          ) : null}
          <button type="button" className="fmPanel__guestBtn" data-spot="add-dancer" disabled={full} onClick={onAddGuest}>
            <IoPersonAdd aria-hidden />
            {t("댄서 추가")}
          </button>
          {full ? <p className="fmPanel__hint">{t("최대 {n}명", { n: MAX_DANCERS })}</p> : null}
        </div>
      ) : null}

      {dancers.length > 0 && formations.length > 0 ? (
        <CenterStats doc={doc} canEdit={canEdit} onSetCenter={onSetCenter} />
      ) : null}
    </section>
  );
};

export default DancerPanel;
