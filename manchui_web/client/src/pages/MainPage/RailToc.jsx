import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { SCROLL_TOP_EVENT } from "../../utils/navScroll";

const TOC_SECTIONS = [
  { id: "top", label: "MANCHUI" },
  { id: "about", label: "ABOUT US" },
  { id: "session", label: "ACTIVITIES" },
  { id: "videos", label: "VIDEO" },
  { id: "awards", label: "FAQ" },
  { id: "qna", label: "HISTORY" },
  { id: "toJoin", label: "JOIN" },
];

/**
 * 왼쪽 세로 글줄 = 목차
 * - 글자를 누르면 그 섹션으로 스크롤
 * - 지금 섹션 이름이 커져 제목이 되고 릴 가운데에 온다. 섹션이 바뀔 때만 한 번 미끄러진다
 * - 끊기지 않게: 작은 글자 · 큰 글자를 둘 다 그려 두고 위치 · 크기 · 투명도(transform, opacity)만 바꾼다.
 *   글자 크기를 직접 바꾸면 매 프레임 줄 배치를 다시 계산해서 프레임이 떨어진다
 */
const RailToc = ({ visible, active }) => {
  const calm = useReducedMotion();
  const railRef = useRef(null);
  const rulerRef = useRef(null);
  /** 숨은 잣대로 잰 글자 길이: 작은 글자 · 제목 글자 · 릴 높이 */
  const [size, setSize] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const ruler = rulerRef.current;
      const rail = railRef.current;
      if (!ruler || !rail) return;
      const read = (kind) => [...ruler.querySelectorAll(`[data-size="${kind}"]`)].map((el) => el.offsetHeight);
      setSize({ small: read("small"), big: read("big"), rail: rail.clientHeight });
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const index = Math.max(0, TOC_SECTIONS.findIndex((s) => s.id === active));
  // 지금 제목만 큰 글자 길이로 쳐서 차례로 쌓는다
  let offset = 0;
  const slots = TOC_SECTIONS.map((_, i) => {
    const length = size ? (i === index ? size.big[i] : size.small[i]) : 0;
    const slot = { top: offset, length };
    offset += length;
    return slot;
  });
  const trackY = size ? size.rail / 2 - (slots[index].top + slots[index].length / 2) : 0;

  const goTo = (id) => {
    if (id === "top") {
      window.dispatchEvent(new Event(SCROLL_TOP_EVENT));
      window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  };

  return (
    <motion.nav
      ref={railRef}
      className="rail-toc"
      aria-label="홈 목차"
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: visible ? 0.4 : 0.15, ease: "easeOut" }}
      style={{ pointerEvents: visible ? undefined : "none" }}
      inert={!visible}
    >
      <div ref={rulerRef} className="rail-toc-ruler" aria-hidden="true">
        {TOC_SECTIONS.map((section) => (
          <span key={section.id}>
            <span data-size="small" className="rail-toc-label rail-toc-label--small">{section.label}</span>
            <span data-size="big" className="rail-toc-label rail-toc-label--big">{section.label}</span>
          </span>
        ))}
      </div>
      {size ? (
        <div className="rail-toc-track" style={{ transform: `translateY(${trackY}px)` }}>
          {TOC_SECTIONS.map((section, i) => {
            const isCurrent = i === index;
            // 작은 글자는 커지며 사라지고, 큰 글자는 작은 크기에서 커지며 나타난다 (반대도 같게)
            const grow = size.big[i] / size.small[i];
            return (
              <button
                type="button"
                key={section.id}
                className={`rail-toc-item${isCurrent ? " is-title" : ""}`}
                aria-current={isCurrent ? "location" : undefined}
                style={{ height: slots[i].length, transform: `translateY(${slots[i].top}px)` }}
                onClick={() => goTo(section.id)}
              >
                <span
                  className="rail-toc-label rail-toc-label--small"
                  style={{ "--k": isCurrent ? grow : 1, opacity: isCurrent ? 0 : 1 }}
                >
                  {section.label}
                </span>
                <span
                  className="rail-toc-label rail-toc-label--big"
                  aria-hidden="true"
                  style={{ "--k": isCurrent ? 1 : 1 / grow, opacity: isCurrent ? 1 : 0 }}
                >
                  {section.label}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </motion.nav>
  );
};

export default RailToc;
