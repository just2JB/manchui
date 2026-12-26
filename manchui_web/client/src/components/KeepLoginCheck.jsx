import "./KeepLoginCheck.css";

/** 로그인 유지 선택 (동아리방 · 대형 서비스 로그인 화면이 같이 쓴다) */
const KeepLoginCheck = ({ checked, onChange, disabled }) => (
  <label className="keepLogin">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      disabled={disabled}
    />
    <span className="keepLogin__box" aria-hidden="true" />
    로그인 유지
  </label>
);

export default KeepLoginCheck;
