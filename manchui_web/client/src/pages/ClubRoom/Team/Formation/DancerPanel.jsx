import React, { useState } from "react";
import { IoAdd, IoPersonAdd, IoTrashOutline } from "react-icons/io5";
import { DANCER_COLORS, MAX_DANCERS, NAME_MAX } from "./formationModel";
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

const DancerPanel = ({
  doc,
  members,
  selectedIds,
  canEdit,
  onSelectDancer,
  onRename,
  onColor,
  onRemove,
  onAddMembers,
  onAddGuest,
}) => {
  const [colorOpenId, setColorOpenId] = useState(null);
  const linked = new Set(doc.dancers.map((d) => d.memberId).filter(Boolean));
  const freeMembers = members.filter((m) => !linked.has(String(m._id)));
  const full = doc.dancers.length >= MAX_DANCERS;

  return (
    <section className="fmPanel" aria-labelledby="fm-panel-dancers">
      <h2 id="fm-panel-dancers" className="fmPanel__title">
        인원 <span className="fmPanel__count">{doc.dancers.length}</span>
      </h2>

      {doc.dancers.length === 0 ? (
        <p className="fmPanel__empty">
          {canEdit ? "아래에서 팀원이나 댄서를 추가해 주세요." : "아직 인원이 없어요."}
        </p>
      ) : (
        <ul className="fmPanel__list">
          {doc.dancers.map((dancer, index) => {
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
                    title="안무에서 빼기"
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
                <span>팀원 추가</span>
                {freeMembers.length > 1 ? (
                  <button
                    type="button"
                    className="fmPanel__linkBtn"
                    disabled={full}
                    onClick={() => onAddMembers(freeMembers)}
                  >
                    모두 추가
                  </button>
                ) : null}
              </div>
              <div className="fmPanel__chips">
                {freeMembers.map((member) => (
                  <button
                    key={String(member._id)}
                    type="button"
                    className="fmChip"
                    disabled={full}
                    onClick={() => onAddMembers([member])}
                  >
                    <IoAdd aria-hidden />
                    {getMemberDisplayName(member)}
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <button type="button" className="fmPanel__guestBtn" disabled={full} onClick={onAddGuest}>
            <IoPersonAdd aria-hidden />
            댄서 추가
          </button>
          {full ? <p className="fmPanel__hint">인원은 {MAX_DANCERS}명까지 넣을 수 있어요.</p> : null}
        </div>
      ) : null}
    </section>
  );
};

export default DancerPanel;
