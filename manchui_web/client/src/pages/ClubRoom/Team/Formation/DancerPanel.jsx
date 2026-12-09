import React, { useState } from "react";
import { IoAdd, IoCheckmark, IoClose, IoPersonAdd, IoSearch, IoTrashOutline } from "react-icons/io5";
import { DANCER_COLORS, MAX_DANCERS, NAME_MAX, centerStats, formationLabel } from "./formationModel";
import { getMemberDisplayName } from "../teamUtils";

/**
 * 인원 목록: 이름·색 바꾸기, 빼기, 팀원/댄서 추가.
 * 이름은 입력을 마칠 때(포커스 아웃·Enter) 한 번만 기록에 남긴다.
 */
export const DancerNameInput = ({ dancer, onRename, disabled }) => {
  const commit = (event) => {
    const value = event.target.value.trim().slice(0, NAME_MAX);
    if (!value) {
      event.target.value = dancer.name;
      return;
    }
    if (value !== dancer.name) onRename(dancer.id, value);
  };
  return (
    <input
      // 되돌리기로 이름이 바뀌면 입력칸도 다시 채운다
      key={dancer.name}
      className="fmPanel__nameInput"
      defaultValue={dancer.name}
      maxLength={NAME_MAX}
      disabled={disabled}
      aria-label={`${dancer.name} 이름`}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.currentTarget.value = dancer.name;
          e.currentTarget.blur();
        }
      }}
    />
  );
};

/* 이름 찾기: 그냥 포함 + 한글 초성(ㄱㄴㄷ…)으로도 */
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const toCho = (text) =>
  [...text]
    .map((ch) => {
      const code = ch.charCodeAt(0) - 0xac00;
      return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : ch;
    })
    .join("");
