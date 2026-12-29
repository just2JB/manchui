/**
 * 동아리방의 도우미가 아는 것: 기능마다 비슷한 말과, 그 버튼까지 가는 길. 길은 화면에 놓인 자리(SPOTS)의 이름이고, 그 버튼에 data-spot="이름" 을 적는다.
 * 찾는 방법은 Formation/helper/topicSearch.js, 가리키는 방법은 Formation/helper/helper.js 에 있다. 동아리방은 늘 한국어라 말을 그대로 적는다.
 */
import { findIn, suggestIn } from "../../Formation/helper/topicSearch.js";
import { cardSpot } from "./cardSpot.js";

/** @typedef {"team" | "lead" | "main" | "member"} Role 팀원 · 곡장과 부곡장 · 곡장 · 곡장도 부곡장도 아닌 팀원 */
/**
 * @typedef {"invited" | "poll" | "any-poll" | "closed-poll" | "practice" | "others" | "install" | "password" | "quota"} Need
 *   있어야 할 수 있는 것: 받은 링크 · 진행 중인 일정 종합 · 끝난 것도 되는 일정 종합 · 마감한 일정 종합 · 잡힌 연습 · 관리할 다른 팀원 · 설치하지 않은 앱 · 비밀번호가 있는 계정 · 남은 예약 건수
 */
/** @typedef {keyof typeof SPOTS} SpotName */
/**
 * @typedef {{ id: string, name: string, say: string, end?: string, path: SpotName[], words: string, role?: Role, need?: Need, fixed?: boolean, instead?: string, names?: Record<string, string>, from?: string, fromName?: string, clip?: import("./clubClips.js").ClubClipId }} ClubTopic
 *   end: 마지막 버튼에서 보일 말 (없으면 say) · from, fromName: 먼저 열 화면과 그 이름
 *   fixed: 팀의 화면에서 물으면 그 팀의 것만 안내한다 · instead: 할 수 없을 때 대신 권할 기능의 id
 */

/** 안내할 수 있는 자리와 부르는 이름 */
export const SPOTS = {
  "tab-home": "홈",
  "tab-team": "팀",
  "tab-reservation": "예약",
  "tab-recommend": "추천",
  "tab-mypage": "내 정보",
  // 팀 목록 · 만들기
  "team-new": "팀 만들기",
  "team-name": "팀 이름",
  "team-make": "만들기",
  "team-card": "팀 고르기",
  "lead-card": "팀 고르기",
  "main-card": "팀 고르기",
  "member-card": "팀 고르기",
  // 팀 화면
  "team-back": "팀으로",
  "practice-tab": "연습 탭",
  "formation-tab": "대형 탭",
  invite: "초대 링크 공유",
  "team-gear": "팀 설정",
  "practice-add": "연습 추가",
  "practice-row": "다가오는 연습",
  "practice-more": "더 보기",
  "practice-bare": "장소가 없는 연습",
  "practice-share": "연습 일정 공유",
  "practice-copy": "연습 일정 복사",
  "poll-new": "일정 종합 시작",
  "poll-table": "모두의 시간",
  "poll-count": "응답 수",
  "poll-answer": "내 시간 입력",
  "poll-share": "링크 공유",
  "poll-close": "마감하기",
  "poll-past": "마감한 일정 종합",
  "poll-reopen": "다시 열기",
  "poll-delete": "삭제",
  // 일정 종합 만들기 · 답하기
  "poll-dates": "후보 날짜",
  "poll-make": "만들고 링크 받기",
  "poll-link": "링크 공유하기",
  "poll-mine-tab": "내 시간 입력",
  "poll-me": "내 계정으로 응답",
  "poll-mine": "내 시간표",
  // 연습 추가 · 고치기
  "practice-manual": "직접 입력",
  "manual-add": "목록에 추가",
  "practice-cells": "시간 고르기",
  "practice-make": "연습 만들기",
  "practice-place": "장소",
  "practice-delete": "삭제",
  // 팀 설정
  "team-edit": "팀 이름",
  "team-color": "팀 색",
  members: "멤버",
  "member-more": "멤버 메뉴",
  "invite-renew": "새로 만들기",
  "formation-policy": "대형 편집",
  "team-delete": "팀 삭제",
  "team-quit": "나가기",
  // 예약
  "reserve-club": "동아리방",
  "reserve-hours": "시간 고르기",
  "reserve-open": "예약하기",
  "reserve-team": "팀 이름",
  "reserve-make": "예약하기",
  "reserve-mine": "내 예약",
  "reserve-rooms": "주변 연습실",
  "rooms-find": "날짜와 시간 고르기",
  "reserve-rules": "이용 수칙",
  "reserve-map": "위치 안내",
  // 추천
  "recommend-new": "새 추천",
  "recommend-search": "검색",
  "recommend-random": "랜덤",
  // 내 정보
  "my-card": "내 명함",
  "my-photo": "프로필 사진",
  "my-name": "이름",
  "my-password": "비밀번호",
  "my-kakao": "카카오",
  "my-formation": "대형 계정",
  "my-leave": "회원 탈퇴",
  "my-likes": "좋아요한 추천",
  "my-scraps": "스크랩한 추천",
  "my-theme": "다크 모드",
  "my-helper": "도우미",
  "my-install": "앱 설치",
  "my-contact": "개발자 문의",
  "my-logout": "로그아웃",
  looks: "캐릭터 · 테두리",
  clips: "사용법 영상",
};

