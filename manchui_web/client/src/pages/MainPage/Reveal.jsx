import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import TypeText from "../../components/TypeText/TypeText";

const EASE = [0.22, 1, 0.36, 1];
/** 스캔: 처음엔 빠르게, 끝에서 살짝 늦춰 멈춘다 */
const SCAN = [0.65, 0, 0.35, 1];

/**
 * 스크롤로 화면에 들어올 때 나타나는 방식.
 * up: 아래에서 올라옴 · left/right: 옆에서 밀려옴 · mask: 아래에서 잘려 있다가 올라옴
 * blur: 흐릿했다가 또렷해짐 · pop: 작게 있다가 튀어나옴 · tilt: 살짝 기울어 있다가 바로 섬
 */
const VARIANTS = {
  up: { hidden: { opacity: 0, y: 28 }, shown: { opacity: 1, y: 0 } },
  left: { hidden: { opacity: 0, x: -56 }, shown: { opacity: 1, x: 0 } },
  right: { hidden: { opacity: 0, x: 56 }, shown: { opacity: 1, x: 0 } },
  mask: {
    hidden: { y: "110%" },
    shown: { y: "0%" },
  },
  blur: {
    hidden: { opacity: 0, filter: "blur(12px)", scale: 1.04 },
    shown: { opacity: 1, filter: "blur(0px)", scale: 1 },
  },
  pop: { hidden: { opacity: 0, scale: 0.86, y: 12 }, shown: { opacity: 1, scale: 1, y: 0 } },
  tilt: {
    hidden: { opacity: 0, rotate: -2, x: -32, filter: "blur(4px)" },
    shown: { opacity: 1, rotate: 0, x: 0, filter: "blur(0px)" },
  },
  spread: {
    hidden: { opacity: 0, letterSpacing: "0.6em" },
    shown: { opacity: 1, letterSpacing: "0.2em" },
  },
};

export function Reveal({
  as = "div",
  variant = "up",
  delay = 0,
  duration = 0.7,
  amount = 0.3,
  children,
  ...rest
}) {
  const calm = useReducedMotion();
  const Comp = motion[as] ?? motion.div;
  const v = VARIANTS[variant] ?? VARIANTS.up;
  const transition =
    variant === "pop"
      ? { type: "spring", stiffness: 260, damping: 18, delay }
      : { duration, delay, ease: EASE };
  if (variant === "chars") {
    // 한 글자씩 제 칸 아래에 숨어 있다가 차례로 올라온다 (화면 읽기에는 문장 그대로)
    const text = String(children);
    return (
      <Comp
        initial={calm ? false : "hidden"}
        whileInView="shown"
        viewport={{ once: true, amount }}
        variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.08, delayChildren: delay } } }}
        {...rest}
      >
        <span className="typeText-sr">{text}</span>
        {Array.from(text).map((char, i) => (
          <span key={i} className="reveal-char" aria-hidden="true">
            <motion.span
              className="reveal-char__inner"
              variants={{ hidden: { y: "110%" }, shown: { y: "0%", transition: { duration, ease: EASE } } }}
            >
              {char === " " ? "\u00a0" : char}
            </motion.span>
          </span>
        ))}
      </Comp>
    );
  }
  if (variant === "wipe") {
    // 스캔선이 왼쪽에서 오른쪽으로 지나가며 지나간 자리만큼 글자가 드러나고, 끝에 닿으면 선이 꺼진다
    return (
      <Comp
        initial={calm ? false : "hidden"}
        whileInView="shown"
        viewport={{ once: true, amount }}
        variants={{ hidden: {}, shown: {} }}
        {...rest}
      >
        <span className="reveal-wipe">
          <motion.span
            className="reveal-wipe__text"
            variants={{
              hidden: { clipPath: "inset(0 100% 0 0)" },
              shown: { clipPath: "inset(0 0% 0 0)", transition: { duration, delay, ease: SCAN } },
            }}
          >
            {children}
          </motion.span>
          <motion.span
            className="reveal-wipe__scan"
            aria-hidden="true"
            variants={{
              hidden: { x: "-100%", opacity: 1 },
              shown: {
                x: "0%",
                opacity: [1, 1, 0],
                transition: {
                  x: { duration, delay, ease: SCAN },
                  opacity: { duration: duration + 0.25, delay, times: [0, 0.8, 1] },
                },
              },
            }}
          />
        </span>
      </Comp>
    );
  }
  if (variant === "mask") {
    // 바깥(보이는 칸)이 화면에 들어오는지 보고, 안쪽 글자만 아래에서 올린다
    const { className, ...others } = rest;
    return (
      <Comp
        initial={calm ? false : "hidden"}
        whileInView="shown"
        viewport={{ once: true, amount }}
        variants={{ hidden: {}, shown: {} }}
        className={`${className ?? ""} reveal-mask`}
        {...others}
      >
        <motion.span
          className="reveal-mask__inner"
          variants={{ hidden: v.hidden, shown: { ...v.shown, transition } }}
        >
          {children}
        </motion.span>
      </Comp>
    );
  }
  return (
    <Comp
      initial={calm ? false : "hidden"}
      whileInView="shown"
      viewport={{ once: true, amount }}
      variants={{ hidden: v.hidden, shown: { ...v.shown, transition } }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

/**
 * HUD 라벨: "[01] ABOUT US" 처럼 번호를 달고, 화면에 들어오면 커서와 함께 타이핑된다
 */
export function HudLabel({ as = "p", index, delay = 0, children, className, ...rest }) {
  const calm = useReducedMotion();
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  const Tag = as;
  const text = index ? `[${index}] ${children}` : String(children);
  return (
    <Tag ref={ref} className={`${className ?? ""} hud-label`} {...rest}>
      <TypeText text={text} start={seen} delay={delay} speed={24} calm={Boolean(calm)} />
    </Tag>
  );
}

/** 자식(RevealItem)을 차례로 띄우는 묶음 */
export function RevealGroup({ as = "div", stagger = 0.08, delay = 0, amount = 0.2, children, ...rest }) {
  const calm = useReducedMotion();
  const Comp = motion[as] ?? motion.div;
  return (
    <Comp
      initial={calm ? false : "hidden"}
      whileInView="shown"
      viewport={{ once: true, amount }}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

export function RevealItem({ as = "div", variant = "up", duration = 0.6, children, ...rest }) {
  const Comp = motion[as] ?? motion.div;
  const v = VARIANTS[variant] ?? VARIANTS.up;
  const transition =
    variant === "pop"
      ? { type: "spring", stiffness: 300, damping: 20 }
      : { duration, ease: EASE };
  return (
    <Comp variants={{ hidden: v.hidden, shown: { ...v.shown, transition } }} {...rest}>
      {children}
    </Comp>
  );
}
