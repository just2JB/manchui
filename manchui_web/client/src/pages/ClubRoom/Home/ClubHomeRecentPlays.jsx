import { useState } from "react";
import { Link } from "react-router-dom";
import { IoChevronForward, IoMusicalNotesOutline, IoPlay } from "react-icons/io5";
import ClubHomeEmpty from "./ClubHomeEmpty";
import { readRecentPlays } from "../Team/Formation/list/recentPlays";
import { toVisibleTeamColor } from "../Team/teamColorPresets";

function playedAgo(at, now) {
  const min = Math.floor(Math.max(0, now - at) / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return new Date(at).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 홈 '최근 재생한 안무': 이 기기에서 재생한 안무를 최근 순으로, 누르면 바로 재생 화면 */
export default function ClubHomeRecentPlays({ userId }) {
  // 홈에 들어올 때 한 번 읽는다 (재생 화면에서 돌아오면 다시 마운트돼 새로 읽힌다)
  const [{ list, now }] = useState(() => ({ list: readRecentPlays(userId), now: Date.now() }));

  return (
    <section className="dCard dCard--pair" aria-labelledby="drecent-title">
      <h2 id="drecent-title" className="dCard__title">
        최근 재생한 안무
      </h2>
      {list.length === 0 ? (
        <ClubHomeEmpty icon={IoMusicalNotesOutline} text="재생한 안무가 없어요" actionLabel="대형 보기" actionTo="/club/team" />
      ) : (
        <ul className="dList">
          {list.map((item) => (
            <li key={item.id}>
              <Link
                to={`/formation/team/${item.teamId}/${item.id}`}
                state={{ back: "/club" }}
                className="dList__row dList__row--play"
                style={{ "--team": toVisibleTeamColor(item.teamColor) }}
              >
                <span className="dList__mark" aria-hidden="true" />
                <span className="dList__body">
                  <strong>{item.title || "이름 없는 안무"}</strong>
                  <small>
                    {item.teamName ? `${item.teamName} · ` : ""}
                    {playedAgo(item.at, now)}
                  </small>
                </span>
                <span className="dList__action dList__action--play">
                  <span className="dList__playIcon" aria-hidden="true">
                    <IoPlay />
                  </span>
                  <span className="dList__playText">재생</span>
                  <IoChevronForward aria-hidden="true" className="dList__playChev" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
