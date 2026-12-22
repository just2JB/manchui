import React from "react";
import { useNavigate } from "react-router-dom";
import { IoAdd, IoPeopleOutline, IoPlay } from "react-icons/io5";
import { useAuth } from "../../../context/AuthContext";
import {
  isClubInitialLoading,
  useUserTeamsQuery,
  usePrefetchTeam,
} from "../../../queries/useClubQueries";
import TeamListCard from "./TeamListCard";
import TeamListSkeleton from "./TeamListSkeleton";
import TeamLoadError from "./TeamLoadError";
import { isTeamLeader } from "./teamUtils";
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


  return (
    <div className="teamPage teamPage--list">
      <header className="teamPage__header">
        <div className="teamPage__headerText">
          <h1 className="teamPage__title">팀</h1>
        </div>
        <button
          type="button"
          className="teamPage__headerAction"
          onClick={() => nav("/club/team/new")}
          disabled={loading}
          aria-busy={loading || undefined}
        >
          <IoAdd aria-hidden />
          만들기
        </button>
      </header>

      {loading ? (
        <TeamListSkeleton />
      ) : teamsQuery.isLoadingError ? (
        <TeamLoadError
          message="팀 목록을 불러오지 못했어요"
          onRetry={() => void teamsQuery.refetch()}
          retrying={teamsQuery.isFetching}
        />
      ) : teams.length === 0 ? (
        <div className="teamPage__empty">
          <span className="teamPage__emptyIconWrap" aria-hidden>
            <IoPeopleOutline className="teamPage__emptyIcon" />
          </span>
          <p className="teamPage__emptyTitle">아직 가입한 팀이 없어요</p>
          <p className="teamPage__emptyDesc">
            팀을 만들면 멤버와 함께
            <br />
            연습 일정을 쉽게 맞출 수 있어요.
          </p>
          <button
            type="button"
            className="teamPage__emptyBtn"
            onClick={() => nav("/club/team/new")}
          >
            <IoAdd aria-hidden />팀 만들기
          </button>
        </div>
      ) : (
        <>
          <div className="teamPage__list teamPage__list--tiles">
            {teams.map((team) => {
              const id = String(team._id);
              return (
                <div key={id} className="teamTileWrap">
                  <TeamListCard
                    team={team}
                    isLeader={isTeamLeader(team, user?._id)}
                    isActive={activeTeamIds.includes(id)}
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