/** 버튼 이름만으로는 할 일을 알기 어려운 자리의 설명. 거쳐 가는 단계에서 보인다 @type {Partial<Record<SpotName, string>>} */
export const HOW = {
  "team-name": "이름을 적으면 켜지는 만들기 버튼",
  "poll-dates": "될 만한 날을 모두 누르고 아래로 내리기",
  "poll-me": "계정으로 답해야 팀원으로 집계",
  "practice-manual": "모은 시간이 없을 때 날짜와 시간 적기",
  "manual-add": "날짜와 시간을 맞춘 다음 누르기",
  "practice-cells": "진할수록 많이 되는 시간, 이어서 누르기",
  "practice-row": "연습을 누르면 나오는 장소 칸",
  "practice-more": "장소가 없는 연습은 접힌 목록 안에",
  "practice-bare": "연습을 누르면 나오는 장소 칸",
  "poll-past": "날짜를 누르면 나오는 다시 열기",
  "reserve-hours": "달력에서 날짜, 아래에서 빈 시간 누르기",
  "reserve-team": "다른 팀이 알아볼 수 있는 이름",
};

/** @param {string} id @param {string} name @param {string} say @param {SpotName[]} path @param {string} words @param {Partial<ClubTopic>} [more] @returns {ClubTopic} */
const topic = (id, name, say, path, words, more) => ({ id, name, say, path, words, ...more });

/** 팀 화면의 연습 탭에 있는 것까지 @param {SpotName} card @returns {SpotName[]} */
const toPractice = (card) => ["tab-team", card, "team-back", "practice-tab"];
/** 팀 설정에 있는 것까지 @param {SpotName} card @returns {SpotName[]} */
const toSettings = (card) => ["tab-team", card, "team-back", "team-gear"];

