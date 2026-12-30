import React, { useCallback, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { IoSettingsOutline, IoShareOutline } from "react-icons/io5";
import { clubKeys } from "../../../queries/clubQueryKeys";
import {
  useTeamInviteCode,
  useTeamPollsQuery,
  useTeamPracticesQuery,
  useTeamQuery,
} from "../../../queries/useClubQueries";
import { useAuth } from "../../../context/AuthContext";
import ClubPageSkeleton from "../ClubPageSkeleton";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import TeamLoadError from "./TeamLoadError";
import TeamPracticeEditSheet from "./TeamPracticeEditSheet";
import TeamUpcomingPractice from "./TeamUpcomingPractice";
import TeamPollSection from "../Poll/TeamPollSection";
import {
  getMemberDisplayName,
  isDefaultComment,
  isTeamLeader,
  isTeamMember,
  shareTeamInvite,
} from "./teamUtils";
import { toVisibleTeamColor } from "./teamColorPresets";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import GumTabs from "../GumTabs";
import TeamFormationTab from "./Formation/TeamFormationTab";
import "./Team.css";

const MEMBER_AVATAR_COUNT = 6;

/** 팀 메인 상단 탭. 주소 ?tab= 으로 기억해서 대형 웹에서 돌아와도 그 탭이 열린다 */
const TEAM_TABS = [
  { key: "home", label: "연습" },
  { key: "formation", label: "대형" },
];

const TeamDetail = () => {
  const { teamId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const [editingPractice, setEditingPractice] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = TEAM_TABS.some((t) => t.key === requestedTab) ? requestedTab : "home";
  const selectTab = (key) =>
    setSearchParams(key === "home" ? {} : { tab: key }, { replace: true });

  // 팀 정보가 먼저 오면 바로 그리고, 연습·투표는 같이 받되 각자 도착하는 대로 채운다
  const teamQuery = useTeamQuery(teamId);
  const team = teamQuery.data ?? null;
  const practicesQuery = useTeamPracticesQuery(teamId, { enabled: Boolean(team) });
  const pollsQuery = useTeamPollsQuery(teamId, { enabled: Boolean(team) });
  const practices = practicesQuery.data ?? [];
  const polls = pollsQuery.data ?? [];
  const loading = teamQuery.isPending;
  const isMember = isTeamMember(team, user?._id);
  const { getInviteCode } = useTeamInviteCode(teamId, { enabled: isMember });

  const handlePollChanged = useCallback(
    (nextPoll) => {
      queryClient.setQueryData(clubKeys.teamPolls(teamId), (prev = []) =>
        prev.map((item) => (item._id === nextPoll._id ? nextPoll : item)),
      );
    },
    [queryClient, teamId],
  );

  const handlePollDeleted = useCallback(
    (pollId) => {
      queryClient.setQueryData(clubKeys.teamPolls(teamId), (prev = []) =>
        prev.filter((item) => item._id !== pollId),
      );
    },
    [queryClient, teamId],
  );

  const handlePracticeClick = useCallback((practice) => {
    if (!practice) return;
    setEditingPractice(practice);
  }, []);

  const handlePracticeSaved = useCallback(
    (updatedPractice) => {
      if (!updatedPractice?._id) return;
      queryClient.setQueryData(clubKeys.teamPractices(teamId), (prev = []) =>
        prev.map((item) =>
          String(item._id) === String(updatedPractice._id)
            ? { ...item, ...updatedPractice }
            : item,
        ),
      );
    },
    [queryClient, teamId],
  );

  const handlePracticeConflict = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: clubKeys.teamPractices(teamId) });
  }, [queryClient, teamId]);

  const handlePracticeDeleted = useCallback(
    (practiceId) => {
      if (!practiceId) return;
      queryClient.setQueryData(clubKeys.teamPractices(teamId), (prev = []) =>
        prev.filter((item) => String(item._id) !== String(practiceId)),
      );
    },
    [queryClient, teamId],
  );

  if (loading) {
    return (
      <div className="teamPage teamPage--detail">
        <button type="button" className="teamPage__back" onClick={() => nav("/club/team")}>
          ← 팀 목록
        </button>
        <ClubPageSkeleton variant="detail" />
      </div>
    );
  }

  if (!team) {
    return (
      <div className="teamPage teamPage--detail">
        <button
          type="button"
          className="teamPage__back"
          onClick={() => nav("/club/team")}
        >
          ← 팀 목록
        </button>
        {teamQuery.isLoadingError ? (
          <TeamLoadError
            message="팀을 불러오지 못했어요"
            onRetry={() => void teamQuery.refetch()}
            retrying={teamQuery.isFetching}
          />
        ) : (
          <p className="teamPage__intro">팀을 찾을 수 없습니다.</p>
        )}
      </div>
    );
  }

  const members = Array.isArray(team.members) ? team.members : [];
  const isLeader = isTeamLeader(team, user?._id);
  const accent = toVisibleTeamColor(team.teamColor);
  const comment = isDefaultComment(team.comment)
    ? "아직 팀 소개가 없습니다."
    : team.comment;

  return (
    <div
      className="teamPage teamPage--detail"
      style={{ "--team-accent": accent }}
    >
      <button
        type="button"
        className="teamPage__back"
        onClick={() => nav("/club/team")}
      >
        ← 팀 목록
      </button>

      {/* 상단: 팀 이름 · 공유/설정 아이콘, 아래에 멤버 얼굴(이니셜) */}
      <header className="teamHead">
        <div className="teamHead__row">
          <h1 className="teamHead__name">
            <span className="teamHead__dot" aria-hidden="true" />
            {team.name}
          </h1>
          <GumTabs
            className="teamTabs"
            role="tablist"
            aria-label="팀 메뉴"
            active={TEAM_TABS.findIndex((tab) => tab.key === activeTab)}
          >
            {TEAM_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`team-tab-${tab.key}`}
                aria-selected={activeTab === tab.key}
                aria-controls={`team-panel-${tab.key}`}
                className={`teamTabs__tab${activeTab === tab.key ? " teamTabs__tab--active" : ""}`}
                data-spot={tab.key === "formation" ? "formation-tab" : activeTab === "home" ? undefined : "practice-tab"}
                onClick={() => selectTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </GumTabs>
          <div className="teamHead__actions">
            {isMember ? (
              <button
                type="button"
                className="teamHead__settings"
                data-spot="invite"
                onClick={() => void shareTeamInvite(team.name, teamId, getInviteCode, modal)}
                aria-label="팀 초대 링크 공유"
                title="초대 링크 공유"
              >
                <IoShareOutline aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              className="teamHead__settings"
              data-spot="team-gear"
              onClick={() => nav(`/club/team/${teamId}/settings`)}
              aria-label="팀 설정"
              title="팀 설정"
            >
              <IoSettingsOutline aria-hidden />
            </button>
          </div>
        </div>
        <button
          type="button"
          className="teamHead__members"
          onClick={() => nav(`/club/team/${teamId}/settings`)}
          aria-label={`멤버 ${members.length}명 보기`}
        >
          <span className="teamHead__avatars" aria-hidden="true">
            {members.slice(0, MEMBER_AVATAR_COUNT).map((member) => (
              <span key={String(member?._id ?? member)} className="teamHead__avatar">
                <UserAvatar
                  user={{ ...member, username: getMemberDisplayName(member) }}
                  size={30}
                  className="teamHead__avatarImg"
                />
              </span>
            ))}
            {members.length > MEMBER_AVATAR_COUNT ? (
              <span className="teamHead__avatar teamHead__avatar--more">
                +{members.length - MEMBER_AVATAR_COUNT}
              </span>
            ) : null}
          </span>
        </button>
      </header>

      {activeTab === "formation" ? (
        <div
          id="team-panel-formation"
          role="tabpanel"
          aria-labelledby="team-tab-formation"
          className="teamTabPanel"
        >
          <TeamFormationTab teamId={teamId} members={members} />
        </div>
      ) : (
        <div
          id="team-panel-home"
          role="tabpanel"
          aria-labelledby="team-tab-home"
          className="teamTabPanel"
        >
          <TeamUpcomingPractice
            teamId={teamId}
            teamName={team.name}
            practices={practices}
            loading={practicesQuery.isPending}
            loadFailed={practicesQuery.isLoadingError}
            onRetry={() => void practicesQuery.refetch()}
            members={members}
            isLeader={isLeader}
            onPracticeClick={isLeader ? handlePracticeClick : undefined}
            onAddPractice={
              isLeader
                ? () => nav(`/club/team/${teamId}/practice/new`)
                : undefined
            }
          />

          <TeamPracticeEditSheet
            open={Boolean(editingPractice)}
            practice={editingPractice}
            accentColor={accent}
            teamMembers={members}
            onClose={() => setEditingPractice(null)}
            onSaved={handlePracticeSaved}
            onDeleted={handlePracticeDeleted}
            onConflict={handlePracticeConflict}
          />

          <TeamPollSection
            team={team}
            teamId={teamId}
            polls={polls}
            loading={pollsQuery.isPending}
            loadFailed={pollsQuery.isLoadingError}
            onRetry={() => void pollsQuery.refetch()}
            isLeader={isLeader}
            currentUserId={user?._id}
            getInviteCode={isMember ? getInviteCode : undefined}
            onPollChanged={handlePollChanged}
            onPollDeleted={handlePollDeleted}
          />

          <section className="teamDetailBlock" aria-labelledby="team-intro-title">
            <h2 id="team-intro-title" className="teamDetailBlock__title">
              팀 소개
            </h2>
            <p className="teamDetailBlock__body">{comment}</p>
          </section>
        </div>
      )}
    </div>
  );
};

export default TeamDetail;
