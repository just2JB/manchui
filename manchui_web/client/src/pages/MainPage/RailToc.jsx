import { useRef, useState } from "react";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from "motion/react";

const TOC_SECTIONS = [
  { id: "top", label: "MANCHUI" },
  { id: "about", label: "ABOUT US" },
  { id: "session", label: "ACTIVITIES" },
  { id: "awards", label: "FAQ" },
  { id: "qna", label: "HISTORY" },
  { id: "toJoin", label: "JOIN" },
];

/**
 * 왼쪽 세로 글줄 = 목차
 * - 글자를 누르면 그 섹션으로 스크롤
 * - 페이지 스크롤과 같이 움직인다: 섹션 머리가 화면 위에 오면 그 이름이 릴 가운데,
 *   두 섹션 사이에서는 두 이름 사이를 스크롤한 만큼 지나간다
 * - 이름이 가운데에 거의 맞으면 그 줄 안에서 커져 제목이 된다
 */
const RailToc = ({ visible, active }) => {
  const calm = useReducedMotion();
  const railRef = useRef(null);
  const itemRefs = useRef({});
  const y = useMotionValue(0);
  const titleRef = useRef(null);
  const [titleKey, setTitleKey] = useState(null);

  useAnimationFrame(() => {
    const rail = railRef.current;
    if (!rail) return;
    // 섹션마다 문서 위 시작 높이
    const tops = TOC_SECTIONS.map(({ id }) => {
      if (id === "top") return 0;
      const el = document.getElementById(id);
      return el ? el.getBoundingClientRect().top + window.scrollY : null;
    });
    // 지금 스크롤이 몇 번째 섹션의 어디쯤인지 (소수: 2.5 = 2번과 3번 섹션 사이 가운데)
    const at = window.scrollY + 1;
    let pos = 0;
    for (let i = 0; i < tops.length; i += 1) {
      const top = tops[i];
      const next = tops[i + 1];
      if (top == null) continue;
      if (next == null || at < next) {
        pos = next == null ? i : i + Math.min(1, Math.max(0, (at - top) / (next - top)));
        break;
      }
    }
    // 그 자리에 맞는 글자 가운데 높이 (두 글자 사이를 이어서)
    const centerOf = (i) => {
      const el = itemRefs.current[TOC_SECTIONS[i]?.id];
      return el ? el.offsetTop + el.offsetHeight / 2 : 0;
    };
    const lo = Math.floor(pos);
    const hi = Math.min(TOC_SECTIONS.length - 1, lo + 1);
    const frac = pos - lo;
    const center = centerOf(lo) + (centerOf(hi) - centerOf(lo)) * frac;
    const want = rail.clientHeight / 2 - center;
    // 살짝만 부드럽게 (스크롤에 붙어 다니되 글자가 커질 때 튀지 않게)
    y.set(calm ? want : y.get() + (want - y.get()) * 0.35);

    const nearest = Math.round(pos);
    const key = Math.abs(pos - nearest) < 0.12 ? TOC_SECTIONS[nearest].id : null;
    if (key !== titleRef.current) {
      titleRef.current = key;
      setTitleKey(key);
    }
  });

  const goTo = (id) => {
    if (id === "top") {
      window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  };

  return (
    <>
      <motion.nav
        ref={railRef}
        className="rail-toc"
        aria-label="홈 목차"
        initial={false}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.5 }}
        style={{ pointerEvents: visible ? undefined : "none" }}
        inert={!visible}
      >
        <motion.div className="rail-toc-track" style={{ y }}>
          {TOC_SECTIONS.map((section) => {
            const isCurrent = section.id === active;
            return (
              <button
                type="button"
                key={section.id}
                ref={(el) => {
                  itemRefs.current[section.id] = el;
                }}
                className={`rail-toc-item ${isCurrent ? "is-current" : ""} ${section.id === titleKey ? "is-title" : ""}`}
                aria-current={isCurrent ? "location" : undefined}
                onClick={() => goTo(section.id)}
              >
                <span className="rail-toc-text">{section.label}</span>
              </button>
            );
          })}
        </motion.div>
      </motion.nav>

    </>
  );
};

export default RailToc;
