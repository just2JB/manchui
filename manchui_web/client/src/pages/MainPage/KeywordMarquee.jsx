import { useRef } from "react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "motion/react";

const KEYWORDS = ["STREET", "HIP HOP", "K-POP", "WAACKING", "LOCKING", "POPPING", "GIRLISH", "CHOREO"];

/** 같은 묶음을 이만큼 이어 붙여 넓은 화면에서도 빈칸이 안 보이게 */
const COPIES = 4;

const wrap = (min, max, v) => {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
};

/**
 * 키워드 전광판
 * - 스크롤 속도만큼 빨라지고, 스크롤 방향을 따라 흐르는 방향이 바뀐다
 * - 빠르게 스크롤하면 글자가 살짝 기운다
 * - 마우스를 올리면 느려지고, 끌면(손가락으로 밀면) 그만큼 움직인다
 * - 단어에 마우스를 올리면 글자가 위로 굴러 색이 바뀐다
 * tone: "line"(투명 바탕 · 흰 선) | "red"(빨간 바탕)
 */
const KeywordMarquee = ({ words = KEYWORDS, baseVelocity = -1.2, tone = "line", className = "" }) => {
  const calm = useReducedMotion();
  const trackRef = useRef(null);
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const velocityFactor = useTransform(smoothVelocity, [0, 1000], [0, 4], { clamp: false });
  const skewX = useTransform(smoothVelocity, [-1800, 0, 1800], [9, 0, -9]);
  const x = useTransform(baseX, (v) => `${wrap(-100 / COPIES, 0, v)}%`);

  const direction = useRef(1);
  const speed = useRef(1);
  const hovering = useRef(false);
  const dragging = useRef(false);

  useAnimationFrame((_, delta) => {
    if (calm) return;
    // 마우스를 올리거나 끄는 중이면 천천히 멈추듯 느려진다
    const target = dragging.current ? 0 : hovering.current ? 0.2 : 1;
    speed.current += (target - speed.current) * 0.08;
    let moveBy = direction.current * baseVelocity * (delta / 1000);
    const factor = velocityFactor.get();
    if (factor < 0) direction.current = -1;
    else if (factor > 0) direction.current = 1;
    moveBy += direction.current * moveBy * factor;
    baseX.set(baseX.get() + moveBy * speed.current);
  });

  return (
    <motion.section
      className={`marquee marquee--${tone} ${className}`.trim()}
      aria-label="만취가 추는 장르"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") hovering.current = true;
      }}
      onPointerLeave={() => {
        hovering.current = false;
      }}
      onPanStart={() => {
        dragging.current = true;
      }}
      onPan={(_, info) => {
        const width = trackRef.current?.offsetWidth;
        if (width) baseX.set(baseX.get() + (info.delta.x / width) * 100);
      }}
      onPanEnd={(_, info) => {
        dragging.current = false;
        if (info.velocity.x !== 0) direction.current = info.velocity.x > 0 ? 1 : -1;
      }}
    >
      <motion.div className="marquee-track" ref={trackRef} style={calm ? undefined : { x, skewX }}>
        {Array.from({ length: COPIES }, (_, copy) => (
          <div className="marquee-group" key={copy} aria-hidden={copy > 0 ? "true" : undefined}>
            {words.map((word, i) => (
              <span className={`marquee-item ${i % 2 === 1 ? "marquee-item--outline" : ""}`} key={word}>
                <span className="marquee-word" data-text={word}>
                  <span className="marquee-word-face">{word}</span>
                </span>
                <span className="marquee-sep" aria-hidden="true">
                  ✦
                </span>
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </motion.section>
  );
};

export default KeywordMarquee;
