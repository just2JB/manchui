/**
 * 카카오맵 JavaScript SDK 로더.
 *
 * 공식 진입점(dapi.kakao.com/v2/maps/sdk.js)만 사용한다.
 * daumcdn.net 의 내부 스크립트(예: roughmapLoader.js)를 직접 부르는 방식은
 * 2026-11-30 이후 지원이 끝났다 (devtalk.kakao.com/t/api-daumcdn-net/152465).
 *
 * 키: VITE_KAKAO_MAP_JS_KEY (카카오 디벨로퍼스 > 앱 > 플랫폼 키 > JavaScript 키).
 * JavaScript 키는 브라우저에 노출되는 키이므로, 콘솔의 "JavaScript SDK 도메인"에
 * 서비스 도메인만 등록해 다른 사이트에서 쓰지 못하게 막아야 한다.
 */

const SDK_URL = "https://dapi.kakao.com/v2/maps/sdk.js";

let loadPromise = null;

export function getKakaoMapJsKey() {
  return (import.meta.env.VITE_KAKAO_MAP_JS_KEY ?? "").trim();
}

export function loadKakaoMaps() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("no window"));
  }
  if (window.kakao?.maps?.LatLng) return Promise.resolve(window.kakao.maps);
  if (loadPromise) return loadPromise;

  const appKey = getKakaoMapJsKey();
  if (!appKey) {
    return Promise.reject(new Error("VITE_KAKAO_MAP_JS_KEY is not set"));
  }

  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    // services: 좌표 변환(Geocoder.transCoord)용
    script.src = `${SDK_URL}?appkey=${encodeURIComponent(appKey)}&libraries=services&autoload=false`;
    script.async = true;
    script.onload = () => {
      if (!window.kakao?.maps?.load) {
        reject(new Error("Kakao Maps SDK did not initialise"));
        return;
      }
      window.kakao.maps.load(() => resolve(window.kakao.maps));
    };
    script.onerror = () => reject(new Error("Kakao Maps SDK failed to load"));
    document.head.appendChild(script);
  }).catch((err) => {
    loadPromise = null; // 다음 시도 때 다시 받도록
    throw err;
  });

  return loadPromise;
}
