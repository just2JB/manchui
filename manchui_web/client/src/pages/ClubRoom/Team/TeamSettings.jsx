import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IoArrowBack, IoEllipsisHorizontal } from "react-icons/io5";
import UserAvatar from "../../../components/UserAvatar/UserAvatar";
import { useNavigate, useParams } from "react-router-dom";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import ClubPageSkeleton from "../ClubPageSkeleton";
import GumTabs from "../GumTabs";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { popJelly } from "../../../utils/jelly";
import { clubKeys } from "../../../queries/clubQueryKeys";
import {
  useInvalidateClubTeams,
  useRenewTeamInvite,
  useTeamInviteCode,
  useTeamQuery,
} from "../../../queries/useClubQueries";
import {
  getMemberDisplayName,
  isCoTeamLeader,
  isDefaultComment,
  isMainTeamLeader,
  isTeamLeader,
  isTeamMember,
  shareTeamInvite,
} from "./teamUtils";
import { toVisibleTeamColor } from "./teamColorPresets";
import TeamColorPicker from "./TeamColorPicker";
import TeamListCard from "./TeamListCard";
import TeamIdentityCard from "./TeamIdentityCard";
import TeamLoadError from "./TeamLoadError";
import { updateFormationEditPolicy } from "../../../api/choreographyApi";
import "./Team.css";
import "./TeamEditor.css";

const FORMATION_POLICIES = [
  { value: "leaders", label: "곡장·부곡장만", desc: "팀원은 대형을 보기만 해요" },
  { value: "members", label: "팀원 모두", desc: "팀원 누구나 대형을 만들고 고칠 수 있어요" },
];

