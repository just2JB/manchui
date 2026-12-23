import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { IoAdd, IoCopyOutline, IoCreateOutline, IoPersonOutline, IoPlay, IoTrashOutline } from "react-icons/io5";
import { copyChoreography, createChoreography, deleteChoreography } from "../../api/choreographyApi";
import { clubKeys } from "../../queries/clubQueryKeys";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import StageMenu from "../ClubRoom/Team/Formation/StageMenu";
import FormationCard from "../ClubRoom/Team/Formation/FormationCard";
import { formationTeamQuery } from "../ClubRoom/Team/Formation/useFormationTeam";
import { TITLE_MAX, createInitialDoc, uniqueTitle } from "../ClubRoom/Team/Formation/formationModel";
import { getMemberDisplayName } from "../ClubRoom/Team/teamUtils";
import { toVisibleTeamColor } from "../ClubRoom/Team/teamColorPresets";
import HomeSection from "./HomeSection";
import { myTeamsKey, useMyTeams } from "./useMyTeams";
import "../ClubRoom/Team/Formation/Formation.css";

/** 대형 서비스 홈의 팀 대형: 내가 속한 팀마다 한 구역 */
const TeamFormations = () => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // 새로 만드는 팀 id | 작업 중인 대형 id
  const [menu, setMenu] = useState(null); // { item, team, x, y }
  const closeMenu = useCallback(() => setMenu(null), []);

  const query = useMyTeams();
  const teams = query.data?.teams ?? [];
  const list = query.data?.choreographies ?? [];

  const refresh = (teamId) => {
    void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
    return queryClient.invalidateQueries({ queryKey: myTeamsKey });
  };
  const open = (item, q = "") =>
    nav(`/formation/team/${item.teamId}/${item._id}${q}`, { state: { back: "/formation" } });

  const run = async (key, task, failText) => {
    if (busy) return;
    setBusy(key);
    try {
      await task();
    } catch (error) {
      await modal(error.response?.data?.message ?? failText);
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = (team) =>
    run(
      team._id,
      async () => {
        // 팀원 이름으로 인원을 채워 시작 (팀 화면에서 만들 때와 같게)
        const { members } = await queryClient.fetchQuery(formationTeamQuery(team._id));
        const people = members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }));
        const teamList = list.filter((c) => c.teamId === team._id);
        const created = await createChoreography(team._id, createInitialDoc(uniqueTitle("새 대형", teamList), people));
        void refresh(team._id);
        nav(`/formation/team/${team._id}/${created._id}?mode=edit`, { state: { back: "/formation", isNew: true } });
      },
      "대형을 만들지 못했어요.",
    );

  const handleCopy = (item) =>
    run(
      item._id,
      async () => {
        const teamList = list.filter((c) => c.teamId === item.teamId);
        await copyChoreography(item._id, {
          teamId: item.teamId,
          title: uniqueTitle(`${item.title} 복사본`.slice(0, TITLE_MAX), teamList),
        });
        await refresh(item.teamId);
      },
      "대형을 복사하지 못했어요.",
    );

  const handleCopyToPersonal = (item) =>
    run(
      item._id,
      async () => {
        await copyChoreography(item._id);
        await queryClient.invalidateQueries({ queryKey: ["choreography", "personal"] });
      },
      "내 대형으로 복사하지 못했어요.",
    );

  const handleDelete = async (item) => {
    const ok = await modal(`'${item.title}'을(를) 휴지통으로 옮길까요?`, "confirm");
    if (!ok) return;
    await run(
      item._id,
      async () => {
        await deleteChoreography(item._id);
        await refresh(item.teamId);
      },
      "대형을 지우지 못했어요.",
    );
  };

  const menuAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const menuItems = ({ item, team }) => [
    { key: "play", icon: <IoPlay aria-hidden />, label: "재생", onClick: () => open(item) },
    ...(team.canEdit
      ? [{ key: "edit", icon: <IoCreateOutline aria-hidden />, label: "편집", onClick: () => open(item, "?mode=edit") }]
      : []),
    { key: "personal", icon: <IoPersonOutline aria-hidden />, label: "내 대형으로 복사", onClick: () => void handleCopyToPersonal(item) },
    ...(team.canEdit
      ? [
          { key: "copy", icon: <IoCopyOutline aria-hidden />, label: "복사", onClick: () => void handleCopy(item) },
          { key: "delete", icon: <IoTrashOutline aria-hidden />, label: "삭제", danger: true, onClick: () => void handleDelete(item) },
        ]
      : []),
  ];

  // 받는 동안에는 위의 '내 대형' 자리가 있어 비워 둔다
  if (query.isError) {
    return (
      <HomeSection title="팀 대형">
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? "팀 대형을 불러오지 못했어요."}</p>
          <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </div>
      </HomeSection>
    );
  }

  return (
    <>
      {teams.map((team) => {
        const items = list.filter((item) => item.teamId === team._id);
        return (
          <HomeSection
            key={team._id}
            title={team.name}
            color={toVisibleTeamColor(team.teamColor)}
            note={team.canEdit ? null : "보기 전용"}
            action={
              team.canEdit ? (
                <button
                  type="button"
                  className="fmHome__add"
                  onClick={() => void handleCreate(team)}
                  disabled={busy != null}
                  aria-busy={busy === team._id}
                  aria-label={`${team.name} 새 대형`}
                >
                  <IoAdd aria-hidden />
                </button>
              ) : null
            }
          >
            {items.length ? (
              <ul className="fmTab__grid">
                {items.map((item) => (
                  <FormationCard
                    key={item._id}
                    item={item}
                    onOpen={() => open(item, team.canEdit ? "?mode=edit" : "")}
                    onPlay={() => open(item)}
                    busy={busy === item._id}
                    onMenu={(e) => setMenu({ item, team, ...menuAt(e) })}
                    liProps={{
                      onContextMenu: (e) => {
                        e.preventDefault();
                        setMenu({ item, team, x: e.clientX, y: e.clientY });
                      },
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="fmTab__empty">아직 팀 대형이 없어요</p>
            )}
          </HomeSection>
        );
      })}

      {menu ? (
        <StageMenu x={menu.x} y={menu.y} label={`${menu.item.title} 메뉴`} onClose={closeMenu} items={menuItems(menu)} />
      ) : null}
    </>
  );
};

export default TeamFormations;
