import React from "react";
import { useParams } from "react-router-dom";
import { useFormationTeam } from "../../ClubRoom/Team/Formation/list/useFormationTeam";
import { toVisibleTeamColor } from "../../ClubRoom/Team/teamColorPresets";
import TeamFormationTab from "../../ClubRoom/Team/Formation/TeamFormationTab";
import FormationHeader from "../shell/FormationHeader";
import PageHead from "./PageHead";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 대형 서비스: 한 팀의 대형 목록 (동아리방 팀 화면의 '대형' 탭과 같은 부품) */
const FormationTeam = () => {
  const { teamId } = useParams();
  const teamQuery = useFormationTeam(teamId);
  const team = teamQuery.data;
  const members = Array.isArray(team?.members) ? team.members : [];

  return (
    <>
      <FormationHeader />
      <main className="fmHome" style={team ? { "--team-accent": toVisibleTeamColor(team.teamColor) } : undefined}>
        <PageHead backLabel={t("팀 목록으로")}>
          {team ? (
            <>
              <span className="fmHome__teamDot" aria-hidden="true" />
              {team.name}
            </>
          ) : teamQuery.isLoading ? (
            t("불러오는 중…")
          ) : (
            t("팀을 찾을 수 없어요")
          )}
        </PageHead>
        {team ? <TeamFormationTab teamId={teamId} members={members} backTo={`/formation/team/${teamId}`} /> : null}
      </main>
    </>
  );
};

export default FormationTeam;