const TeamSettings = () => {
  const { teamId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const modal = useManchuiModal();
  const invalidateTeams = useInvalidateClubTeams(user?._id);

  const queryClient = useQueryClient();
  const teamQuery = useTeamQuery(teamId);
  const fetchedTeam = teamQuery.data ?? null;
  const forbidden = Boolean(fetchedTeam) && !isTeamMember(fetchedTeam, user?._id);
  const team = forbidden ? null : fetchedTeam;
  const loading = Boolean(teamId) && teamQuery.isPending;
  const notFound = !teamId || (teamQuery.isSuccess && !fetchedTeam);

  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [teamColor, setTeamColor] = useState("");
  const [savingInfo, setSavingInfo] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false); // '저장했어요' 잠깐 표시
  const [openMemberId, setOpenMemberId] = useState(null);
  const memberMenuRef = useRef(null);
  // 멤버 메뉴: 바깥을 누르거나 Esc 면 닫는다
  useEffect(() => {
    if (!openMemberId) return undefined;
    const onDown = (e) => {
      if (!memberMenuRef.current?.contains(e.target)) setOpenMemberId(null);
    };
    const onKey = (e) => e.key === "Escape" && setOpenMemberId(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMemberId]);
  const [removingMemberId, setRemovingMemberId] = useState(null);
  const [transferringMemberId, setTransferringMemberId] = useState(null);
  const [coLeaderMemberId, setCoLeaderMemberId] = useState(null);
  const [deletingTeam, setDeletingTeam] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // 서버 값이 실제로 바뀔 때만 입력칸을 다시 채운다 (뒤에서 새로 받아도 쓰던 글은 그대로)
  const teamFormKey = team
    ? [team._id, team.name, team.comment, team.teamColor].join("|")
    : "";
  const [syncedFormKey, setSyncedFormKey] = useState("");
  if (team && teamFormKey !== syncedFormKey) {
    setSyncedFormKey(teamFormKey);
    setName(team.name ?? "");
    setTeamColor(team.teamColor || "#E87070");
    setComment(isDefaultComment(team.comment) ? "" : String(team.comment));
  }

  const loadTeam = useCallback(
    () => queryClient.invalidateQueries({ queryKey: clubKeys.team(teamId) }),
    [queryClient, teamId],
  );

  const leader = isTeamLeader(team, user?._id);
  const { getInviteCode } = useTeamInviteCode(teamId, { enabled: leader });
  const renewInvite = useRenewTeamInvite(teamId);
  const mainLeader = isMainTeamLeader(team, user?._id);
  const accent = toVisibleTeamColor(team?.teamColor);
  const members = Array.isArray(team?.members) ? team.members : [];

  const savedComment = isDefaultComment(team?.comment)
    ? ""
    : String(team?.comment ?? "");
  const infoChanged =
    Boolean(team) &&
    (name.trim() !== (team.name ?? "") ||
      comment.trim() !== savedComment.trim() ||
      teamColor !== (team.teamColor || "#E87070"));

  const resetInfo = () => {
    setName(team.name ?? "");
    setTeamColor(team.teamColor || "#E87070");
    setComment(savedComment);
  };

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || savingInfo || !leader || !infoChanged) return;
    setSavingInfo(true);
    try {
      await apiClient.post(
        "/api/team/edit",
        {
          teamId,
          name: trimmed,
          comment: comment.trim() || "작성해 주세요.",
          teamColor,
        },
        { withCredentials: true },
      );
      invalidateTeams();
      await loadTeam();
      // 완료 알림 창 대신 저장 줄에 잠깐 표시
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch (error) {
      await modal(error.response?.data?.message ?? "팀 정보 저장에 실패했습니다.");
    } finally {
      setSavingInfo(false);
    }
  };

  const formationPolicy = team?.formationEditPolicy === "members" ? "members" : "leaders";
  const handlePolicyChange = async (policy) => {
    if (!leader || savingPolicy || policy === formationPolicy) return;
    setSavingPolicy(true);
    try {
      await updateFormationEditPolicy(teamId, policy);
      await loadTeam();
      void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
    } catch (error) {
      await modal(error.response?.data?.message ?? "설정을 저장하지 못했어요.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleSetCoLeader = async (member, appoint) => {
    const memberId = member?._id ?? member;
    const label = getMemberDisplayName(member);
    const message = appoint
      ? `${label}님을 부곡장으로 임명할까요? 곡장과 동일한 팀 관리 권한이 부여됩니다.`
      : `${label}님의 부곡장 권한을 해임할까요?`;

    if (!(await modal(message, "confirm"))) return;

    setCoLeaderMemberId(String(memberId));
    try {
      await apiClient.post(
        "/api/team/set-co-leader",
        { teamId, actorId: user._id, memberId, appoint },
        { withCredentials: true },
      );
      await modal(appoint ? "부곡장으로 임명했습니다." : "부곡장을 해임했습니다.");
      invalidateTeams();
      await loadTeam();
    } catch (error) {
      await modal(
        error.response?.data?.message ?? "부곡장 설정에 실패했습니다.",
      );
    } finally {
      setCoLeaderMemberId(null);
    }
  };

  const handleTransferLeader = async (member) => {
    const memberId = member?._id ?? member;
    const label = getMemberDisplayName(member);
    if (
      !(await modal(
        `${label}님에게 곡장을 위임할까요? 위임 후에는 곡장 권한이 사라집니다.`,
        "confirm",
      ))
    ) {
      return;
    }
    setTransferringMemberId(String(memberId));
    try {
      await apiClient.post(
        "/api/team/change-leader",
        { teamId, leaderId: user._id, userId: memberId },
        { withCredentials: true },
      );
      await modal("곡장이 위임되었습니다.");
      invalidateTeams();
      await loadTeam();
    } catch (error) {
      await modal(error.response?.data?.message ?? "곡장 위임에 실패했습니다.");
    } finally {
      setTransferringMemberId(null);
    }
  };

  const handleRenewInvite = async () => {
    if (
      !(await modal(
        "초대 링크를 새로 만들까요?\n지금까지 보낸 초대 링크와 일정 종합 링크로는 팀에 들어올 수 없게 돼요.",
        "confirm",
      ))
    ) {
      return;
    }
    try {
      await renewInvite.mutateAsync();
      await modal("새 초대 링크를 만들었어요.");
    } catch (error) {
      await modal(error.response?.data?.message ?? "초대 링크를 새로 만들지 못했어요.");
    }
  };

  const handleRemoveMember = async (member) => {
    const memberId = member?._id ?? member;
    const label = getMemberDisplayName(member);
    if (!(await modal(`${label}님을 팀에서 내보낼까요?\n지금까지 보낸 초대 링크도 쓸 수 없게 돼요.`, "confirm"))) {
      return;
    }
    setRemovingMemberId(String(memberId));
    try {
      await apiClient.post(
        "/api/team/remove-member",
        { teamId, leaderId: user._id, memberId },
        { withCredentials: true },
      );
      await modal("멤버를 내보냈습니다.");
      invalidateTeams();
      await loadTeam();
    } catch (error) {
      await modal(
        error.response?.data?.message ?? "멤버 내보내기에 실패했습니다.",
      );
    } finally {
      setRemovingMemberId(null);
    }
  };

  const handleDeleteTeam = async () => {
    if (
      !(await modal(
        "팀을 삭제하면 팀과 연습 일정이 사라지고 복구할 수 없어요. (연습실 사용 기록만 동아리 결산용으로 남아요) 정말 삭제할까요?",
        "confirm",
      ))
    ) {
      return;
    }
    setDeletingTeam(true);
    try {
      await apiClient.delete(`/api/team/${teamId}`, { withCredentials: true });
      await modal("팀이 삭제되었습니다.");
      invalidateTeams();
      nav("/club/team", { replace: true });
    } catch (error) {
      await modal(error.response?.data?.message ?? "팀 삭제에 실패했습니다.");
    } finally {
      setDeletingTeam(false);
    }
  };

  const handleQuit = async () => {
    const quitText =
      members.length <= 1
        ? "팀에서 나갈까요?\n마지막 팀원이라 팀도 지워져요."
        : mainLeader
          ? "팀에서 나갈까요?\n곡장은 부곡장(없으면 먼저 들어온 팀원)에게 넘어가요."
          : "팀에서 나갈까요?";
    if (!(await modal(quitText, "confirm"))) return;
    setQuitting(true);
    try {
      const res = await apiClient.post(
        "/api/team/quit",
        { teamId, userId: user._id },
        { withCredentials: true },
      );
      await modal(res.data?.message ?? "팀에서 나왔어요.");
      invalidateTeams();
      nav("/club/team", { replace: true });
    } catch (error) {
      await modal(error.response?.data?.message ?? "탈퇴에 실패했습니다.");
    } finally {
      setQuitting(false);
    }
  };

  if (loading) {
    return (
      <div className="teamPage teamPage--settings">
        <button type="button" className="teamPage__back" onClick={() => nav(`/club/team/${teamId}`)}>
          ← 팀으로
        </button>
        <ClubPageSkeleton variant="form" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="teamPage teamPage--settings">
        <button
          type="button"
          className="teamPage__back"
          onClick={() => nav("/club/team")}
        >
          ← 팀 목록
        </button>
        <p className="teamPage__intro">팀을 찾을 수 없습니다.</p>
      </div>
    );
  }

  if (forbidden || !team) {
    return (
      <div className="teamPage teamPage--settings">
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
          <p className="teamPage__intro">이 팀의 설정에 접근할 수 없습니다.</p>
        )}
      </div>
    );
  }

  const roleLabel = mainLeader ? "곡장" : leader ? "부곡장" : "멤버";
  const memberBusy = Boolean(removingMemberId || transferringMemberId || coLeaderMemberId);
  // 저장 전에도 고른 팀 색을 미리 보여준다
  const previewAccent = leader ? toVisibleTeamColor(teamColor) : accent;
  const savedName = team.name ?? "";

  return (
    <div className="tEd" style={{ "--team-accent": previewAccent }}>
      <header className="tEd__top">
        <button type="button" className="tEd__back" data-spot="team-back" onClick={() => nav(`/club/team/${teamId}`)} aria-label="팀으로">
          <IoArrowBack aria-hidden />
        </button>
        <div className="tEd__heading">
          <h1 className="tEd__title">팀 설정</h1>
          <p className="tEd__sub">
            <span className="tEd__role">{roleLabel}</span>
          </p>
        </div>
      </header>

      <div className="tEd__tile">
        <div className="tEd__tileCard" inert aria-hidden="true">
          <TeamListCard
            team={{ name: (leader ? name.trim() : savedName) || "팀", teamColor: leader ? teamColor : team.teamColor }}
            meta={`멤버 ${members.length}명 · ${roleLabel}`}
          />
        </div>
      </div>

      {leader ? (
        <form className="tEd__form" data-spot-form onSubmit={handleSaveInfo}>
          <TeamIdentityCard
            name={name}
            comment={comment}
            memberCount={members.length}
            band={false}
            editable
            spot="team-edit"
            onName={setName}
            onComment={setComment}
          />
          <section className="tEd__block" aria-labelledby="team-settings-color">
            <h2 id="team-settings-color" className="tEd__blockTitle">
              팀 색
            </h2>
            <TeamColorPicker value={teamColor} onChange={setTeamColor} spot="team-color" />
          </section>
          {/* 바꾼 게 있을 때만 아래에 붙는 저장 줄 */}
          {infoChanged || savingInfo || savedNotice ? (
            <div className="tEd__dock" data-spot-bar>
              <div className="tEd__saveBar" role="status">
                <span className="tEd__saveText">
                  {savedNotice && !infoChanged ? "저장했어요" : "바꾼 내용이 있어요"}
                </span>
                {infoChanged ? (
                  <>
                    <button type="button" className="tEd__ghost" onClick={resetInfo} disabled={savingInfo}>
                      되돌리기
                    </button>
                    <button type="submit" className="tEd__primary tEd__primary--small" disabled={!name.trim() || savingInfo}>
                      {savingInfo ? "저장 중…" : "저장"}
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </form>
      ) : (
        <TeamIdentityCard name={savedName} comment={savedComment} memberCount={members.length} band={false} />
      )}

      <section className="tEd__block" aria-labelledby="team-settings-members" data-spot="members">
        <h2 id="team-settings-members" className="tEd__blockTitle">
          멤버 <span className="tEd__blockCount">{members.length}</span>
        </h2>
        <ul className="tMem">
          {members.map((member) => {
            const memberId = String(member?._id ?? member);
            const displayName = getMemberDisplayName(member);
            const isLeaderMember = String(team.leaderId) === memberId;
            const isCoLeaderMember = isCoTeamLeader(team, memberId);
            const isMe = String(user?._id) === memberId;
            const canManageCoLeader = mainLeader && !isLeaderMember;
            const canTransfer = mainLeader && !isLeaderMember;
            const canRemove = leader && !isLeaderMember && (mainLeader || !isCoLeaderMember);
            const hasActions = canManageCoLeader || canTransfer || canRemove;
            const isOpen = openMemberId === memberId;
            const isBusy =
              removingMemberId === memberId || transferringMemberId === memberId || coLeaderMemberId === memberId;
            const runAction = (action) => {
              setOpenMemberId(null);
              void action();
            };
            return (
              <li key={memberId} className={`tMem__row${isOpen ? " tMem__row--open" : ""}`}>
                <UserAvatar user={{ ...member, username: displayName }} size={36} className="tMem__avatar" />
                <span className="tMem__name">
                  {displayName}
                  {isMe ? <span className="tMem__me">나</span> : null}
                </span>
                {isLeaderMember ? <span className="tMem__role tMem__role--leader">곡장</span> : null}
                {isCoLeaderMember ? <span className="tMem__role">부곡장</span> : null}
                {hasActions ? (
                  <div className="tMem__more" ref={isOpen ? memberMenuRef : null}>
                    <button
                      type="button"
                      className="tMem__moreBtn"
                      data-spot="member-more"
                      onClick={() => setOpenMemberId((prev) => (prev === memberId ? null : memberId))}
                      aria-expanded={isOpen}
                      aria-haspopup="menu"
                      aria-label={`${displayName} 관리`}
                      disabled={memberBusy}
                    >
                      {isBusy ? "…" : <IoEllipsisHorizontal aria-hidden />}
                    </button>
                    {isOpen ? (
                      <div ref={popJelly} className="tMem__menu" role="menu">
                        {canManageCoLeader ? (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => runAction(() => handleSetCoLeader(member, !isCoLeaderMember))}
                          >
                            {isCoLeaderMember ? "부곡장 해임" : "부곡장 임명"}
                          </button>
                        ) : null}
                        {canTransfer ? (
                          <button type="button" role="menuitem" onClick={() => runAction(() => handleTransferLeader(member))}>
                            곡장 위임
                          </button>
                        ) : null}
                        {canRemove ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="tMem__danger"
                            onClick={() => runAction(() => handleRemoveMember(member))}
                          >
                            내보내기
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {leader ? (
        <section className="tEd__block tEd__block--row" aria-labelledby="team-settings-invite">
          <h2 id="team-settings-invite" className="tEd__blockTitle">
            초대 링크
          </h2>
          <div className="tEd__rowActions">
            <button
              type="button"
              className="tEd__ghost"
              data-spot="invite-renew"
              onClick={() => void handleRenewInvite()}
              disabled={renewInvite.isPending}
            >
              {renewInvite.isPending ? "만드는 중…" : "새로 만들기"}
            </button>
            <button
              type="button"
              className="tEd__soft"
              data-spot="invite"
              onClick={() => void shareTeamInvite(savedName, teamId, getInviteCode, modal)}
              disabled={renewInvite.isPending}
            >
              공유
            </button>
          </div>
        </section>
      ) : null}

      {leader ? (
        <section className="tEd__block" aria-labelledby="team-settings-formation" data-spot="formation-policy">
          <h2 id="team-settings-formation" className="tEd__blockTitle">
            대형 편집
          </h2>
          <GumTabs
            className="tSeg"
            role="radiogroup"
            aria-label="대형 편집 권한"
            active={FORMATION_POLICIES.findIndex((option) => option.value === formationPolicy)}
          >
            {FORMATION_POLICIES.map((option) => {
              const active = formationPolicy === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`tSeg__opt${active ? " tSeg__opt--on" : ""}`}
                  disabled={savingPolicy}
                  onClick={() => void handlePolicyChange(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </GumTabs>
        </section>
      ) : null}

      {mainLeader ? (
        <section className="tEd__block tEd__block--danger">
          <h2 className="tEd__blockTitle">팀 삭제</h2>
          <button type="button" className="tEd__dangerBtn" data-spot="team-delete" onClick={() => void handleDeleteTeam()} disabled={deletingTeam}>
            {deletingTeam ? "삭제 중…" : "팀 삭제"}
          </button>
        </section>
      ) : !leader ? (
        <section className="tEd__block tEd__block--danger">
          <h2 className="tEd__blockTitle">팀 나가기</h2>
          <button type="button" className="tEd__dangerBtn" data-spot="team-quit" onClick={() => void handleQuit()} disabled={quitting}>
            {quitting ? "처리 중…" : "나가기"}
          </button>
        </section>
      ) : null}
    </div>
  );
};

export default TeamSettings;
