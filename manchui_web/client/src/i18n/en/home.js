import { day } from "./day.js";

/** 대형 목록 · 휴지통 · 공유 */
export const home = {
  "{title} 새 대형": "New project in {title}",
  "목록을 받는 중": "Loading the list",

  // 만들기 · 열기
  "새 대형": "New project",
  "새 대형 추가": "Add a new project",
  "빈 대형으로 시작": "Start from scratch",
  "파일에서 가져오기": "Import from a file",
  "아직 만든 대형이 없어요": "No projects yet",
  "{title} 재생": "Play {title}",
  "{title} 복사본": "{title} copy",
  "대형을 만들지 못했어요.": "Couldn't create the project.",
  "대형을 복사하지 못했어요.": "Couldn't duplicate the project.",
  "대형을 지우지 못했어요.": "Couldn't delete the project.",

  // 클라우드 목록
  "내 대형": "My projects",
  "아직 팀 대형이 없어요": "No team projects yet",
  "저장 대기": "Waiting to save",
  "링크 공유 중": "Shared by link",
  "내 대형으로 복사": "Copy to my projects",
  "팀 대형으로 복사": "Copy to a team",
  "'{name}' 팀 대형으로 복사했어요.": "Copied to '{name}'.",

  // 링크 공유
  "링크로 공유": "Share by link",
  "링크 공유 끄기": "Stop sharing",

  // 휴지통
  "비어 있어요": "Trash is empty",
  "휴지통을 불러오지 못했어요.": "Couldn't load Trash.",
  "되살리기": "Restore",
  "{title} 되살리기": "Restore {title}",
  "되살리지 못했어요.": "Couldn't restore it.",
  "{title} 완전 삭제": "Delete {title} forever",
  "완전히 지우지 못했어요.": "Couldn't delete it.",
  "{m}월 {d}일 지움": ({ m, d }) => `Deleted ${day(m, d)}`,
  "곧 완전히 지워짐": "Deleted soon",
  "{n}일 남음": ["{n} day left", "{n} days left"],
  "보관 {n}일": ["Keep {n} day", "Keep {n} days"],
  "{n}일": ["{n} day", "{n} days"],
  "보관 기간을 바꾸지 못했어요.": "Couldn't change how long items are kept.",

  // 웹에만 있는 말
  "{title} 열기": "Open {title}",
  "대형 목록으로": "Back to projects",
  "팀 목록으로": "Back to projects",
  "페이지를 찾을 수 없어요": "Page not found",
  "팀을 찾을 수 없어요": "Couldn't find the team",
  "팀 대형": "Team projects",
  "내 대형을 불러오지 못했어요.": "Couldn't load your projects.",
  "팀 대형을 불러오지 못했어요.": "Couldn't load the team projects.",
  "복사할 팀": "Copy to",
  "내 대형으로 복사하지 못했어요.": "Couldn't copy it to your projects.",
  "'{title}'을(를) 내 대형으로 복사했어요.": "Copied '{title}' to your projects.",
  "대형 목록을 불러오지 못했어요.": "Couldn't load the projects.",
  "가져오는 중": "Importing…",
  "곡장 · 부곡장만 만들 수 있어요": "Only the team leader or co-leader can create projects",
  "보기 전용 · 편집 권한은 곡장 · 부곡장이 정해요": "View only · The team leader or co-leader decides who can edit",
  "팀으로 복사하지 못했어요.": "Couldn't copy it to the team.",
  "보기 링크 복사": "Copy view link",
  "보기 링크를 복사했어요.\n받은 사람은 로그인한 뒤 볼 수 있어요.": "View link copied.\nAnyone with the link can sign in to see it.",
  "복사하지 못했어요. 이 주소를 보내 주세요.\n{url}": "Couldn't copy it. Share this link instead.\n{url}",
  "공유 설정을 바꾸지 못했어요.": "Couldn't change the sharing setting.",
  "'{title}'을(를) 휴지통으로 옮길까요?": "Move '{title}' to Trash?",
  "'{title}'을(를) 완전히 지울까요?\n음원까지 지워지고 되돌릴 수 없어요.": "Delete '{title}' forever?\nThe audio is deleted too. This can't be undone.",
  "보관": "Keep for",
};
