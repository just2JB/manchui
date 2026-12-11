import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoArrowBack, IoArrowUndoOutline, IoTrashOutline } from "react-icons/io5";
import { fetchTrash, purgeChoreography, restoreChoreography, setTrashDays } from "../../api/choreographyApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { toVisibleTeamColor } from "../ClubRoom/Team/teamColorPresets";
import FormationHeader from "./FormationHeader";

const trashKey = ["formation", "trash"];
const DAY_MS = 24 * 60 * 60 * 1000;

function leftText(purgeAt) {
  const ms = new Date(purgeAt).getTime() - Date.now();
  if (!Number.isFinite(ms)) return "";
  if (ms <= DAY_MS) return "곧 완전히 지워져요";
  return `${Math.ceil(ms / DAY_MS)}일 뒤 완전히 지워져요`;
}

function dateText(at) {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}월 ${d.getDate()}일 지움`;
}

/** 한 묶음 (내 대형 또는 한 팀) */
const TrashSection = ({ title, accent, days, dayOptions, canSetDays, items, busy, onDays, onRestore, onPurge }) => (
  <section className="fmTrash__section" style={accent ? { "--team-accent": accent } : undefined}>
    <div className="fmTrash__sectionHead">
      <h2 className="fmTrash__sectionTitle">
        {accent ? <span className="fmHome__teamDot" aria-hidden="true" /> : null}
        {title}
      </h2>
      <label className="fmTrash__days">
        <span>보관</span>
        <select
          value={days}
          disabled={!canSetDays || busy === "days"}
          onChange={(e) => onDays(Number(e.target.value))}
          title={canSetDays ? "지난 대형은 자동으로 완전히 지워져요" : "곡장 · 부곡장만 바꿀 수 있어요"}
        >
          {dayOptions.map((d) => (
            <option key={d} value={d}>
              {d}일
            </option>
          ))}
        </select>
      </label>
    </div>
    {items.length === 0 ? (
      <p className="fmHome__empty">비어 있어요.</p>
    ) : (
      <ul className="fmTrash__list">
        {items.map((item) => (
          <li key={item._id} className="fmTrash__item">
            <div className="fmTrash__info">
              <p className="fmTrash__name">{item.title || "제목 없음"}</p>
              <p className="fmTrash__meta">
                대형 {item.formationCount}개 · {dateText(item.deletedAt)}
                {item.deletedByName ? ` (${item.deletedByName})` : ""} ·{" "}
                <span className="fmTrash__left">{leftText(item.purgeAt)}</span>
              </p>
            </div>
            <div className="fmTrash__actions">
              <button type="button" className="fmTrash__btn" disabled={Boolean(busy)} onClick={() => onRestore(item)}>
                <IoArrowUndoOutline aria-hidden />
                되살리기
              </button>
              <button
                type="button"
                className="fmTrash__btn fmTrash__btn--danger"
                disabled={Boolean(busy)}
                onClick={() => onPurge(item)}
              >
                <IoTrashOutline aria-hidden />
                완전 삭제
              </button>
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/** 대형 휴지통: 되살리기 · 완전 삭제 · 보관 기간 */
const FormationTrash = () => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const trashQuery = useQuery({ queryKey: trashKey, queryFn: fetchTrash, refetchOnMount: "always" });
  const [busy, setBusy] = useState(null);
  const data = trashQuery.data;
  const dayOptions = data?.dayOptions ?? [7, 14, 30];

  const run = async (key, fn, fail) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      await modal(error.response?.data?.message ?? fail);
    } finally {
      setBusy(null);
      void queryClient.invalidateQueries({ queryKey: trashKey });
    }
  };

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ["formation", "my-teams"] });
    void queryClient.invalidateQueries({ queryKey: ["choreography"] });
    void queryClient.invalidateQueries({ predicate: (q) => q.queryKey.at(-1) === "choreographies" });
  };

  const onRestore = (item) =>
    run(
      item._id,
      async () => {
        await restoreChoreography(item._id);
        refreshLists();
      },
      "되살리지 못했어요.",
    );

  const onPurge = async (item) => {
    const ok = await modal(`'${item.title}'을(를) 완전히 지울까요?\n음원까지 모두 지워지고 되돌릴 수 없어요.`, "confirm");
    if (!ok) return;
    await run(item._id, () => purgeChoreography(item._id), "완전히 지우지 못했어요.");
  };

  const onDays = (teamId) => (days) =>
    run("days", () => setTrashDays({ days, teamId }), "보관 기간을 바꾸지 못했어요.");

  return (
    <>
      <FormationHeader />
      <main className="fmHome fmTrash">
        <div className="fmHome__head">
          <button type="button" className="fmHome__back" onClick={() => nav("/formation")} aria-label="목록으로">
            <IoArrowBack aria-hidden />
          </button>
          <h1 className="fmHome__teamName">휴지통</h1>
        </div>
        <p className="fmTrash__hint">지운 대형은 보관 기간 동안 여기 있다가 자동으로 완전히 지워져요.</p>
        {trashQuery.isLoading ? (
          <p className="fmHome__empty">불러오는 중…</p>
        ) : trashQuery.isError ? (
          <p className="fmHome__empty">휴지통을 불러오지 못했어요.</p>
        ) : (
          <>
            <TrashSection
              title="내 대형"
              days={data.personal.days}
              dayOptions={dayOptions}
              canSetDays
              items={data.personal.items}
              busy={busy}
              onDays={onDays(null)}
              onRestore={onRestore}
              onPurge={onPurge}
            />
            {data.teams.map((team) => (
              <TrashSection
                key={team._id}
                title={team.name}
                accent={toVisibleTeamColor(team.teamColor)}
                days={team.days}
                dayOptions={dayOptions}
                canSetDays={team.canSetDays}
                items={team.items}
                busy={busy}
                onDays={onDays(team._id)}
                onRestore={onRestore}
                onPurge={onPurge}
              />
            ))}
          </>
        )}
      </main>
    </>
  );
};

export default FormationTrash;
