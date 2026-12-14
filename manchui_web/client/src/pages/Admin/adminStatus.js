/**
 * 관리자 화면 상태 색 (adminLook.css 의 .aTag / .aDot / .aToned + data-tone).
 * wait 기다림(노랑) → progress 진행(파랑) → done 끝(초록), danger 위험(빨강), neutral 그 밖(회색).
 */
export const JOIN_STATUS_TONE = { 신청: "wait", 입금확인: "progress", 톡방초대완료: "done" };
export const joinStatusTone = (status) => JOIN_STATUS_TONE[status] ?? "neutral";
