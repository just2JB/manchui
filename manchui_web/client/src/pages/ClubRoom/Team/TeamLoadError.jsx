import React from "react";

/** 서버 오류 · 연결 끊김으로 못 불러왔을 때. '없음' 화면과 구분한다 */
const TeamLoadError = ({ message = "불러오지 못했어요", onRetry, retrying = false }) => (
  <div className="teamPage__empty" role="alert">
    <p className="teamPage__emptyTitle">{message}</p>
    <button
      type="button"
      className="teamPage__emptyBtn"
      onClick={onRetry}
      disabled={retrying}
    >
      {retrying ? "불러오는 중…" : "다시 시도"}
    </button>
  </div>
);

export default TeamLoadError;