const isChoOnly = (q) => [...q].every((ch) => CHO.includes(ch) || ch === " ");
function nameMatches(name, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const n = String(name ?? "").toLowerCase();
  if (n.includes(q)) return true;
  return isChoOnly(q) && toCho(n).includes(q.replace(/\s/g, ""));
}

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
  const [colorOpenId, setColorOpenId] = useState(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set()); // 추가하려고 고른 팀원 id
  const linked = new Set(doc.dancers.map((d) => d.memberId).filter(Boolean));
  const freeMembers = members.filter((m) => !linked.has(String(m._id)));
  const full = doc.dancers.length >= MAX_DANCERS;
  const searching = query.trim() !== "";
  const [centerOpen, setCenterOpen] = useState(false);
  const center = centerOpen ? centerStats(doc) : null;
  const centerRows = center
    ? doc.dancers
        .map((d) => ({ dancer: d, ms: center.byId[d.id] ?? 0 }))
        .filter((r) => r.ms > 0)
        .sort((a, b) => b.ms - a.ms)
    : [];
  const shownDancers = doc.dancers
    .map((dancer, index) => ({ dancer, index }))
    .filter(({ dancer }) => nameMatches(dancer.name, query));
  const shownMembers = freeMembers.filter((m) => nameMatches(getMemberDisplayName(m), query));
  const pickedMembers = freeMembers.filter((m) => picked.has(String(m._id)));
  const room = MAX_DANCERS - doc.dancers.length;
  const togglePick = (id) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const addPicked = () => {
    if (pickedMembers.length === 0) return;
    onAddMembers(pickedMembers.slice(0, room));
    setPicked(new Set());
  };
  const shownIds = shownDancers.map(({ dancer }) => dancer.id);
  const allShownSelected = shownIds.length > 0 && shownIds.every((id) => selectedIds.has(id));

  return (
    <section className="fmPanel" aria-labelledby="fm-panel-dancers">
      <h2 id="fm-panel-dancers" className="fmPanel__title">
        인원 <span className="fmPanel__count">{doc.dancers.length}</span>
      </h2>

      {doc.dancers.length + freeMembers.length > 1 ? (
        <div className="fmFind">
          <IoSearch aria-hidden className="fmFind__icon" />
          <input
            type="search"
            className="fmFind__input"
            placeholder="이름 찾기 (초성도 돼요)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.stopPropagation();
                setQuery("");
              }
            }}
            aria-label="인원 이름 찾기"
          />
          {query ? (
            <button type="button" className="fmFind__clear" onClick={() => setQuery("")} aria-label="찾기 지우기">
              <IoClose aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}

      {doc.dancers.length > 0 ? (
        <div className="fmFind__bar">
          <span>{searching ? `${shownDancers.length}명 찾음` : `${selectedIds.size}명 고름`}</span>
          {shownIds.length > 0 ? (
            <button
              type="button"
              className="fmPanel__linkBtn"
              onClick={() => onSelectIds(allShownSelected ? [] : shownIds)}
            >
              {allShownSelected ? "선택 해제" : searching ? "찾은 사람 모두 선택" : "모두 선택"}
            </button>
          ) : null}
        </div>
      ) : null}

      {doc.dancers.length === 0 ? (
        <p className="fmPanel__empty">
          {canEdit ? "아래에서 팀원이나 댄서를 추가해 주세요." : "아직 인원이 없어요."}
        </p>
      ) : (
        <ul className="fmPanel__list">
          {searching && shownDancers.length === 0 ? (
            <li className="fmPanel__empty">인원 중엔 '{query.trim()}'이(가) 없어요.</li>
          ) : null}
          {shownDancers.map(({ dancer, index }) => {
            const selected = selectedIds.has(dancer.id);
            return (
              <li
                key={dancer.id}
                className={`fmPanel__row${selected ? " fmPanel__row--selected" : ""}`}
              >
                <button
                  type="button"
                  className="fmPanel__pick"
                  onClick={(e) => onSelectDancer(dancer.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                  aria-pressed={selected}
                  aria-label={`${dancer.name} 선택`}
                >
                  {index + 1}
                </button>
                <button
                  type="button"
                  className="fmPanel__color"
                  style={{ background: dancer.color }}
                  disabled={!canEdit}
                  onClick={() => setColorOpenId((id) => (id === dancer.id ? null : dancer.id))}
                  aria-label={`${dancer.name} 색 바꾸기`}
                  aria-expanded={colorOpenId === dancer.id}
                />
                {canEdit ? (
                  <DancerNameInput dancer={dancer} onRename={onRename} />
                ) : (
                  <span className="fmPanel__nameText">{dancer.name}</span>
                )}
                {dancer.memberId ? <span className="fmPanel__badge">팀원</span> : null}
                {canEdit ? (
                  <button
                    type="button"
                    className="fmPanel__remove"
                    onClick={() => onRemove([dancer.id])}
                    aria-label={`${dancer.name} 빼기`}
                    title="인원에서 빼기"
                  >
                    <IoTrashOutline aria-hidden />
                  </button>
                ) : null}
                {canEdit && colorOpenId === dancer.id ? (
                  <div className="fmPanel__swatches" role="group" aria-label="색 고르기">
                    {DANCER_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`fmSwatch${dancer.color === color ? " fmSwatch--active" : ""}`}
                        style={{ background: color }}
                        aria-label={`색 ${color}`}
                        onClick={() => {
                          onColor([dancer.id], color);
                          setColorOpenId(null);
                        }}
                      />
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit ? (
        <div className="fmPanel__add">
          {freeMembers.length > 0 ? (
            <>
              <div className="fmPanel__addHead">
                <span>팀원 추가 · 눌러서 고르기</span>
                {shownMembers.length > 1 ? (
                  <button
                    type="button"
                    className="fmPanel__linkBtn"
                    disabled={full}
                    onClick={() =>
                      setPicked(
                        shownMembers.every((m) => picked.has(String(m._id)))
                          ? new Set()
                          : new Set(shownMembers.map((m) => String(m._id))),
                      )
                    }
                  >
                    {shownMembers.every((m) => picked.has(String(m._id))) ? "고른 것 해제" : "모두 고르기"}
                  </button>
                ) : null}
              </div>
              {shownMembers.length === 0 ? (
                <p className="fmPanel__hint">추가할 팀원 중엔 없어요.</p>
              ) : (
                <div className="fmPanel__chips">
                  {shownMembers.map((member) => {
                    const id = String(member._id);
                    const on = picked.has(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`fmChip fmChip--pick${on ? " fmChip--on" : ""}`}
                        aria-pressed={on}
                        disabled={full}
                        onClick={() => togglePick(id)}
                      >
                        {on ? <IoCheckmark aria-hidden /> : <IoAdd aria-hidden />}
                        {getMemberDisplayName(member)}
                      </button>
                    );
                  })}
                </div>
              )}
              {pickedMembers.length > 0 ? (
                <button type="button" className="fmPanel__addPicked" disabled={full} onClick={addPicked}>
                  고른 {Math.min(pickedMembers.length, room)}명 추가
                </button>
              ) : null}
            </>
          ) : null}
          <button type="button" className="fmPanel__guestBtn" disabled={full} onClick={onAddGuest}>
            <IoPersonAdd aria-hidden />
            댄서 추가
          </button>
          {full ? <p className="fmPanel__hint">인원은 {MAX_DANCERS}명까지 넣을 수 있어요.</p> : null}
        </div>
      ) : null}
      {doc.dancers.length > 0 && doc.formations.length > 0 ? (
        <div className="fmCenterStat">
          <button
            type="button"
            className="fmCenterStat__toggle"
            aria-expanded={centerOpen}
            onClick={() => setCenterOpen((v) => !v)}
          >
            센터 시간 보기
            <span aria-hidden>{centerOpen ? "▴" : "▾"}</span>
          </button>
          {centerOpen ? (
            <>
              <p className="fmCenterStat__hint">대형마다 가운데에서 가장 앞에 선 사람을 센터로 세요.</p>
              {centerRows.length === 0 ? (
                <p className="fmCenterStat__hint">아직 센터인 사람이 없어요.</p>
              ) : (
                <ul className="fmCenterStat__list">
                  {centerRows.map(({ dancer, ms }) => {
                    const pct = Math.round((ms / Math.max(1, center.totalMs)) * 100);
                    return (
                      <li key={dancer.id} className="fmCenterStat__row">
                        <span className="fmCenterStat__dot" style={{ background: dancer.color }} aria-hidden />
                        <span className="fmCenterStat__name">{dancer.name}</span>
                        <span className="fmCenterStat__bar" aria-hidden>
                          <span style={{ width: `${pct}%`, background: dancer.color }} />
                        </span>
                        <span className="fmCenterStat__value">
                          {Math.round(ms / 1000)}초 <small>{pct}%</small>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="fmCenterStat__sub">대형별 센터{canEdit ? " · 바꿀 수 있어요" : ""}</p>
              <ol className="fmCenterStat__forms">
                {doc.formations.map((formation, i) => {
                  const row = center.perFormation[i];
                  const autoName = doc.dancers.find((d) => d.id === row.autoId)?.name ?? "없음";
                  const who = doc.dancers.find((d) => d.id === row.id);
                  return (
                    <li key={formation.id ?? i} className="fmCenterStat__form">
                      <span className="fmCenterStat__formIdx">{i + 1}</span>
                      <span className="fmCenterStat__formName">{formationLabel(formation, i)}</span>
                      <span className="fmCenterStat__formSec">{Math.round(row.ms / 1000)}초</span>
                      {canEdit ? (
                        <select
                          className={`fmCenterStat__select${row.manual ? " fmCenterStat__select--manual" : ""}`}
                          value={row.manual ? row.id : ""}
                          onChange={(e) => onSetCenter(i, e.target.value || null)}
                          aria-label={`${formationLabel(formation, i)} 센터`}
                        >
                          <option value="">자동 · {autoName}</option>
                          {doc.dancers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="fmCenterStat__formWho">{who?.name ?? "—"}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

export default DancerPanel;
