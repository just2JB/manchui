import React, { useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";

const EASE = [0.22, 1, 0.36, 1];
/** 화면에서 선 끝이 머무는 높이 (위에서부터) */
const PEN_AT = "70%";

/** 선 한 토막: 펜 끝(reach)이 지나가는 만큼만 그어진다 */
const Seg = ({ top, height, reach, calm }) => {
  const scaleY = useTransform(reach, (r) => (calm ? 1 : Math.min(1, Math.max(0, (r - top) / height))));
  return <motion.span className="qna-seg" style={{ top, height, scaleY }} />;
};

/**
 * 주요 행적 타임라인
 * 스크롤을 내리는 만큼 선이 그어지고, 선이 닿은 해가 뜬다. 올리면 거꾸로 걷힌다.
 * 해가 뜰 때: 마름모 점 → 가지가 연도 쪽으로 뻗고 → 연도가 가운데 쪽부터 열리고 → 항목이 한 줄씩 올라온다 (CSS)
 * - PC: 가운데 세로선 + 마름모 점, 해마다 좌우 번갈아. 점 · 가지는 연도 줄 높이에
 * - 폰: 가운데 정렬, 해와 해 사이 빈칸에만 짧은 선
 */
const HistoryTimeline = ({ items, calm, renderText }) => {
  const listRef = useRef(null);
  const itemRefs = useRef([]);
  /** 해마다 세로 위치 (가운데 · 위 · 아래) */
  const [marks, setMarks] = useState([]);
  const [compact, setCompact] = useState(false);
  const [shown, setShown] = useState(calm ? items.length : 0);

  // 목록 위끝이 펜 높이에 오면 0, 아래끝이 오면 1 → 목록 안에서 펜 끝 위치(px)
  const { scrollYProgress } = useScroll({ target: listRef, offset: [`start ${PEN_AT}`, `end ${PEN_AT}`] });
  const listHeight = useRef(0);
  const rawReach = useTransform(scrollYProgress, (p) => p * listHeight.current);
  const reach = useSpring(rawReach, { stiffness: 260, damping: 40, restDelta: 0.5 });

  // 위치 재기: 글 길이 · 화면 폭이 바뀌면 다시
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const measure = () => {
      setCompact(window.matchMedia("(max-width: 767px)").matches);
      listHeight.current = list.offsetHeight;
      setMarks(
        items.map((_, i) => {
          const el = itemRefs.current[i];
          if (!el) return null;
          const top = el.offsetTop;
          // 점 · 가지는 연도 줄 가운데에
          const year = el.querySelector(".qna-q");
          const mid = year ? top + year.offsetTop + year.offsetHeight / 2 : top + el.offsetHeight / 2;
          return { top, mid, bottom: top + el.offsetHeight };
        }),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [items]);

  // 선이 닿은 해까지 띄운다 (PC는 점에 닿을 때, 폰은 글 윗부분에 닿을 때)
  const countAt = (r) => {
    if (calm) return items.length;
    let n = 0;
    marks.forEach((m) => {
      if (m && r >= (compact ? m.top + 24 : m.mid)) n += 1;
    });
    return n;
  };
  useMotionValueEvent(reach, "change", (r) => {
    const n = countAt(r);
    if (n !== shown) setShown(n);
  });
  // 재고 난 직후에도 한 번 맞춘다 (스크롤 없이 이미 지나와 있을 때)
  useLayoutEffect(() => {
    setShown(countAt(reach.get()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marks, compact, calm]);

  return (
    <div
      className={`qna-list qna-list--seq${items.length > 6 ? " qna-list--long" : ""}${calm ? " qna-list--calm" : ""}`}
      ref={listRef}
    >
      {items.map((block, i) => {
        const on = i < shown;
        return (
          <div
            key={`${block.year}-${i}`}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className={`qna-item ${on ? "is-shown" : ""}`}
          >
            <p className="qna-q">
              <span className="qna-year">{block.year}</span>
            </p>
            <p className="qna-a">
              {block.items.map((text, idx) => (
                <span className="qna-awards-line" key={`${block.year}-${idx}`} style={{ "--i": idx }}>
                  <span className="qna-awards-bullet" aria-hidden="true">
                    •
                  </span>{" "}
                  {renderText(text)}
                </span>
              ))}
            </p>
          </div>
        );
      })}
      {/* 선은 글 뒤에 둔다: 위의 해 칸들이 nth-child 순서를 그대로 쓰게 */}
      <div className="qna-lines" aria-hidden="true">
        {marks.map((m, i) => {
          if (!m) return null;
          const prev = marks[i - 1];
          const on = i < shown;
          // PC: 이전 해 가운데 → 이 해 가운데 / 폰: 이전 해 아래 → 이 해 위 (빈칸만)
          const seg = prev
            ? compact
              ? { top: prev.bottom + 8, height: Math.max(0, m.top - prev.bottom - 16) }
              : { top: prev.mid, height: m.mid - prev.mid }
            : null;
          return (
            <React.Fragment key={i}>
              {seg && seg.height > 0 ? <Seg top={seg.top} height={seg.height} reach={reach} calm={calm} /> : null}
              {!compact ? (
                <motion.span
                  className="qna-dot"
                  style={{ top: m.mid }}
                  initial={false}
                  animate={{ scale: on ? 1 : 0, rotate: on ? 45 : -45, opacity: on ? 1 : 0 }}
                  transition={{ duration: calm ? 0 : 0.3, ease: EASE }}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export default HistoryTimeline;
