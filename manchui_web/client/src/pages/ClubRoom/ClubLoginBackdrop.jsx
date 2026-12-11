import React from "react";

/*
 * 동아리방 로그인 배경: 사선으로 기운 아주 큰 글자 'MANCHUI · 만취' 줄. 거의 멈춘 듯 아주 천천히 흐른다.
 * 채운 글자만, 사이사이 동아리 빨강 줄. 글자는 장식이라 읽기 도구에는 숨김.
 */
const ROWS = [
  { text: "만취", style: "fill", dir: "right", speed: 184 },
  { text: "MANCHUI", style: "red", dir: "left", speed: 120 },
  { text: "MANCHUI", style: "fill", dir: "right", speed: 144 },
];

const ClubLoginBackdrop = () => (
  <div className="clubLoginBackdrop" aria-hidden="true">
    {/* 사선으로 넓게 깔리도록 네 번 */}
    {[...ROWS, ...ROWS, ...ROWS, ...ROWS].map((row, i) => {
      // 두 번 이어 붙여서 -50% 만큼 흘리면 끊김 없이 돈다
      const chunk = Array.from({ length: 4 }, () => row.text).join(" · ") + " · ";
      return (
        <div
          key={i}
          className={`clubLoginBackdrop__row clubLoginBackdrop__row--${row.style} clubLoginBackdrop__row--${row.dir}`}
          style={{ "--speed": `${row.speed}s` }}
        >
          <span>{chunk}</span>
          <span>{chunk}</span>
        </div>
      );
    })}
  </div>
);

export default ClubLoginBackdrop;
