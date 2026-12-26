import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import ClubPageSkeleton from "../ClubPageSkeleton";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import {
  useInvalidateClubTeams,
  useTeamInviteCheckQuery,
  useTeamPracticesQuery,
  useTeamQuery,
} from "../../../queries/useClubQueries";
import { getMemberDisplayName, isDefaultComment, isTeamMember } from "./teamUtils";
import { toVisibleTeamColor } from "./teamColorPresets";
import {
  formatPracticeTimeShort,
  getUpcomingPractices,
} from "./teamCalendarUtils";
import "./Team.css";

const INVITE_PRACTICE_LIMIT = 5;
const INVITE_AVATAR_LIMIT = 5;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function formatInviteDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${m}/${d} (${WEEK[new Date(y, m - 1, d).getDay()]})`;
}

function getLeaderName(team) {
  if (!team?.leaderId) return null;
  const members = Array.isArray(team.members) ? team.members : [];
  const leader = members.find(
    (member) => String(member?._id ?? member) === String(team.leaderId),
  );
  return leader ? getMemberDisplayName(leader) : null;
}

const TeamJoin = () => {
  const { teamId, inviteCode } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const modal = useManchuiModal();
  const invalidateTeams = useInvalidateClubTeams(user?._id);

  const teamQuery = useTeamQuery(teamId);
  const team = teamQuery.data ?? null;
  const alreadyMember = isTeamMember(team, user?._id);
  const inviteQuery = useTeamInviteCheckQuery(teamId, inviteCode);
  /** 초대 값이 없는 예전 링크이거나, 곡장이 새 링크를 만들어 더는 쓸 수 없는 링크 */
  const inviteEnded = !inviteCode || inviteQuery.data === false;
  const loading =
    Boolean(teamId) &&
    (teamQuery.isPending || (Boolean(inviteCode) && !alreadyMember && inviteQuery.isPending));
  const [joining, setJoining] = useState(false);
  // 연습 목록은 못 불러와도 초대장은 보여준다
  const practicesQuery = useTeamPracticesQuery(teamId, { enabled: Boolean(team) });
  const practices = practicesQuery.data ?? [];

  const handleJoin = async () => {
    if (!user?._id || joining || !teamId) return;
    setJoining(true);
    try {
      const res = await apiClient.post(
        "/api/team/join",
        { teamId, inviteCode },
        { withCredentials: true },
      );
      await modal(res.data?.message ?? "가입되었습니다.");
      invalidateTeams();
      nav(`/club/team/${teamId}`, { replace: true });
    } catch (error) {
      // 화면을 연 사이 링크가 바뀌었으면 그 안내로 바꾼다
      if (error.response?.status === 403) void inviteQuery.refetch();
      await modal(error.response?.data?.message ?? "가입에 실패했습니다.");
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="teamPage teamPage--join">
        <ClubPageSkeleton variant="detail" />
      </div>
    );
  }

  if (!team || (inviteEnded && !alreadyMember)) {
    const loadFailed = teamQuery.isLoadingError;
    return (
      <div className="teamPage teamPage--join">
        <article className="invite">
          <p className="invite__eyebrow">팀 초대</p>
          <h1 className="invite__name invite__name--empty">
            {loadFailed ? "초대장을 불러오지 못했어요" : "초대 링크를 찾을 수 없어요"}
          </h1>
          {loadFailed ? null : (
            <p className="invite__comment">
              링크가 만료됐거나 팀이 삭제됐어요. 팀원에게 새 링크를 받아 주세요.
            </p>
          )}
          <div className="invite__actions">
            {loadFailed ? (
              <button
                type="button"
                className="invite__btn"
                onClick={() => void teamQuery.refetch()}
                disabled={teamQuery.isFetching}
              >
                {teamQuery.isFetching ? "불러오는 중…" : "다시 시도"}
              </button>
            ) : (
              <button
                type="button"
                className="invite__btn invite__btn--outline"
                onClick={() => nav("/club/team")}
              >
                팀 목록으로
              </button>
            )}
          </div>
        </article>
      </div>
    );
  }

  const members = Array.isArray(team.members) ? team.members : [];
  const accent = toVisibleTeamColor(team.teamColor);
  const leaderName = getLeaderName(team);
  const upcoming = getUpcomingPractices(practices, { limit: 0 });
  const shownPractices = upcoming.slice(0, INVITE_PRACTICE_LIMIT);
  const comment = isDefaultComment(team.comment) ? "" : team.comment;
  // 곡장을 맨 앞에
  const avatarMembers = [...members]
    .sort(
      (a, b) =>
        Number(String(b?._id ?? b) === String(team.leaderId)) -
        Number(String(a?._id ?? a) === String(team.leaderId)),
    )
    .slice(0, INVITE_AVATAR_LIMIT);

  return (
    <div className="teamPage teamPage--join">
      <article
        className="invite"
        style={{ "--team-accent": accent }}
        aria-labelledby="team-invite-title"
      >
        <p className="invite__eyebrow">
          <span className="invite__dot" aria-hidden />
          팀 초대
        </p>
        <h1 id="team-invite-title" className="invite__name">
          {team.name}
        </h1>

        <div className="invite__members">
          {avatarMembers.length > 0 ? (
            <span className="invite__avatars" aria-hidden>
              {avatarMembers.map((member, i) => (
                <span
                  key={String(member?._id ?? i)}
                  className={`invite__avatar ${
                    String(member?._id ?? member) === String(team.leaderId)
                      ? "invite__avatar--leader"
                      : ""
                  }`.trim()}
                >
                  {getMemberDisplayName(member).slice(0, 1)}
                </span>
              ))}
            </span>
          ) : null}
          <span className="invite__meta">
            멤버 {members.length}명{leaderName ? ` · 곡장 ${leaderName}` : ""}
          </span>
        </div>

        {comment ? <p className="invite__comment">{comment}</p> : null}

        <section className="invite__section" aria-labelledby="team-invite-practices">
          <h2 id="team-invite-practices" className="invite__label">
            다가오는 연습
          </h2>
          {shownPractices.length === 0 ? (
            <p className="invite__empty">
              {practicesQuery.isLoadingError
                ? "연습을 불러오지 못했어요."
                : "아직 잡힌 연습이 없어요."}
            </p>
          ) : (
            <ul className="invite__practices">
              {shownPractices.map((practice) => {
                const place = String(practice.place ?? "").trim();
                const hasPlace = place && place !== "미확정";
                return (
                  <li key={practice._id} className="invite__practice">
                    <span className="invite__practiceDate">
                      {formatInviteDate(practice.dateKey)}
                    </span>
                    <span className="invite__practiceTime">
                      {formatPracticeTimeShort(practice.time)}
                    </span>
                    <span
                      className={`invite__practicePlace ${hasPlace ? "" : "is-unset"}`.trim()}
                    >
                      {hasPlace ? place : "장소 미정"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {upcoming.length > shownPractices.length ? (
            <p className="invite__empty">외 {upcoming.length - shownPractices.length}개</p>
          ) : null}
        </section>

        <div className="invite__actions">
          {alreadyMember ? (
            <>
              <p className="invite__note">이미 이 팀 멤버예요.</p>
              <button
                type="button"
                className="invite__btn invite__btn--outline"
                onClick={() => nav(`/club/team/${teamId}`, { replace: true })}
              >
                팀으로 이동
              </button>
            </>
          ) : (
            <button
              type="button"
              className="invite__btn"
              onClick={() => void handleJoin()}
              disabled={joining}
            >
              {joining ? "가입 중…" : "팀 가입하기"}
            </button>
          )}
        </div>
      </article>
    </div>
  );
};

export default TeamJoin;
