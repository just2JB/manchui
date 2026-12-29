import React, { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { IoAdd, IoCopyOutline, IoCreateOutline, IoPersonOutline, IoPlay, IoTrashOutline } from "react-icons/io5";
import { createChoreography } from "../../../api/choreographyApi";
import PopMenu from "../../ClubRoom/Team/Formation/ui/PopMenu";
import FormationCard from "../../ClubRoom/Team/Formation/list/FormationCard";
import { TEAM } from "../../ClubRoom/Team/Formation/list/cardSpots";
import { formationTeamQuery } from "../../ClubRoom/Team/Formation/list/useFormationTeam";
import { uniqueTitle } from "../../ClubRoom/Team/Formation/model/choreoList";
import { createInitialDoc } from "../../ClubRoom/Team/Formation/model/formationModel";
import { copyTitle, useChoreoActions } from "../../ClubRoom/Team/Formation/list/useChoreoActions";
import { getMemberDisplayName } from "../../ClubRoom/Team/teamUtils";
import { toVisibleTeamColor } from "../../ClubRoom/Team/teamColorPresets";
import HomeSection from "./HomeSection";
import { useMyTeams } from "./useMyTeams";
import "../../ClubRoom/Team/Formation/Formation.css";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 대형 서비스 홈의 팀 대형: 내가 속한 팀마다 한 구역 */
const TeamFormations = () => {
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const { busy, create, copy, remove } = useChoreoActions();
  const [menu, setMenu] = useState(null); // { item, team, x, y }
  const closeMenu = useCallback(() => setMenu(null), []);

  const query = useMyTeams();
  const teams = query.data?.teams ?? [];
  const list = query.data?.choreographies ?? [];

  const inTeam = (teamId) => list.filter((item) => item.teamId === teamId);
  const open = (item, q = "", state = {}) =>
    nav(`/formation/team/${item.teamId}/${item._id}${q}`, { state: { back: "/formation", ...state } });

  const handleCreate = (team) => {
    const make = async () => {
      // 팀원 이름으로 인원을 채워 시작 (팀 화면에서 만들 때와 같게)
      const { members } = await queryClient.fetchQuery(formationTeamQuery(team._id));
      const people = members.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) }));
      return createChoreography(team._id, createInitialDoc(uniqueTitle(t("새 대형"), inTeam(team._id)), people));
    };
    return create(team._id, make, (made) => open(made, "?mode=edit", { isNew: true }));
  };

  const handleCopy = (item) => copy(item, { teamId: item.teamId, title: copyTitle(item, inTeam(item.teamId)) });

  const handleCopyToPersonal = (item) => copy(item, {}, { failText: t("내 대형으로 복사하지 못했어요.") });

  const menuAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const menuItems = ({ item, team }) => [
    { key: "play", icon: <IoPlay aria-hidden />, label: t("재생"), onClick: () => open(item) },
    ...(team.canEdit
      ? [{ key: "edit", icon: <IoCreateOutline aria-hidden />, label: t("편집"), onClick: () => open(item, "?mode=edit") }]
      : []),
    { key: "personal", icon: <IoPersonOutline aria-hidden />, label: t("내 대형으로 복사"), onClick: () => void handleCopyToPersonal(item) },
    ...(team.canEdit
      ? [
          { key: "copy", icon: <IoCopyOutline aria-hidden />, label: t("복사"), onClick: () => void handleCopy(item) },
          { key: "delete", icon: <IoTrashOutline aria-hidden />, label: t("삭제"), danger: true, onClick: () => void remove(item) },
        ]
      : []),
  ];

  // 받는 동안에는 위의 '내 대형' 자리가 있어 비워 둔다
  if (query.isError) {
    return (
      <HomeSection title={t("팀 대형")}>
        <div className="fmTab__empty">
          <p>{query.error?.response?.data?.message ?? t("팀 대형을 불러오지 못했어요.")}</p>
          <button type="button" className="fmBtn" data-jelly="chip" onClick={() => void query.refetch()}>
            {t("다시 시도")}
          </button>
        </div>
      </HomeSection>
    );
  }

  return (
    <>
      {teams.map((team) => {
        const items = inTeam(team._id);
        return (
          <HomeSection
            key={team._id}
            title={team.name}
            color={toVisibleTeamColor(team.teamColor)}
            note={team.canEdit ? null : t("보기 전용")}
            action={
              team.canEdit ? (
                <button
                  type="button"
                  className="fmHome__add"
                  data-jelly="icon"
                  onClick={() => void handleCreate(team)}
                  disabled={busy != null}
                  aria-busy={busy === team._id}
                  aria-label={t("{title} 새 대형", { title: team.name })}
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
                    spots={team.canEdit ? TEAM : undefined}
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
              <p className="fmTab__empty">{t("아직 팀 대형이 없어요")}</p>
            )}
          </HomeSection>
        );
      })}

      {menu ? (
        <PopMenu
          jelly
          x={menu.x}
          y={menu.y}
          label={t("{title} 메뉴", { title: menu.item.title })}
          onClose={closeMenu}
          items={menuItems(menu)}
        />
      ) : null}
    </>
  );
};

export default TeamFormations;
