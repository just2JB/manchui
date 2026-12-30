/**
 * 대형 서비스의 안내문을 영어로 옮긴다. 라우트에는 한국어만 적고, 내보낼 때 여기서 찾아 바꾼다.
 * { } 는 값이 들어가는 자리로, {n} 에는 숫자만 온다. 표에 없는 글은 그대로 둔다 (빠진 글은 english.test.js 가 알려 준다).
 * 대형(문서)은 project, 그 안의 대형 하나는 formation 이라고 적는다 (앱 · 웹과 같다)
 */
const WORDS = {
  // 어디서나
  "입력한 값을 확인해 주세요.": "Please check what you entered.",
  "다른 곳에서 먼저 바뀌었어요. 새로 고친 뒤 다시 시도해 주세요.": "This was changed somewhere else first. Refresh and try again.",
  "이미 같은 값으로 저장된 것이 있어요. 새로 고친 뒤 다시 확인해 주세요.": "This has already been saved. Refresh and check again.",
  "요청 내용을 읽지 못했습니다.": "Couldn't read the request.",
  "이 주소에서는 요청할 수 없습니다.": "Requests aren't allowed from this address.",
  "보낸 내용이 너무 큽니다.": "The request is too large.",
  "서버에 잠시 문제가 있습니다. 잠시 후 다시 시도해 주세요.": "Something went wrong on the server. Please try again in a moment.",
  "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.": "Too many requests. Please try again in a moment.",
  "로그인이 필요합니다.": "Please sign in.",
  "유효하지 않은 토큰입니다.": "Your session is no longer valid. Please sign in again.",
  "FormPlay 계정으로 로그인한 뒤 이용해 주세요.": "Please sign in with a FormPlay account.",
  "이름 없음": "No name",

  // 로그인 · 계정
  "구글": "Google",
  "카카오": "Kakao",
  "로그인": "Sign in",
  "{label} 로그인으로 이동 중": "Opening {label} sign-in",
  "로그인했어요": "You're signed in",
  "FormPlay 계정에 연결할 {label} 계정 고르기": "Choose the {label} account to connect to FormPlay",
  "계정을 확인했어요": "Account confirmed",
  "앱으로 돌아가기": "Back to the app",
  "계속하기": "Continue",
  "연동했어요": "Account linked",
  "시간이 지났어요. 처음부터 다시 해 주세요.": "This took too long. Please start again.",
  "시간이 지났어요. 이 창을 닫고 처음부터 다시 해 주세요.": "This took too long. Close this window and start again.",
  "로그인 주소가 올바르지 않아요. 처음부터 다시 시도해 주세요.": "This sign-in link isn't valid. Please start again.",
  "{label} 로그인을 아직 쓸 수 없어요.": "{label} sign-in isn't available yet.",
  "로그인을 취소했어요.": "Sign-in was canceled.",
  "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn't sign in. Please try again in a moment.",
  "로그인하지 못했어요.": "Couldn't sign in.",
  "로그인 확인에 실패했습니다.": "Couldn't check your sign-in.",
  "계정을 찾을 수 없어요.": "Account not found.",
  "로그아웃하지 못했어요.": "Couldn't sign out.",
  "로그아웃했어요.": "You're signed out.",
  "계정을 불러오지 못했어요.": "Couldn't load your account.",
  "계정을 지우지 못했어요.": "Couldn't delete your account.",
  "계정을 지웠어요.": "Your account was deleted.",
  "이 이메일은 {label}로 가입한 계정이에요. {label}로 로그인해 주세요.": "This email is registered with {label}. Please sign in with {label}.",

  "대형을 열지 못했어요.": "Couldn't open the project.",
  "어느 계정으로 들어갈지 골라 주세요.": "Choose which account to use.",

  // 로그인 방법 연결
  "연결을 취소했어요.": "Connecting was canceled.",
  "연결하지 못했어요. 잠시 뒤 다시 해 주세요.": "Couldn't connect. Please try again in a moment.",
  "연결하지 못했어요.": "Couldn't connect.",
  "연결을 풀지 못했어요.": "Couldn't disconnect.",
  "연결을 시작한 계정으로 다시 로그인해 주세요.": "Please sign in with the account you started connecting from.",
  "이미 다른 {label} 계정이 연결돼 있어요. 연결을 먼저 풀어 주세요.": "Another {label} account is already connected. Disconnect it first.",
  "{label}로 쓰던 계정이 따로 있어요.": "There's another FormPlay account that uses this {label} account.",
  "{label}로 쓰던 계정에도 {both} 로그인이 연결돼 있어 합칠 수 없어요. 그 계정에서 {both} 연결을 먼저 풀어 주세요.":
    "The accounts can't be merged because the {label} one also has a {both} sign-in. Disconnect {both} there first.",
  "두 계정이 서로 다른 동아리 계정과 연동돼 있어 합칠 수 없어요. 한쪽 연동을 먼저 풀어 주세요.":
    "The accounts can't be merged because they're linked to different club accounts. Unlink one of them first.",
  "로그인 방법이 하나는 있어야 해요.": "You need at least one way to sign in.",

  // 동아리 계정 연동
  "연동을 시작한 브라우저에서 다시 시도해 주세요.": "Please try again in the browser where you started linking.",
  "연동을 풀지 못했어요.": "Couldn't unlink the account.",
  "연동을 풀었어요.": "The account was unlinked.",
  "연동 정보를 불러오지 못했어요.": "Couldn't load the linked account.",
  "연동을 시작하지 못했어요.": "Couldn't start linking.",
  "로그인 상태를 확인하지 못했어요. 새로 고친 뒤 다시 연동해 주세요.": "Couldn't check your sign-in. Refresh and link the account again.",
  "이 동아리 계정은 이미 다른 계정과 연동돼 있어요. 연동을 먼저 풀어 주세요.": "This club account is already linked to another account. Unlink it first.",
  "이 계정은 이미 다른 동아리 계정과 연동돼 있어요. 연동을 먼저 풀어 주세요.": "This account is already linked to another club account. Unlink it first.",
  "동아리 계정을 찾을 수 없어요.": "Club account not found.",

  // 대형
  "대형을 찾을 수 없어요.": "Project not found.",
  "대형을 편집할 권한이 없어요.": "You don't have permission to edit this project.",
  "대형을 불러오지 못했어요.": "Couldn't load the project.",
  "저장하지 못했어요.": "Couldn't save.",
  "삭제하지 못했어요.": "Couldn't delete it.",
  "휴지통으로 옮겼어요.": "Moved to Trash.",
  "복사하지 못했어요.": "Couldn't make a copy.",
  "그 팀 대형을 편집할 권한이 없어요.": "You don't have permission to edit that team's projects.",
  "개인 대형 목록을 불러오지 못했어요.": "Couldn't load your projects.",
  "대형 목록을 불러오지 못했어요.": "Couldn't load the projects.",
  "대형을 만들지 못했어요.": "Couldn't create the project.",
  "공유 설정을 바꾸지 못했어요.": "Couldn't change the sharing setting.",
  "내 개인 대형만 공유할 수 있어요.": "You can only share your own personal projects.",
  "버전 정보가 없어요.": "The version is missing.",
  "다른 사람이 먼저 수정했어요.": "Someone else edited this first.",
  "대형 이름을 입력해 주세요.": "Please enter a project name.",
  "인원 정보가 올바르지 않아요.": "The dancer data isn't valid.",
  "인원은 {n}명까지 넣을 수 있어요.": "You can add up to {n} dancers.",
  "대형 정보가 올바르지 않아요.": "The formation data isn't valid.",
  "대형이 하나 이상 있어야 해요.": "A project needs at least one formation.",
  "대형은 {n}개까지 만들 수 있어요.": "A project can have up to {n} formations.",
  "개인 대형은 {n}개까지 만들 수 있어요.": "You can have up to {n} personal projects.",
  "대형은 팀당 {n}개까지 만들 수 있어요.": "A team can have up to {n} projects.",

  // 팀
  "팀을 찾을 수 없습니다.": "Team not found.",
  "팀원만 볼 수 있어요.": "Only team members can view this.",
  "팀 대형을 불러오지 못했어요.": "Couldn't load the team projects.",
  "팀 정보를 불러오지 못했어요.": "Couldn't load the team.",
  "설정을 저장하지 못했어요.": "Couldn't save the setting.",
  "설정 값이 올바르지 않아요.": "The setting isn't valid.",
  "곡장·부곡장만 바꿀 수 있어요.": "Only the team leader or co-leader can change this.",

  // 휴지통
  "휴지통을 불러오지 못했어요.": "Couldn't load Trash.",
  "휴지통에 없는 대형이에요.": "This project isn't in Trash.",
  "휴지통이 가득 찼어요. 휴지통을 비운 뒤 다시 해 주세요.": "Trash is full. Empty it and try again.",
  "보관 기간을 바꾸지 못했어요.": "Couldn't change how long items are kept.",
  "보관 기간은 7 · 14 · 30일 중에서 골라 주세요.": "Choose 7, 14 or 30 days.",
  "팀 휴지통 보관 기간은 곡장 · 부곡장만 바꿀 수 있어요.": "Only the team leader or co-leader can change how long the team's Trash is kept.",
  "되살리지 못했어요.": "Couldn't restore it.",
  "되살렸어요.": "Restored.",
  "대형이 이미 {n}개라 되살릴 수 없어요.": "You already have {n} projects, so this one can't be restored.",
  "완전히 지우지 못했어요.": "Couldn't delete it permanently.",
  "완전히 지웠어요.": "Permanently deleted.",

  // 백업
  "백업을 찾을 수 없어요.": "Backup not found.",
  "백업 목록을 불러오지 못했어요.": "Couldn't load the backups.",
  "버전을 저장하지 못했어요.": "Couldn't save this version.",
  "지우지 못했어요.": "Couldn't delete it.",
  "지웠어요.": "Deleted.",
  "되돌리지 못했어요.": "Couldn't restore this version.",
  "이 백업은 되돌릴 수 없어요.": "This backup can't be restored.",
  "저장한 버전은 {n}개까지예요. 안 쓰는 버전을 지워 주세요.": "You can keep up to {n} saved versions. Delete one you no longer need.",

  // 음원
  "파일을 찾을 수 없습니다.": "File not found.",
  "음원 저장소가 아직 준비되지 않았어요. 잠시 뒤 다시 해 주세요.": "Audio storage isn't ready yet. Please try again in a moment.",
  "올린 사람이나 곡장·부곡장만 바꿀 수 있어요.": "Only the uploader, the team leader or the co-leader can change this.",
  "음원 목록을 불러오지 못했어요.": "Couldn't load the audio files.",
  "대형 하나에 음원은 {n}개까지 올릴 수 있어요. 안 쓰는 음원을 지워 주세요.": "A project can have up to {n} audio files. Delete one you no longer need.",
  "음원 저장 공간 {n}GB가 가득 찼어요. 안 쓰는 음원을 지워 주세요.": "Your {n} GB of audio storage is full. Delete audio you no longer need.",
  "지원하는 음원 형식: {formats}": "Supported audio formats: {formats}",
  "음원은 {n}MB 이하만 올릴 수 있어요.": "Audio files can be up to {n} MB.",
  "업로드를 준비하지 못했어요.": "Couldn't start the upload.",
  "올리는 중인 파일이 너무 많아요. 잠시 뒤 다시 시도해 주세요.": "Too many files are being uploaded. Please try again in a moment.",
  "올린 파일 크기가 맞지 않아요. 다시 올려 주세요.": "The uploaded file has the wrong size. Please upload it again.",
  "음원 파일이 아니거나 확장자와 형식이 달라요.": "This isn't an audio file, or its extension doesn't match its format.",
  "업로드를 확인하지 못했어요.": "Couldn't check the upload.",
  "본인이 올린 파일만 확인할 수 있습니다.": "You can only check files you uploaded.",
  "확인에 실패한 파일이에요. 다시 올려 주세요.": "This file didn't pass the check. Please upload it again.",
  "업로드가 아직 끝나지 않았어요.": "The upload hasn't finished yet.",
  "재생 주소를 만들지 못했어요.": "Couldn't prepare the audio for playback.",
  "삭제했어요.": "Deleted.",
};

/** 값이 들어가는 글: [찾는 식, 값 이름들, 영어] */
const patterns = Object.entries(WORDS)
  .filter(([korean]) => korean.includes("{"))
  .map(([korean, line]) => {
    const names = [];
    const source = korean.split(/\{(\w+)\}/).map((part, i) => {
      if (i % 2 === 0) return part.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
      names.push(part);
      return part === "n" ? "(\\d+)" : "(.+?)";
    });
    return [new RegExp(`^${source.join("")}$`), names, line];
  });

/** 안내문 하나를 영어로 */
function english(text) {
  if (Object.hasOwn(WORDS, text)) return WORDS[text];
  for (const [pattern, names, line] of patterns) {
    const found = pattern.exec(text);
    if (found) return line.replace(/\{(\w+)\}/g, (_, name) => english(found[names.indexOf(name) + 1]));
  }
  return text;
}

/** 그 말로. lang: "en" 이 아니면 한국어 그대로 */
const inLang = (lang, text) => (lang === "en" ? english(text) : text);

module.exports = { WORDS, english, inLang };