/** @type {ClubTopic[]} */
export const TOPICS = [
  // 연습 일정
  topic(
    "plan",
    "연습 일정 잡기",
    "되는 시간을 모아 연습을 정하는 순서",
    [...toPractice("lead-card"), "poll-new"],
    "연습잡기 일정잡기 연습일정 일정 스케줄 연습시간 연습시간잡기 시간잡기 시간정하기 날짜잡기 날짜정하기 연습날짜 연습 언제연습 순서",
    { clip: "plan" },
  ),
  topic(
    "poll-new",
    "일정 종합 만들기",
    "팀원에게 되는 시간을 묻는 표 만들기",
    [...toPractice("lead-card"), "poll-new", "poll-dates", "poll-make", "poll-link"],
    "일정종합 일정투표 투표 투표만들기 웬투밋 when2meet 일정조율 시간조율 시간모으기 가능한시간 되는시간묻기 시간묻기 일정취합",
    { role: "lead", clip: "plan", end: "단톡방에 보내면 가입하지 않은 사람도 응답", instead: "answer" },
  ),
  topic(
    "poll-share",
    "일정 종합 링크 보내기",
    "단톡방에 보내면 가입하지 않은 사람도 응답",
    [...toPractice("team-card"), "poll-share"],
    "투표링크 투표공유 일정종합공유 일정링크 응답받기 답모으기 재촉 다시보내기 링크공유 링크보내기",
    { role: "team", need: "poll" },
  ),
  topic(
    "answer",
    "내 시간 입력하기",
    "되는 시간을 칠하기, 저장은 자동",
    [...toPractice("team-card"), "poll-answer", "poll-mine-tab", "poll-me", "poll-mine"],
    "내시간 시간입력 응답 응답하기 투표하기 투표참여 가능시간 가능한시간입력 되는시간 되는시간표시 시간표 칠하기 시간수정 응답수정 일정입력 내일정입력 일정넣기 일정응답",
    { role: "team", need: "poll", clip: "paint", end: "꾹 누른 채 끌어서 칠하기, 저장은 자동" },
  ),
  topic(
    "poll-table",
    "모두의 시간 보기",
    "진할수록 많이 되는 시간, 누르면 이름",
    [...toPractice("team-card"), "poll-table"],
    "모두의시간 결과 결과보기 투표결과 되는사람 누가되는지 겹치는시간 모은시간 취합 모두되는시간 다되는시간 다같이되는시간 되는시간보기 되는시간알고",
    { role: "team", need: "any-poll" },
  ),
  topic(
    "poll-who",
    "누가 응답했는지 보기",
    "누르면 응답한 사람과 안 한 사람",
    [...toPractice("team-card"), "poll-count"],
    "응답한사람 미응답 안한사람 응답현황 누가했는지 누가응답 응답안했 응답안한 안했어 응답수 몇명",
    { role: "team", need: "any-poll" },
  ),
  topic(
    "poll-close",
    "일정 종합 마감하기",
    "더는 응답을 받지 않기, 다시 열기도 가능",
    [...toPractice("lead-card"), "poll-close"],
    "마감 투표마감 투표끝내기 투표종료",
    { role: "lead", need: "poll" },
  ),
  topic(
    "poll-reopen",
    "일정 종합 다시 열기",
    "마감한 다음에도 응답을 더 받기",
    [...toPractice("lead-card"), "poll-past", "poll-reopen"],
    "다시열기 재오픈 투표다시열기 마감취소 마감풀기 마감해제",
    { role: "lead", need: "closed-poll" },
  ),
  topic("poll-delete", "일정 종합 삭제", "모은 응답까지 함께 삭제", [...toPractice("lead-card"), "poll-delete"], "투표삭제 투표지우기 일정종합지우기", {
    role: "lead",
    need: "any-poll",
  }),
  topic(
    "practice-add",
    "연습 추가",
    "모은 시간에서 골라 연습 정하기",
    [...toPractice("lead-card"), "practice-add", "practice-manual", "manual-add", "practice-cells", "practice-make"],
    "연습추가 연습만들기 연습생성 연습확정 연습정하기 연습등록 확정 시간고르기 시간확정 다모였는데",
    { role: "lead", clip: "pick", end: "눌러야 끝, 팀원 모두에게 보이는 일정" },
  ),
  topic(
    "practice-manual",
    "연습 시간 직접 넣기",
    "응답 없이 날짜와 시간만으로 만들기",
    [...toPractice("lead-card"), "practice-add", "practice-manual", "manual-add", "practice-make"],
    "직접입력 직접넣기 수동 바로만들기 투표없이 투표없이연습 투표없이만들기 정해진시간",
    { role: "lead", end: "눌러야 끝, 팀원 모두에게 보이는 일정" },
  ),
  topic(
    "practice-place",
    "연습 장소 정하기",
    "연습을 누르고 장소를 적거나 빈 방에서 고르기",
    [...toPractice("lead-card"), "practice-row", "practice-more", "practice-bare", "practice-place"],
    "장소 연습장소 장소바꾸기 장소입력 어디서연습 연습실정하기 미확정 연습실입력",
    { role: "lead", need: "practice", end: "직접 적거나 빈 방 찾기에서 고르고 저장", instead: "practice-see" },
  ),
  topic(
    "practice-time",
    "연습 시간 바꾸기",
    "지운 다음 연습 추가에서 다시 만들기",
    [...toPractice("lead-card"), "practice-row", "practice-delete"],
    "시간바꾸기 시간변경 날짜바꾸기 날짜변경 연습변경 연습수정 연습미루기 일정변경 일정수정",
    { role: "lead", need: "practice", instead: "practice-see" },
  ),
  topic("practice-delete", "연습 삭제", "연습을 누르면 나오는 삭제", [...toPractice("lead-card"), "practice-row", "practice-delete"], "연습취소 연습지우기 연습없애기", {
    role: "lead",
    need: "practice",
  }),
  topic(
    "practice-share",
    "연습 일정 보내기",
    "로그인 없이 보는 일정 링크, 팀 초대는 안 됨",
    [...toPractice("team-card"), "practice-share"],
    "연습공유 연습일정공유 일정공유 일정보내기 연습링크 스케줄공유",
    { role: "team" },
  ),
  topic("practice-copy", "연습 일정 글로 복사", "날짜 · 시간 · 장소를 글로 복사", [...toPractice("team-card"), "practice-copy"], "일정복사 연습복사 텍스트 클립보드 붙여넣기", {
    role: "team",
    need: "practice",
  }),
  topic("practice-see", "내 연습 모아 보기", "모든 팀의 연습이 모이는 달력", ["tab-home"], "내연습 다음연습 연습보기 연습확인 연습일정보기 연습일정확인 일정보기 일정확인 이번주연습 달력 캘린더 오늘연습 언제 연습언제 연습몇시"),
  // 팀
  topic(
    "invite",
    "팀원 초대하기",
    "링크를 받은 사람이 로그인하고 가입",
    ["tab-team", "team-card", "team-back", "invite"],
    "초대 팀초대 팀원초대 멤버초대 친구초대 초대하기 초대링크 팀링크 팀원추가 멤버추가 사람추가 인원추가 팀원모으기 부르기 데려오기 가입시키기 링크보내기",
    { role: "team", clip: "invite", end: "단톡방에 보내기, 받은 사람은 로그인하고 가입" },
  ),
  topic(
    "join",
    "초대받은 팀 들어가기",
    "받은 링크를 열어 로그인하고 '팀 가입하기'",
    [],
    "팀들어가기 팀가입 가입하기 가입방법 초대받음 초대받았어 초대링크받음 초대링크받았 링크받았 어떻게들어가 팀참여 참여하기 합류",
    { need: "invited", clip: "invite" },
  ),
  topic("team-new", "팀 만들기", "이름과 색만 정하면 끝, 만든 사람이 곡장", ["tab-team", "team-new", "team-name", "team-make"], "팀만들기 새팀 팀생성 팀추가 팀개설 새로운팀"),
  topic(
    "invite-renew",
    "초대 링크 새로 만들기",
    "전에 보낸 링크를 막고 새 링크로 바꾸기",
    [...toSettings("lead-card"), "invite-renew"],
    "초대링크새로 링크초기화 링크바꾸기 링크막기 재발급 새링크 링크다시만들기 초대링크다시만들기",
    { role: "lead" },
  ),
  topic("members", "팀 멤버 보기", "누가 있는지, 곡장과 부곡장이 누구인지", [...toSettings("team-card"), "members"], "멤버 멤버목록 팀원목록 팀원보기 누가있는지 인원 구성원", {
    role: "team",
  }),
  topic("co-leader", "부곡장 정하기", "멤버의 … 버튼에서 임명 · 해임", [...toSettings("main-card"), "member-more"], "부곡장 부팀장 부리더 부곡장임명 부곡장해임 권한주기 관리자추가", {
    role: "main",
    need: "others",
  }),
  topic("transfer", "곡장 넘기기", "멤버의 … 버튼에서 곡장 위임", [...toSettings("main-card"), "member-more"], "곡장 팀장 리더 곡장위임 팀장위임 위임 팀장바꾸기 곡장바꾸기 리더바꾸기 양도", {
    role: "main",
    need: "others",
    fixed: true,
  }),
  topic("kick", "멤버 내보내기", "멤버의 … 버튼에서 내보내기", [...toSettings("lead-card"), "member-more"], "내보내기 강퇴 추방 멤버삭제 팀원삭제 팀원빼기 팀원내보내기", {
    role: "lead",
    need: "others",
    fixed: true,
  }),
  topic("team-edit", "팀 이름 · 소개 바꾸기", "고치면 나오는 저장 버튼까지", [...toSettings("lead-card"), "team-edit"], "팀이름 팀이름바꾸기 팀소개 팀명 이름변경 소개", {
    role: "lead",
  }),
  topic("team-color", "팀 색 바꾸기", "고르면 나오는 저장 버튼까지", [...toSettings("lead-card"), "team-color"], "팀색 색 색깔 팀컬러 컬러", { role: "lead" }),
  topic("team-quit", "팀 나가기", "다시 들어올 때는 초대 링크로", [...toSettings("member-card"), "team-quit"], "팀탈퇴 나가기 팀에서나가기 탈퇴", { role: "member", fixed: true }),
  topic("team-delete", "팀 삭제", "연습 일정까지 모두 지워지고 복구 불가", [...toSettings("main-card"), "team-delete"], "팀지우기 팀없애기 팀해체 해체", { role: "main", fixed: true }),
  topic("formation", "팀 대형 보기", "대형을 만들고 재생하는 탭", ["tab-team", "team-card", "team-back", "formation-tab"], "대형 동선 포메이션 안무 대형만들기 formation 팀대형", {
    role: "team",
  }),
  topic("formation-policy", "대형 편집 권한", "팀원 누구나 또는 곡장 · 부곡장만", [...toSettings("lead-card"), "formation-policy"], "대형권한 편집권한 대형편집 권한 누가편집", {
    role: "lead",
  }),
  // 예약
  topic(
    "reserve",
    "동아리방 예약하기",
    "날짜와 빈 시간을 고르고 팀 이름 적기",
    ["tab-reservation", "reserve-club", "reserve-hours", "reserve-open", "reserve-team", "reserve-make"],
    "예약 예약하기 동아리방 동방 동방예약 동아리방예약 방예약 방잡기 연습실예약",
    { need: "quota", instead: "reserve-mine" },
  ),
  topic("reserve-mine", "내 예약 보기 · 취소", "휴지통이 취소, 그 옆이 공유", ["tab-reservation", "reserve-club", "reserve-mine"], "내예약 예약취소 예약확인 예약삭제 예약공유 예약내역"),
  topic("rooms", "주변 연습실 보기", "동아리방 말고 가까운 연습실 목록", ["tab-reservation", "reserve-rooms"], "주변연습실 연습실 외부연습실 대관 근처 스튜디오 연습실목록 요금 가격"),
  topic(
    "rooms-find",
    "빈 연습실 찾기",
    "날짜 · 시간 · 인원에 맞는 빈 방",
    ["tab-reservation", "reserve-rooms", "rooms-find"],
    "빈방 빈방찾기 빈연습실 연습실찾기 방찾기 남는방 연습실검색",
  ),
  topic("rules", "동아리방 이용 수칙", "사용한 다음 정리할 것과 주의할 것", ["tab-reservation", "reserve-club", "reserve-rules"], "수칙 규칙 이용수칙 이용방법 주의사항 청소 정리"),
  topic("map", "동아리방 위치", "지도와 찾아오는 길", ["tab-reservation", "reserve-club", "reserve-map"], "위치 지도 어디있어 동아리방어디 동방어디 찾아가기 가는길 주소 동방위치"),
  // 추천
  topic("recommend-new", "곡 추천하기", "영상 링크와 태그로 올리기", ["tab-recommend", "recommend-new"], "추천 추천하기 새추천 곡추천 노래추천 추천올리기 영상올리기 추천등록"),
  topic("recommend-search", "추천 검색", "제목이나 #태그로 찾기", ["tab-recommend", "recommend-search"], "추천검색 추천찾기 노래찾기 곡찾기 태그 태그검색 검색"),
  topic("recommend-random", "아무 추천이나 보기", "하나를 무작위로 골라 열기", ["tab-recommend", "recommend-random"], "랜덤 무작위 아무거나 뭐듣지 랜덤추천"),
  topic("likes", "좋아요한 추천", "내가 좋아요를 누른 추천 모음", ["tab-mypage", "my-likes"], "좋아요 좋아요한거 하트"),
  topic("scraps", "스크랩한 추천", "내가 저장해 둔 추천 모음", ["tab-mypage", "my-scraps"], "스크랩 저장한추천 저장한거 찜 찜한거 스크랩한거 북마크"),
  // 내 정보
  topic("photo", "프로필 사진 바꾸기", "팀 멤버와 명함에 보이는 사진", ["tab-mypage", "my-card", "my-photo"], "사진 프로필 프사 프로필사진 얼굴 이미지"),
  topic("name", "내 이름 바꾸기", "팀원에게 보이는 이름", ["tab-mypage", "my-card", "my-name"], "이름 내이름 닉네임 이름변경 실명"),
  topic("password", "비밀번호 바꾸기", "아이디로 로그인할 때 쓰는 비밀번호", ["tab-mypage", "my-card", "my-password"], "비밀번호 비번 비번변경 암호", { need: "password" }),
  topic("kakao", "카카오 로그인 연결", "아이디 대신 카카오로 로그인", ["tab-mypage", "my-card", "my-kakao"], "카카오 카톡 카카오연결 카카오로그인 카톡로그인"),
  topic("formation-account", "대형 서비스 계정 연결", "대형 서비스에서도 팀 대형 열기", ["tab-mypage", "my-card", "my-formation"], "대형계정 대형연결 대형서비스 계정연결 계정연동 연동 앱연결"),
  topic("theme", "밝은 화면 · 어두운 화면", "화면 바탕을 밝게 또는 어둡게", ["tab-mypage", "my-theme"], "다크모드 라이트모드 밝은화면 어두운화면 밝게 어둡게 검은화면 흰화면 테마"),
  topic("install", "앱으로 설치", "홈 화면에서 바로 열기", ["tab-mypage", "my-install"], "앱설치 설치 앱 홈화면 홈화면추가 바로가기 다운로드", { need: "install" }),
  topic("contact", "개발자에게 문의", "오류 · 건의 보낼 곳", ["tab-mypage", "my-contact"], "문의 오류 버그 건의 신고 고장 안돼요 연락"),
  topic("logout", "로그아웃", "이 기기에서 나가기", ["tab-mypage", "my-logout"], "로그아웃 계정바꾸기 다른계정 logout"),
  topic("leave", "회원 탈퇴", "계정과 내 기록 지우기", ["tab-mypage", "my-card", "my-leave"], "회원탈퇴 계정삭제 계정탈퇴 계정지우기"),
  topic("jelly", "도우미 꾸미기", "맥주 · 소주 · 푸딩, 테두리 고르기, 끄기", ["tab-mypage", "my-helper", "looks"], "도우미 도우미색 도우미모양 모양 캐릭터 젤리 젤리색 맥주 소주 푸딩 테두리 도우미끄기 끄기 없애기"),
  topic("clips", "사용법 영상", "헷갈리기 쉬운 네 가지", ["tab-mypage", "my-helper", "clips"], "사용법영상 사용법 영상보기 설명서 튜토리얼 배우기 처음 도움말"),
];

