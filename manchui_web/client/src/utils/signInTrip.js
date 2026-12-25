const KEY = "manchui.signInTrip";
/** 이보다 오래 걸린 로그인은 서버도 받지 않는다 (로그인 10분 + 돌아온 뒤 5분) */
const TRIP_MS = 15 * 60 * 1000;

/**
 * 로그인 회사(카카오 · 구글 · Apple)에 다녀온 결과는 주소에 적혀 온다 (?error=… · ?kakaoTicket=…).
 * 이 브라우저에서 방금 다녀온 것일 때만 받는다: 남이 주소를 만들어 보내 우리 화면에 지어낸 말을 띄우거나,
 * 여는 사람을 자기 계정으로 로그인시키지 못하게 한다.
 */
export function startSignInTrip() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* 적어 두지 못하는 브라우저: isBackFromSignIn 도 읽지 못해 막지 않는다 */
  }
}

export function isBackFromSignIn() {
  try {
    const left = Number(localStorage.getItem(KEY)) + TRIP_MS - Date.now();
    return left > 0 && left <= TRIP_MS;
  } catch {
    return true;
  }
}

export function endSignInTrip() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* 적어 둔 것이 없다 */
  }
}

/** 돌아왔을 때 보여 줄 말. 다녀온 적이 없으면 정해 둔 말(fallback) */
export function readTripMessage(message, fallback) {
  const back = isBackFromSignIn();
  endSignInTrip();
  return back ? message : fallback;
}
