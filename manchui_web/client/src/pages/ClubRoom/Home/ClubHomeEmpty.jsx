import { Link } from "react-router-dom";

/** 홈 카드의 빈 상태: 아이콘 · 한 줄 · (있으면) 버튼. 글자 링크 대신 앱처럼 보이게 */
export default function ClubHomeEmpty({ icon: Icon, text, actionLabel, actionTo }) {
  return (
    <div className="dEmpty">
      <span className="dEmpty__icon" aria-hidden="true">
        <Icon />
      </span>
      <p className="dEmpty__text">{text}</p>
      {actionTo ? (
        <Link className="dEmpty__action" to={actionTo}>
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
