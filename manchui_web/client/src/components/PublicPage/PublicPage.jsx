import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import TypeText from "../TypeText/TypeText";
import "./PublicPage.css";

const DarkVeil = lazy(() => import("../DarkVeil/DarkVeil"));

/** 마우스가 있는 PC 인지 (폰 · 태블릿에서는 배경을 그리지 않는다) */
const hasMouse = () => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/** 가입·문의·굿즈 공용 틀: 영어 라벨 · 제목 · 내용만 */
export default function PublicPage({ label, title, description, children }) {
  const calm = useReducedMotion();
  const [spot] = useState(hasMouse);
  const bgRef = useRef(null);

  // 바탕은 검정. 마우스 근처만 홈의 붉은 배경이 동그랗게 비친다 (위치는 CSS 변수로만 옮긴다)
  useEffect(() => {
    if (!spot || calm) return undefined;
    const bg = bgRef.current;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      bg.style.setProperty("--mx", `${x}px`);
      bg.style.setProperty("--my", `${y}px`);
    };
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      bg.classList.add("is-lit");
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => bg.classList.remove("is-lit");
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [spot, calm]);

  return (
    <main className="public-page">
      {spot && !calm ? (
        <div className="public-page__spot" ref={bgRef} aria-hidden="true">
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
            />
          </Suspense>
        </div>
      ) : null}
      <div className="public-page__inner">
        {/* 라벨 · 제목 · 설명은 열리자마자 타이핑되고, 내용은 제목이 다 쳐질 즈음 올라온다 */}
        <header className="public-page__heading">
          <p className="public-page__label">
            <TypeText text={label} start delay={0} speed={12} calm={Boolean(calm)} />
          </p>
          <h1>
            <TypeText text={title} start delay={0.08} speed={30} calm={Boolean(calm)} />
          </h1>
          {description ? (
            <p className="public-page__description">
              {typeof description === "string" ? (
                <TypeText text={description} start delay={0.2} speed={8} calm={Boolean(calm)} />
              ) : (
                description
              )}
            </p>
          ) : null}
        </header>
        <motion.section
          className="public-page__content"
          aria-label={title}
          initial={calm ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.section>
      </div>
    </main>
  );
}
