import React from "react";
import "./TeamListCard.css";

/** 팀 목록 로딩 — 실제 타일(TeamListCard)과 같은 격자·높이·글자 자리 */
const TeamListSkeleton = ({ count = 4 }) => (
  <div className="teamPage__list teamPage__list--tiles" aria-hidden data-spot-wait>
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="teamTile teamTile--skeleton">
        <span className="teamTile__sk teamTile__sk--meta" />
        <span className="teamTile__sk teamTile__sk--name" />
      </div>
    ))}
  </div>
);

export default TeamListSkeleton;
