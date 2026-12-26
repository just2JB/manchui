import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoArrowBack, IoTrashOutline } from "react-icons/io5";
import { fetchTrash, purgeChoreography, restoreChoreography, setTrashDays } from "../../../api/choreographyApi";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { refreshLists } from "../../../queries/choreoQueries";
import { toVisibleTeamColor } from "../../ClubRoom/Team/teamColorPresets";
import FormationHeader from "../shell/FormationHeader";
import HomeSection from "./HomeSection";
import "../../ClubRoom/Team/Formation/Formation.css";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

const trashKey = ["formation", "trash"];
const DAY_MS = 24 * 60 * 60 * 1000;

function leftText(purgeAt) {
  const ms = new Date(purgeAt).getTime() - Date.now();
  if (!Number.isFinite(ms)) return "";
  if (ms <= DAY_MS) return t("곧 완전히 지워짐");
  return t("{n}일 남음", { n: Math.ceil(ms / DAY_MS) });
}

function dateText(at) {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return t("{m}월 {d}일 지움", { m: d.getMonth() + 1, d: d.getDate() });
}

/** 한 묶음 (내 대형 또는 한 팀) */
const TrashSection = ({ title, accent, days, dayOptions, canSetDays, items, busy, onDays, onRestore, onPurge }) => (
  <HomeSection
    title={title}
    color={accent}
    action={
      // 팀 휴지통의 기간은 팀을 맡은 사람만 바꾼다
      canSetDays ? (
        <label className="fmTrash__days">
          {t("보관")}
          <select value={days} disabled={busy === "days"} onChange={(e) => onDays(Number(e.target.value))}>
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                {t("{n}일", { n: d })}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <span className="fmTrash__days">{t("보관 {n}일", { n: days })}</span>
      )
    }
  >
    {items.length === 0 ? (
      <p className="fmTab__empty">{t("비어 있어요")}</p>
    ) : (
      <ul className="fmTrash__list">
        {items.map((item) => (
          <li key={item._id} className="fmTrash__item">
            <div className="fmTrash__info">
              <p className="fmTrash__name">{item.title || t("제목 없음")}</p>
              <p className="fmTrash__meta">
                {[
                  leftText(item.purgeAt),
                  dateText(item.deletedAt) + (item.deletedByName ? ` (${item.deletedByName})` : ""),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <button
              type="button"
              className="fmTrash__restore"
              data-jelly="chip"
              disabled={Boolean(busy)}
              onClick={() => onRestore(item)}
              aria-label={t("{title} 되살리기", { title: item.title })}
            >
              {t("되살리기")}
            </button>
            <button
              type="button"
              className="fmTrash__purge"
              data-jelly="icon"
              disabled={Boolean(busy)}
              onClick={() => onPurge(item)}
              aria-label={t("{title} 완전 삭제", { title: item.title })}
            >
              <IoTrashOutline aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    )}
  </HomeSection>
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

  const onRestore = (item) =>
    run(
      item._id,
      async () => {
        await restoreChoreography(item._id);
        void refreshLists(queryClient);
      },
      t("되살리지 못했어요."),
    );

  const onPurge = async (item) => {
    const ok = await modal(t("'{title}'을(를) 완전히 지울까요?\n음원까지 지워지고 되돌릴 수 없어요.", { title: item.title }), "confirm");
    if (!ok) return;
    await run(item._id, () => purgeChoreography(item._id), t("완전히 지우지 못했어요."));
  };

  const onDays = (teamId) => (days) =>
    run("days", () => setTrashDays({ days, teamId }), t("보관 기간을 바꾸지 못했어요."));

  return (
    <>
      <FormationHeader />
      <main className="fmHome fmTrash">
        <div className="fmHome__head">
          <button
            type="button"
            className="fmHome__back"
            data-jelly="icon"
            onClick={() => nav("/formation")}
            aria-label={t("목록으로")}
          >
            <IoArrowBack aria-hidden />
          </button>
          <h1 className="fmHome__teamName">{t("휴지통")}</h1>
        </div>
        {trashQuery.isLoading ? (
          <p className="fmTab__empty">{t("불러오는 중…")}</p>
        ) : trashQuery.isError ? (
          <div className="fmTab__empty">
            <p>{t("휴지통을 불러오지 못했어요.")}</p>
            <button type="button" className="fmBtn" data-jelly="chip" onClick={() => void trashQuery.refetch()}>
              {t("다시 시도")}
            </button>
          </div>
        ) : (
          <>
            <TrashSection
              title={t("내 대형")}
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
