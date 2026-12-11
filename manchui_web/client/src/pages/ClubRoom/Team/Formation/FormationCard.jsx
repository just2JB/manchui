import React from "react";
import { IoEllipsisHorizontal, IoPlay } from "react-icons/io5";

function timeAgo(value) {
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return new Date(t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 첫 대형 미리보기: 무대 판 위에 점만 (그림 한 장, 움직임 없음) */
const StagePreview = ({ preview }) => {
  if (!preview) return <span className="fmCard__stage fmCard__stage--empty" aria-hidden="true" />;
  const { w, h, dots } = preview;
  const r = Math.max(0.18, Math.min(w, h) * 0.045);
  return (
    <svg className="fmCard__stage" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect className="fmCard__floor" x="0" y="0" width={w} height={h} rx={Math.min(w, h) * 0.04} />
      <line className="fmCard__center" x1={w / 2} y1="0" x2={w / 2} y2={h} />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={r} fill={d.c || "currentColor"} />
      ))}
    </svg>
  );
};

/**
 * 대형 카드 하나: 첫 대형 미리보기 · 이름 · 인원/대형 수 · (팀 이름)
 * liProps: 꾹 누르기 · 우클릭 같은 li 이벤트, onPlay: 재생 모드로 바로 (선택)
 */
const FormationCard = ({ item, team = null, tag = null, onOpen, onPlay, onMenu, busy = false, liProps }) => (
  <li className="fmCard" {...liProps}>
    <button type="button" className="fmCard__open" onClick={onOpen} aria-label={`${item.title} 열기`}>
      <span className="fmCard__thumb">
        <StagePreview preview={item.preview} />
      </span>
      <span className="fmCard__body">
        <strong className="fmCard__title">{item.title}</strong>
        <span className="fmCard__meta">
          인원 {item.dancerCount} · 대형 {item.formationCount}
          {item.updatedAt ? ` · ${timeAgo(item.updatedAt)}` : ""}
        </span>
        {team || tag ? (
          <span className="fmCard__labels">
            {team ? (
              <span className="fmCard__team">
                <span
                  className="fmCard__teamDot"
                  style={team.teamColor ? { background: team.teamColor } : undefined}
                  aria-hidden="true"
                />
                {team.name}
              </span>
            ) : null}
            {tag ? <span className="fmCard__tag">{tag}</span> : null}
          </span>
        ) : null}
      </span>
    </button>
    {onPlay ? (
      <button type="button" className="fmCard__play" onClick={onPlay} aria-label={`${item.title} 재생`} title="재생 모드">
        <IoPlay aria-hidden />
      </button>
    ) : null}
    {onMenu ? (
      <button
        type="button"
        className="fmCard__more"
        onClick={onMenu}
        disabled={busy}
        aria-haspopup="menu"
        aria-label={`${item.title} 메뉴`}
        title="메뉴"
      >
        {busy ? "…" : <IoEllipsisHorizontal aria-hidden />}
      </button>
    ) : null}
  </li>
);

export default FormationCard;
