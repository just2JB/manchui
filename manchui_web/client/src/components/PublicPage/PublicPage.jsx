import { Suspense, useState } from "react";
import { useReducedMotion } from "motion/react";
import { HudLabel, Reveal } from "../Reveal/Reveal";
import DarkVeil from "../DarkVeil/LazyDarkVeil";
import { veilState } from "../DarkVeil/veilState";
import "./publicButton.css";
import "./PublicPage.css";

/**
 * 가입 · 굿즈 · 문의 공용 틀: 왼쪽은 글, 오른쪽(폰은 위쪽)은 홈 ABOUT 과 같은 한글 로고 창.
 * 글은 홈의 섹션처럼 나온다: 라벨이 타이핑되고, 제목은 스캔선을 따라 드러나고, 내용은 하나씩 올라온다.
 */
export default function PublicPage({ label, title, children }) {
  const calm = useReducedMotion();
  // 홈에서 이미 그려 둔 배경이면 기다리지 않고 바로 보인다
  const [lit, setLit] = useState(() => veilState.warm);

  return (
    <main className="public-page">
      <div className="public-page__window" aria-hidden="true">
        {calm ? null : (
          <div className={`public-page__veil ${lit ? "is-lit" : ""}`}>
            <Suspense fallback={null}>
              <DarkVeil
                hueShift={245}
                noiseIntensity={0.28}
                scanlineIntensity={1}
                speed={0.35}
                scanlineFrequency={1}
                warpAmount={1.2}
                offsetY={-0.7}
                resolutionScale={0.5}
                fps={30}
                interactive
                rotated
                onReady={() => setLit(true)}
              />
            </Suspense>
          </div>
        )}
      </div>
      <div className="public-page__inner">
        <HudLabel>{label}</HudLabel>
        <Reveal as="h1" variant="wipe" delay={0.1} className="public-page__title">{title}</Reveal>
        <div className="public-page__content">{children}</div>
      </div>
    </main>
  );
}
