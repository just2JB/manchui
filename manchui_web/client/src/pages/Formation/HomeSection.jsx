import React, { useId } from "react";

/** 목록 한 구역: 제목 줄(팀 색 · 이름 · 알림 말 · 오른쪽 버튼)과 내용 */
const HomeSection = ({ title, color, note, action, children }) => {
  const id = useId();
  return (
    <section className="fmHome__section" aria-labelledby={id} style={color ? { "--team-accent": color } : undefined}>
      <div className="fmHome__sectionHead">
        {color ? <span className="fmHome__teamDot" aria-hidden="true" /> : null}
        <h2 id={id} className="fmHome__title">
          {title}
        </h2>
        {note ? <span className="fmHome__note">{note}</span> : null}
        {action}
      </div>
      {children}
    </section>
  );
};

export default HomeSection;
