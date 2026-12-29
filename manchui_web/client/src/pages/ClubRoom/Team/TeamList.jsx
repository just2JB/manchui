import React from "react";
import { useNavigate } from "react-router-dom";
import { IoAdd, IoPlay } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import {
  isClubInitialLoading,
  useUserTeamsQuery,
  usePrefetchTeam,
} from "../../../queries/useClubQueries";
import TeamListCard from "./TeamListCard";
import TeamListEmpty from "./TeamListEmpty";
import TeamListSkeleton from "./TeamListSkeleton";
import TeamLoadError from "./TeamLoadError";
import { cardSpot } from "../helper/cardSpot";
import { isMainTeamLeader, isTeamLeader } from "./teamUtils";
import "./Team.css";

const TeamList = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const prefetchTeam = usePrefetchTeam();
  const userId = user?._id;

  const teamsQuery = useUserTeamsQuery(userId);
  const teams = teamsQuery.data?.teams ?? [];
  const activeTeamIds = teamsQuery.data?.activeTeamIds ?? [];
  const loading = isClubInitialLoading(teamsQuery);
  const empty = !loading && !teamsQuery.isLoadingError && teams.length === 0;
  const create = () => nav("/club/team/new");

  return (
    <div className="teamPage teamPage--list">
      <header className="teamPage__header clBesideSeat">
        <div className="teamPage__headerText">
          <h1 className="teamPage__title">팀</h1>
        </div>
        {empty ? null : (
          <button
            type="button"
            className="teamPage__headerAction"
            onClick={create}
            data-spot="team-new"
            disabled={loading}
            aria-busy={loading || undefined}
          >
            <IoAdd aria-hidden />
            만들기
          </button>
        )}
      </header>

      {loading ? (
        <TeamListSkeleton />
      ) : teamsQuery.isLoadingError ? (
        <TeamLoadError
          message="팀 목록을 불러오지 못했어요"
          onRetry={() => void teamsQuery.refetch()}
          retrying={teamsQuery.isFetching}
        />
      ) : empty ? (
        <TeamListEmpty onCreate={create} />
      ) : (
        <>
          <div className="teamPage__list teamPage__list--tiles">
            {teams.map((team) => {
              const id = String(team._id);
              const leads = isTeamLeader(team, userId);
              return (
                <div key={id} className="teamTileWrap">
                  <TeamListCard
                    team={team}
                    isLeader={leads}
                    isActive={activeTeamIds.includes(id)}
                    spot={`team-card ${leads ? "lead-card" : "member-card"} ${isMainTeamLeader(team, userId) ? "main-card " : ""}${cardSpot(id)}`}
                    onClick={() => nav(`/club/team/${team._id}`)}
                    onPrefetch={() => prefetchTeam(id)}
                  />
                  {/* 카드 안에 버튼을 넣을 수 없어서 겹쳐 둔다: 팀의 대형 목록(카드를 누르면 재생 모드)으로 */}
                  <button
                    type="button"
                    className="teamTile__formation"
                    onClick={() => nav(`/club/team/${team._id}?tab=formation`)}
                    onPointerEnter={() => prefetchTeam(id)}
                    aria-label={`${team.name ?? "팀"} 대형 재생`}
                  >
                    <IoPlay aria-hidden />
                    대형
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default TeamList;
