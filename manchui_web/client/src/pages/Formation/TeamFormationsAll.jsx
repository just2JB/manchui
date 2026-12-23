import React, { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoAdd, IoCopyOutline, IoCreateOutline, IoPeopleOutline, IoPersonOutline, IoPlay, IoTrashOutline } from "react-icons/io5";
import { apiClient } from "../../api/apiClient";
import { copyChoreography, createChoreography, deleteChoreography } from "../../api/choreographyApi";
import { goLink } from "../../api/formationSession";
import { useAuth } from "../../context/AuthContext";
import { clubKeys } from "../../queries/clubQueryKeys";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import StageMenu from "../ClubRoom/Team/Formation/StageMenu";
import FormationCard from "../ClubRoom/Team/Formation/FormationCard";
import { formationTeamQuery } from "../ClubRoom/Team/Formation/useFormationTeam";
import { TITLE_MAX, createInitialDoc, uniqueTitle } from "../ClubRoom/Team/Formation/formationModel";
import { getMemberDisplayName } from "../ClubRoom/Team/teamUtils";
import { toVisibleTeamColor } from "../ClubRoom/Team/teamColorPresets";
import "../ClubRoom/Team/Formation/Formation.css";

const myTeamsKey = ["formation", "my-teams"];

/** 대형 서비스 홈 '팀 대형': 내가 속한 팀들의 대형을 한 목록에 (카드마다 팀 표시) */
const TeamFormationsAll = () => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // "create" | 작업 중인 대형 id
  const [menu, setMenu] = useState(null); // { kind: "card", item, x, y } | { kind: "add", x, y }
  const closeMenu = useCallback(() => setMenu(null), []);

  const query = useQuery({
    queryKey: myTeamsKey,
    queryFn: async () => (await apiClient.get("/api/choreography/my-teams")).data,
    staleTime: 10_000,
  });
  const teams = useMemo(() => query.data?.teams ?? [], [query.data]);
  const teamById = useMemo(
    () => new Map(teams.map((t) => [t._id, { ...t, teamColor: toVisibleTeamColor(t.teamColor) }])),
    [teams],
  );
  const list = query.data?.choreographies ?? [];
  const editableTeams = teams.filter((t) => t.canEdit);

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
      "create",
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
    const ok = await modal(`'${item.title}'을(를) 휴지통으로 옮길까요?\n휴지통에서 되살릴 수 있고, 보관 기간이 지나면 완전히 지워져요.`, "confirm");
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

  const menuItems = () => {
    if (menu.kind === "add") {
      return editableTeams.map((team) => ({
        key: team._id,
        icon: <IoPeopleOutline aria-hidden />,
        label: team.name,
        onClick: () => void handleCreate(team),
      }));
    }
    const { item } = menu;
    const canEdit = Boolean(teamById.get(item.teamId)?.canEdit);
    return [
      { key: "play", icon: <IoPlay aria-hidden />, label: "재생", onClick: () => open(item) },
      ...(canEdit
        ? [{ key: "edit", icon: <IoCreateOutline aria-hidden />, label: "편집", onClick: () => open(item, "?mode=edit") }]
        : []),
      { key: "personal", icon: <IoPersonOutline aria-hidden />, label: "내 대형으로 복사", onClick: () => void handleCopyToPersonal(item) },
      ...(canEdit
        ? [
            { key: "copy", icon: <IoCopyOutline aria-hidden />, label: "복사", onClick: () => void handleCopy(item) },
            { key: "delete", icon: <IoTrashOutline aria-hidden />, label: "삭제", danger: true, onClick: () => void handleDelete(item) },
          ]
        : []),
    ];
  };

  if (query.isPending) {
    return (
      <ul className="fmTab__grid" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <li key={i} className="fmCard fmCard--skeleton" />
        ))}
      </ul>
    );
  }
  if (query.isError) {
    return (
      <div className="fmTab__empty">
        <p>{query.error?.response?.data?.message ?? "팀 대형을 불러오지 못했어요."}</p>
        <button type="button" className="fmBtn" onClick={() => void query.refetch()}>
          다시 시도
        </button>
      </div>
    );
  }
  if (teams.length === 0) {
    return user?.account && !user.account.linked ? (
      <div className="fmTab__empty">
        <p>동아리 계정을 연동하면 동아리 팀의 대형이 여기에 보여요.</p>
        <button type="button" className="fmBtn" disabled={busy != null} onClick={() => void run("link", goLink, "연동을 시작하지 못했어요.")}>
          동아리 계정 연동하기
        </button>
      </div>
    ) : (
      <p className="fmHome__empty">아직 속한 팀이 없어요. 동아리에서 팀에 들어가면 여기에 보여요.</p>
    );
  }

  return (
    <div className="fmTab">
      <ul className="fmTab__grid">
        {list.map((item) => {
          const team = teamById.get(item.teamId);
          return (
            <FormationCard
              key={item._id}
              item={item}
              team={team}
              onOpen={() => open(item, team?.canEdit ? "?mode=edit" : "")}
              onPlay={() => open(item)}
              busy={busy === item._id}
              onMenu={(e) => setMenu({ kind: "card", item, ...menuAt(e) })}
              liProps={{
                onContextMenu: (e) => {
                  e.preventDefault();
                  setMenu({ kind: "card", item, x: e.clientX, y: e.clientY });
                },
              }}
            />
          );
        })}
        {editableTeams.length ? (
          <li className="fmCard">
            <button
              type="button"
              className="fmCard__add"
              onClick={(e) =>
                editableTeams.length === 1
                  ? void handleCreate(editableTeams[0])
                  : setMenu({ kind: "add", ...menuAt(e) })
              }
              disabled={busy != null}
              aria-haspopup={editableTeams.length > 1 ? "menu" : undefined}
              aria-label="팀 대형 새로 만들기"
            >
              <span className="fmCard__addIcon" aria-hidden="true">
                {busy === "create" ? "…" : <IoAdd />}
              </span>
              <span className="fmCard__addText">{busy === "create" ? "만드는 중" : "새 팀 대형"}</span>
            </button>
          </li>
        ) : null}
      </ul>
      {list.length === 0 && !editableTeams.length ? (
        <p className="fmHome__empty">아직 팀 대형이 없어요. 팀에서 만들면 여기에 보여요.</p>
      ) : null}

      {menu ? (
        <StageMenu
          x={menu.x}
          y={menu.y}
          label={menu.kind === "add" ? "어느 팀 대형으로 만들까요" : `${menu.item.title} 메뉴`}
          onClose={closeMenu}
          items={menuItems()}
        />
      ) : null}
    </div>
  );
};

export default TeamFormationsAll;
