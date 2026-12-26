/**
 * 대형 앱의 스토어 주소. 출시한 뒤 웹 배포 환경 변수에 적으면 로그인 · 소개 화면의 설치 버튼이 켜진다.
 * 한쪽만 적어도 된다.
 */
const env = import.meta.env ?? {};
const STORES = [
  { key: "ios", label: "App Store", url: env.VITE_FORMATION_APP_STORE_URL },
  { key: "android", label: "Google Play", url: env.VITE_FORMATION_PLAY_STORE_URL },
];

/** 폰 · 태블릿의 종류. 컴퓨터면 null */
export function mobileOs({ userAgent = "", maxTouchPoints = 0 }) {
  if (/android/i.test(userAgent)) return "android";
  // 아이패드는 맥이라고 알려 준다: 터치가 되는 맥은 아이패드뿐이다
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return null;
}

/**
 * 이 기기에 보여 줄 스토어: 폰 · 태블릿이면 그 기기 것만, 컴퓨터면 모두.
 * open: 받을 수 있는 스토어, soon: 아직 주소가 없는 스토어의 이름
 */
export function storesFor(device, stores = STORES) {
  const os = mobileOs(device);
  const mine = stores.filter(({ key }) => !os || os === key);
  const isOpen = ({ url }) => /^https:\/\//.test(url ?? "");
  return { open: mine.filter(isOpen), soon: mine.filter((store) => !isOpen(store)).map(({ label }) => label) };
}
