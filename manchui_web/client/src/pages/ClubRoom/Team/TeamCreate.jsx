import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IoArrowBack } from "react-icons/io5";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { useInvalidateClubTeams } from "../../../queries/useClubQueries";
import { DEFAULT_TEAM_COLOR, toVisibleTeamColor } from "./teamColorPresets";
import TeamColorPicker from "./TeamColorPicker";
import TeamListCard from "./TeamListCard";
import TeamIdentityCard from "./TeamIdentityCard";
import "./Team.css";
import "./TeamEditor.css";

/** 팀 만들기: 카드 안에서 바로 이름 · 소개를 쓰고, 아래에서 색을 고른다 */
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
        { name: name.trim(), comment: comment.trim() || "작성해 주세요.", userId: user._id, teamColor },
        { withCredentials: true },
      );
      // 완료 알림 창 없이 바로 새 팀으로
      invalidateTeams();
      const teamId = res.data?.team?._id;
      nav(teamId ? `/club/team/${teamId}` : "/club/team", { replace: true });
    } catch (error) {
      await modal(error.response?.data?.message ?? "팀 생성에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="tEd" style={{ "--team-accent": toVisibleTeamColor(teamColor) }}>
      <header className="tEd__top">
        <button type="button" className="tEd__back" onClick={() => nav("/club/team")} aria-label="팀 목록으로">
          <IoArrowBack aria-hidden />
        </button>
        <div className="tEd__heading">
          <h1 className="tEd__title">새 팀</h1>
        </div>
      </header>

      <form className="tEd__form" data-spot-form onSubmit={handleSubmit}>
        <div className="tEd__tile">
          <div className="tEd__tileCard" inert aria-hidden="true">
            <TeamListCard team={{ name: name.trim() || "새 팀", teamColor }} meta="멤버 1명 · 곡장" />
          </div>
        </div>

        <TeamIdentityCard
          name={name}
          comment={comment}
          band={false}
          editable
          autoFocus
          spot="team-name"
          onName={setName}
          onComment={setComment}
        />

        <section className="tEd__block" aria-labelledby="team-create-color">
          <h2 id="team-create-color" className="tEd__blockTitle">
            팀 색
          </h2>
          <TeamColorPicker value={teamColor} onChange={setTeamColor} />
        </section>

        <div className="tEd__dock tEd__dock--flow">
          <button type="submit" className="tEd__primary" data-spot={canSubmit ? "team-make" : undefined} disabled={!canSubmit}>
            {submitting ? "만드는 중…" : name.trim() ? `'${name.trim()}' 만들기` : "팀 이름을 써 주세요"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TeamCreate;
