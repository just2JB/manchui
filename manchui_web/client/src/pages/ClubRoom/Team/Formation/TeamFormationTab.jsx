import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoAdd, IoChevronForward } from "react-icons/io5";
import { createChoreography, fetchTeamChoreographies } from "../../../../api/choreographyApi";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import { TITLE_MAX, createInitialDoc } from "./formationModel";
import "./Formation.css";

function timeAgo(value) {
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return new Date(t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 팀 메인 '대형' 탭: 안무 목록 + 새로 만들기 */
const TeamFormationTab = ({ teamId, members }) => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [withMembers, setWithMembers] = useState(true);

  const query = useQuery({
    queryKey: clubKeys.teamChoreographies(teamId),
    queryFn: () => fetchTeamChoreographies(teamId),
    staleTime: 10_000,
    enabled: Boolean(teamId),
  });
  const list = query.data?.choreographies ?? [];
  const canEdit = Boolean(query.data?.canEdit);

  const handleCreate = async (event) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    try {
      const people = withMembers
        ? members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }))
        : [];
      const created = await createChoreography(teamId, createInitialDoc(trimmed, people));
      void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
      setTitle("");
      nav(`/club/team/${teamId}/formation/${created._id}`);
    } catch (error) {
      await modal(error.response?.data?.message ?? "안무를 만들지 못했어요.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fmTab">
      {canEdit ? (
        <form className="fmTab__create" onSubmit={handleCreate}>
          <div className="fmTab__createRow">
            <input
              className="teamForm__input fmTab__createInput"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="새 안무 이름 (예: 축제 무대)"
              maxLength={TITLE_MAX}
              aria-label="새 안무 이름"
            />
            <button type="submit" className="fmTab__createBtn" disabled={!title.trim() || creating}>
              <IoAdd aria-hidden />
              {creating ? "만드는 중…" : "만들기"}
            </button>
          </div>
          {members.length > 0 ? (
            <label className="fmTab__check">
              <input
                type="checkbox"
                checked={withMembers}
                onChange={(e) => setWithMembers(e.target.checked)}
              />
              팀원 {members.length}명을 처음부터 무대에 올리기
            </label>
          ) : null}
        </form>
      ) : null}

      {query.isPending ? (
        <ul className="fmTab__list" aria-busy="true">
          {[0, 1].map((i) => (
            <li key={i} className="fmTab__item fmTab__item--skeleton" />
          ))}
        </ul>
      ) : query.isError ? (
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "안무 목록을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="fmTab__empty">
          <p className="fmTab__emptyTitle">아직 만든 안무가 없어요</p>
          <p className="fmTab__emptyDesc">
            {canEdit
              ? "안무 이름을 정하고 만들면 무대에 인원을 배치하고 대형을 이어 갈 수 있어요."
              : "곡장·부곡장이 안무를 만들면 여기에서 볼 수 있어요."}
          </p>
        </div>
      ) : (
        <ul className="fmTab__list">
          {list.map((item) => (
            <li key={item._id}>
              <button
                type="button"
                className="fmTab__item"
                onClick={() => nav(`/club/team/${teamId}/formation/${item._id}`)}
              >
                <span className="fmTab__itemText">
                  <strong className="fmTab__itemTitle">{item.title}</strong>
                  <span className="fmTab__itemMeta">
                    인원 {item.dancerCount} · 대형 {item.formationCount}
                    {item.updatedAt ? ` · ${timeAgo(item.updatedAt)}` : ""}
                    {item.updatedByName ? ` ${item.updatedByName}` : ""}
                  </span>
                </span>
                <IoChevronForward className="fmTab__itemArrow" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!query.isPending && !canEdit && query.isSuccess ? (
        <p className="fmTab__hint">보기 전용이에요. 편집 권한은 곡장·부곡장이 팀 설정에서 열 수 있어요.</p>
      ) : null}
    </div>
  );
};

export default TeamFormationTab;
