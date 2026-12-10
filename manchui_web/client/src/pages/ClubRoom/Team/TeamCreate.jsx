import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { useInvalidateClubTeams } from "../../../queries/useClubQueries";
import { DEFAULT_TEAM_COLOR, toVisibleTeamColor } from "./teamColorPresets";
import TeamColorPicker from "./TeamColorPicker";
import TeamPreviewCard from "./TeamPreviewCard";
import "./Team.css";

const TeamCreate = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const modal = useManchuiModal();
  const invalidateTeams = useInvalidateClubTeams(user?._id);

  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [teamColor, setTeamColor] = useState(DEFAULT_TEAM_COLOR);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = name.trim().length > 0 && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit || !user?._id) return;

    setSubmitting(true);
    try {
      const res = await apiClient.post(
        "/api/team/create",
        {
          name: name.trim(),
          comment: comment.trim() || "작성해 주세요.",
          userId: user._id,
          teamColor,
        },
        { withCredentials: true },
      );
      // 완료 알림 창 없이 바로 새 팀으로
      invalidateTeams();
      const teamId = res.data?.team?._id;
      if (teamId) {
        nav(`/club/team/${teamId}`, { replace: true });
      } else {
        nav("/club/team", { replace: true });
      }
    } catch (error) {
      await modal(
        error.response?.data?.message ?? "팀 생성에 실패했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const visibleColor = toVisibleTeamColor(teamColor);

  return (
    <div className="teamPage teamPage--create" style={{ "--team-accent": visibleColor }}>
      <button
        type="button"
        className="teamPage__back"
        onClick={() => nav("/club/team")}
      >
        ← 팀 목록
      </button>

      <header className="teamCreate__head">
        <h1 className="teamPage__title">팀 만들기</h1>
        <p className="teamCreate__sub">만든 사람이 곡장이 돼요</p>
      </header>

      {/* 입력하는 대로 바뀌는 미리보기 */}
      <TeamPreviewCard name={name} comment={comment} />

      <form className="teamCreate__form" onSubmit={handleSubmit}>
        <div className="teamSettings__field">
          <label className="teamSettings__label" htmlFor="team-name">
            팀 이름
          </label>
          <input
            id="team-name"
            className="teamForm__input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 만취 A팀"
            maxLength={40}
            autoComplete="off"
            autoFocus
            required
          />
          <span className="teamCreate__counter">{name.length}/40</span>
        </div>

        <div className="teamSettings__field">
          <label className="teamSettings__label" htmlFor="team-comment">
            팀 소개 <span className="teamCreate__optional">선택</span>
          </label>
          <textarea
            id="team-comment"
            className="teamForm__textarea"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="어떤 곡을 하는 팀인지 간단히 적어 주세요."
            maxLength={200}
          />
          <span className="teamCreate__counter">{comment.length}/200</span>
        </div>

        <div className="teamSettings__field">
          <span className="teamSettings__label">팀 색상</span>
          <TeamColorPicker value={teamColor} onChange={setTeamColor} />
        </div>

        <button type="submit" className="teamCreate__submit" disabled={!canSubmit}>
          {submitting ? "만드는 중…" : "팀 만들기"}
        </button>
      </form>
    </div>
  );
};

export default TeamCreate;
