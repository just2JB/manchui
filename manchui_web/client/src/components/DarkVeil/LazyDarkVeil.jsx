import { lazy, useEffect } from "react";

/** 배경 파일을 못 받았을 때 대신 들어간다: 아무것도 그리지 않고, 기다리는 쪽에 바로 알린다 */
const NoVeil = ({ onReady }) => {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return null;
};

/** WebGL 배경(ogl 포함)은 장식이라 본문이 뜬 뒤에 따로 받는다. 못 받아도 페이지는 그대로 열린다 */
const LazyDarkVeil = lazy(() => import("./DarkVeil").catch(() => ({ default: NoVeil })));

export default LazyDarkVeil;
