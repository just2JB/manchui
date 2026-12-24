const KEY = "manchui.signInTrip";

/**
 * 로그인 회사(카카오 · 구글 · Apple)에 다녀온 결과는 주소에 적혀 온다 (?error=…).
 * 이 탭에서 다녀온 것일 때만 그 말을 보여 준다: 남이 글을 지어 넣은 주소를 보내 우리 화면에 띄우지 못하게 한다.
 */
export function startSignInTrip() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* 적어 두지 못하면 돌아왔을 때 정해 둔 말로 알린다 */
  }
}

/** 돌아왔을 때 보여 줄 말. 다녀온 적이 없으면 정해 둔 말(fallback) */
export function readTripMessage(message, fallback) {
  try {
    const went = sessionStorage.getItem(KEY) === "1";
    sessionStorage.removeItem(KEY);
    return went ? message : fallback;
  } catch {
    return fallback;
  }
}
