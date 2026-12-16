import { useEffect, useRef } from "react";
import { createLogoTear } from "./logoTear";

/** 눌렀을 때 번쩍이는 얇은 빨간 줄: [위 %, 왼쪽 %, 폭 %, 두께 px, 튀는 거리 px, 늦게 시작 s] */
const GLITCH_LINES = [
  [16, -8, 58, 2, 18, 0],
  [38, 28, 84, 1, -26, 0.05],
  [55, -12, 46, 3, 14, 0.13],
  [71, 42, 72, 2, -20, 0.02],
  [29, 8, 34, 1, 30, 0.2],
  [86, -4, 56, 2, -12, 0.09],
];

/**
 * 첫 화면 로고
 * - 마우스가 지나가면 스친 자리가 가로로 찢기듯 밀렸다가 붙는다 (logoTear.js). 스크롤을 내리면 가만히 둔다
 * - 누르면 로고 전체가 글리치
 */
const HeroLogo = ({ calm }) => {
  const rootRef = useRef(null);
  const logoRef = useRef(null);
  const canvasRef = useRef(null);
  const tearRef = useRef(null);

  useEffect(() => {
    if (calm) return undefined;
    const tear = createLogoTear({
      canvas: canvasRef.current,
      logo: logoRef.current,
      onTear: (on) => rootRef.current?.classList.toggle("is-torn", on),
    });
    tearRef.current = tear;
    return () => {
      tear.stop();
      tearRef.current = null;
    };
  }, [calm]);

  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse" || window.scrollY > 0) return;
    if (rootRef.current.classList.contains("is-glitch")) return;
    tearRef.current?.move(e, logoRef.current.getBoundingClientRect());
  };

  const onClick = () => {
    const root = rootRef.current;
    tearRef.current?.stop();
    // 클래스를 뺐다 다시 붙여 처음부터
    root.classList.remove("is-glitch");
    void root.offsetWidth;
    root.classList.add("is-glitch");
  };

  return (
    <span
      ref={rootRef}
      className="logoGlitch"
      onPointerMove={onPointerMove}
      onClick={onClick}
      onAnimationEnd={(e) => {
        // 빨간 띠(로고 모양)가 가장 늦게 끝난다
        if (e.target.classList.contains("logoGlitch__ghost")) rootRef.current.classList.remove("is-glitch");
      }}
    >
      <img ref={logoRef} className="copy-header-logo" src="/logos/longLogo.svg" alt="만취" width="1749" height="634" draggable="false" />
      <canvas ref={canvasRef} className="logoGlitch__tear" aria-hidden="true" />
      <span className="logoGlitch__ghost" aria-hidden="true" />
      {GLITCH_LINES.map(([top, left, width, h, shift, delay]) => (
        <span
          key={`${top}-${left}`}
          className="logoGlitch__line"
          aria-hidden="true"
          style={{ top: `${top}%`, left: `${left}%`, width: `${width}%`, height: h, "--shift": `${shift}px`, animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
};

export default HeroLogo;
