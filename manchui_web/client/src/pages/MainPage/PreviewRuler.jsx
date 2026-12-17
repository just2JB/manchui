import { useEffect, useRef, useState } from "react";

const WIDTH = 200;
const PAGE =
  '<script>const tell = () => parent.postMessage(innerWidth, "*"); addEventListener("resize", tell); tell();</script>';
/** 휴대폰이라고 말하지만 컴퓨터에서 돌고 있으면 개발자 도구의 휴대폰 보기다 */
const isPhonePreview = () =>
  /Android|iPhone|iPad/.test(navigator.userAgent) && /^(Win|Mac|Linux x86)/.test(navigator.platform);

/**
 * 크롬 개발자 도구의 "휴대폰 보기" 에서만 쓰는 보정. 진짜 휴대폰과 PC 에서는 아무것도 만들지 않는다.
 * 거기서는 크롬이 다른 사이트 창(유튜브)의 크기를 폰이 아니라 모니터 배율로 계산해서, 영상이 칸의 절반쯤으로 줄어 왼쪽 위에 붙는다.
 * 폭 200px 로 준 시험 창이 실제로 받은 폭을 재서, 몇 배로 키우면 되는지 onMeasure 로 알린다
 */
const PreviewRuler = ({ onMeasure }) => {
  const ref = useRef(null);
  const [needed] = useState(isPhonePreview);

  useEffect(() => {
    if (!needed) return undefined;
    const onMessage = (event) => {
      if (event.source === ref.current?.contentWindow && event.data > 0) onMeasure(WIDTH / event.data);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [needed, onMeasure]);

  return needed ? (
    <iframe
      ref={ref}
      className="videoPlayer__ruler"
      style={{ width: WIDTH }}
      sandbox="allow-scripts"
      srcDoc={PAGE}
      title="화면 배율 재기"
      aria-hidden="true"
      tabIndex={-1}
    />
  ) : null;
};

export default PreviewRuler;
