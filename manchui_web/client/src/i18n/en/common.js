import { day } from "./day.js";

/** 여러 화면이 같이 쓰는 말 */
export const common = {
  // 단추
  "취소": "Cancel",
  "확인": "OK",
  "닫기": "Close",
  "완료": "Done",
  "저장": "Save",
  "삭제": "Delete",
  "지우기": "Delete",
  "복사": "Duplicate",
  "다시 시도": "Try again",
  "내보내기": "Export",
  "모두 선택": "Select all",
  "확대": "Zoom in",
  "축소": "Zoom out",

  // 상태
  "켜짐": "On",
  "꺼짐": "Off",
  "끔": "Off",
  "숨김": "Hidden",
  "자동": "Auto",
  "없음": "None",
  "이름 없음": "No name",
  "제목 없음": "Untitled",
  "설정": "Settings",
  "설정#하기": "Set up",
  "보기 전용": "View only",
  "불러오는 중…": "Loading…",

  // 큰 이름
  "대형": "Project",
  "휴지통": "Trash",
  "클라우드": "Cloud",
  "댄서": "Dancer",
  "인원": "Dancers",
  "관객": "Audience",
  "센터": "Center",
  "프리셋": "Presets",
  "메모": "Note",
  "음원": "Audio",
  "마킹 · 사물": "Marks · Props",

  // 수
  "{n}명": ["{n} dancer", "{n} dancers"],
  "인원 {n}": ["{n} dancer", "{n} dancers"],
  "인원 {n}명": ["{n} dancer", "{n} dancers"],
  "대형 {n}": "Formation {n}",
  "대형 {n}#칸": () => "",

  // 좁은 카드에는 잘리므로 번호만 남긴다
  "대형 {n}#수": ["{n} formation", "{n} formations"],
  "대형 {n}개": ["{n} formation", "{n} formations"],
  "인원 {n}#이름": "Dancer {n}",
  "댄서 {n}": "Dancer {n}",
  "{n}초": "{n}s",
  "{n}박#수": ["{n} beat", "{n} beats"],

  // 언제
  "방금": "Just now",
  "{n}분 전": "{n} min ago",
  "{n}시간 전": "{n} hr ago",
  "{n}일 전": ["{n} day ago", "{n} days ago"],
  "{m}월 {d}일": ({ m, d }) => day(m, d),
  "{m}월 {d}일 {time}": ({ m, d, time }) => `${day(m, d)}, ${time}`,

  // 메뉴 이름
  "{title} 메뉴": "{title} menu",

  // 안내
  "서버를 깨우는 중 · 최대 1분": "Waking the server · up to 1 min",
  "지우지 못했어요.": "Couldn't delete it.",

  // 웹에만 있는 말
  "확인해주세요": "Please confirm",
  "안내": "Notice",
  "확인 중…": "Checking…",
  "만드는 중": "Creating…",
  "미리보기": "Preview",
  "돌아가기": "Go back",
  "홈으로": "Home",
  "새로 고침": "Refresh",
  "화면을 불러오지 못했어요": "Couldn't load the page",
  "인터넷 연결을 확인하고 새로 고쳐 주세요.": "Check your internet connection and refresh the page.",
  "삭제하지 못했어요.": "Couldn't delete it.",
};
