import React, { useLayoutEffect, useRef } from "react";

export const TEAM_NAME_MAX = 40;
export const TEAM_INTRO_MAX = 200;

/**
 * 팀 카드: 위쪽 색 띠 + 큰 이름 + 소개.
 * editable 이면 카드 안에서 바로 이름 · 소개를 고친다 (보이는 그대로가 결과).
 * 색은 --team-accent 로 받는다. spot: 도우미가 이름 칸을 찾는 이름. 만들기와 설정이 달라야 엉뚱한 칸을 가리키지 않는다
 */
const TeamIdentityCard = ({
  name,
  comment,
  memberCount = 1,
  editable = false,
  band = true,
  autoFocus = false,
  spot,
  onName,
  onComment,
}) => {
  const introRef = useRef(null);
  // 소개 칸은 글 길이만큼 늘어난다
  useLayoutEffect(() => {
    const el = introRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [comment, editable]);

  return (
    <section className={`tId${band ? "" : " tId--plain"}`} aria-label="팀 카드">
      {band ? (
        <div className="tId__band" aria-hidden="true">
          <span className="tId__mark" />
        </div>
      ) : null}
      <div className="tId__body">
        {editable ? (
          <>
            <input
              className="tId__name"
              data-spot={spot}
              type="text"
              value={name}
              onChange={(e) => onName(e.target.value)}
              placeholder="팀 이름"
              maxLength={TEAM_NAME_MAX}
              autoComplete="off"
              autoFocus={autoFocus}
              aria-label="팀 이름"
              required
            />
            <textarea
              ref={introRef}
              className="tId__intro"
              value={comment}
              onChange={(e) => onComment(e.target.value)}
              placeholder="어떤 곡을 하는 팀인지 한두 줄로 (선택)"
              maxLength={TEAM_INTRO_MAX}
              rows={1}
              aria-label="팀 소개"
            />
          </>
        ) : (
          <>
            <h2 className="tId__name tId__name--static">{name}</h2>
            {comment ? <p className="tId__intro tId__intro--static">{comment}</p> : null}
          </>
        )}
        <div className="tId__meta">
          <span>멤버 {memberCount}명</span>
          {editable ? (
            <span className="tId__count">
              {name.length}/{TEAM_NAME_MAX} · {comment.length}/{TEAM_INTRO_MAX}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default TeamIdentityCard;
