import React, { useState } from "react";
import { IoAdd, IoCheckmark } from "react-icons/io5";
import { getMemberDisplayName } from "../../teamUtils";
import { nameMatches } from "./nameSearch";
import { t } from "../model/i18n";

/** 팀 대형의 인원에 팀원 넣기. members: 아직 인원에 없는 팀원 · query: 이름 찾기에 쓴 말 · room: 더 넣을 수 있는 사람 수 */
const TeamMemberPicker = ({ members, query, room, onAdd }) => {
  const [picked, setPicked] = useState(() => new Set());
  const idOf = (member) => String(member._id);
  const shown = members.filter((m) => nameMatches(getMemberDisplayName(m), query));
  const chosen = members.filter((m) => picked.has(idOf(m)));
  const allPicked = shown.every((m) => picked.has(idOf(m)));
  const full = room <= 0;
  const toggle = (id) =>
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="fmPanel__add" data-spot="members">
      <div className="fmPanel__addHead">
        <span>{t("팀원 추가 · 눌러서 고르기")}</span>
        {shown.length > 1 ? (
          <button
            type="button"
            className="fmPanel__linkBtn"
            disabled={full}
            onClick={() => setPicked(new Set(allPicked ? [] : shown.map(idOf)))}
          >
            {allPicked ? t("고른 것 해제") : t("모두 고르기")}
          </button>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <p className="fmPanel__hint">{t("찾는 팀원 없음")}</p>
      ) : (
        <div className="fmPanel__chips">
          {shown.map((member) => {
            const id = idOf(member);
            const on = picked.has(id);
            return (
              <button
                key={id}
                type="button"
                className={`fmChip fmChip--pick${on ? " fmChip--on" : ""}`}
                aria-pressed={on}
                disabled={full}
                onClick={() => toggle(id)}
              >
                {on ? <IoCheckmark aria-hidden /> : <IoAdd aria-hidden />}
                {getMemberDisplayName(member)}
              </button>
            );
          })}
        </div>
      )}
      {chosen.length > 0 ? (
        <button
          type="button"
          className="fmPanel__addPicked"
          disabled={full}
          onClick={() => {
            onAdd(chosen.slice(0, room));
            setPicked(new Set());
          }}
        >
          {t("고른 {n}명 추가", { n: Math.min(chosen.length, room) })}
        </button>
      ) : null}
    </div>
  );
};

export default TeamMemberPicker;
