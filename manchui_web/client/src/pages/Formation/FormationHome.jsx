import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useUserTeamsQuery } from "../../queries/useClubQueries";
import TeamListCard from "../ClubRoom/Team/TeamListCard";
import "../ClubRoom/Team/TeamListCard.css";
import FormationHeader from "./FormationHeader";
import PersonalFormations from "./PersonalFormations";

/** 대형 서비스 첫 화면: 내 대형(개인) + 내 팀들 (팀을 고르면 그 팀 대형 목록) */
const FormationHome = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const teamsQuery = useUserTeamsQuery(user?._id);
  const teams = teamsQuery.data?.teams ?? [];

  return (
    <>
      <FormationHeader />
      <main className="fmHome">
        <section className="fmHome__section" aria-labelledby="fm-home-mine">
          <h2 id="fm-home-mine" className="fmHome__title">
            내 대형
          </h2>
          <PersonalFormations teams={teams} />
        </section>
        <section className="fmHome__section" aria-labelledby="fm-home-teams">
          <h2 id="fm-home-teams" className="fmHome__title">
            팀 대형
          </h2>
          {teamsQuery.isLoading ? (
            <p className="fmHome__empty">불러오는 중…</p>
          ) : teams.length === 0 ? (
            <p className="fmHome__empty">아직 속한 팀이 없어요. 동아리방에서 팀을 만들거나 들어가 보세요.</p>
          ) : (
            <div className="fmHome__teams">
              {teams.map((team) => (
                <TeamListCard
                  key={team._id}
                  team={team}
                  meta={`멤버 ${Array.isArray(team.members) ? team.members.length : 0}명`}
                  onClick={() => nav(`/formation/team/${team._id}`)}
                  ariaLabel={`${team.name} 대형 보기`}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
};

export default FormationHome;