/** @param {string} id @returns {ClubTopic} */
export const topicOf = (id) => /** @type {ClubTopic} */ (TOPICS.find((one) => one.id === id));

const CARDS = new Set(["team-card", "lead-card", "main-card", "member-card"]);
/** 팀 목록에서 이 팀의 카드를 가리키게 @param {ClubTopic} topic @param {{ _id: string, name: string }} team @returns {ClubTopic} */
export const forTeam = (topic, team) => {
  const card = cardSpot(team._id);
  return { ...topic, names: { [card]: team.name }, path: topic.path.map((spot) => (CARDS.has(spot) ? /** @type {SpotName} */ (card) : spot)) };
};
/** 다른 팀의 화면에 있으면 그 팀의 버튼을 가리키게 되므로, 이 팀의 화면부터 연다 @param {ClubTopic} topic @param {{ _id: string, name: string }} team @returns {ClubTopic} */
export const fromTeam = (topic, team) => ({
  ...topic,
  from: `/club/team/${team._id}`,
  fromName: team.name,
  path: topic.path.slice(topic.path.findIndex((spot) => CARDS.has(spot)) + 1),
});

/** @param {string} question @param {(words: string) => string} [read] */
export const findTopics = (question, read) => findIn(TOPICS, question, read);
/** @param {string} text @param {(words: string) => string} [read] @param {number} [max] */
export const suggestTopics = (text, read, max) => suggestIn(TOPICS, text, read, max);
