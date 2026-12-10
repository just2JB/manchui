import React from "react";

/** 팀 목록에서 보일 모습 미리보기: 입력하는 대로 이름 · 소개 · 색이 바뀐다 (색은 --team-accent) */
const TeamPreviewCard = ({ name, comment, memberCount = 1 }) => {
  const shownName = name.trim() || "팀 이름";
  const shownComment = comment.trim() || "팀 소개가 여기에 보여요";
  return (
    <div className="teamCreate__preview" aria-hidden="true">
      <span className="teamCreate__previewMark" />
      <div className="teamCreate__previewText">
        <strong className={name.trim() ? "" : "teamCreate__previewPlaceholder"}>{shownName}</strong>
        <small className={comment.trim() ? "" : "teamCreate__previewPlaceholder"}>{shownComment}</small>
      </div>
      <span className="teamCreate__previewMeta">멤버 {memberCount}명</span>
    </div>
  );
};

export default TeamPreviewCard;
