import React, { useLayoutEffect, useRef } from "react";

/** 내용의 높이가 바뀌면 담은 칸이 부드럽게 늘고 준다 (helper.css .fmGrow) */
const Grow = ({ children }) => {
  const boxRef = useRef(null);
  const contentRef = useRef(null);
  useLayoutEffect(() => {
    const [box, content] = [boxRef.current, contentRef.current];
    const watch = new ResizeObserver(() => {
      box.style.height = `${content.offsetHeight}px`;
    });
    watch.observe(content);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={boxRef} className="fmGrow">
      <div ref={contentRef}>{children}</div>
    </div>
  );
};

export default Grow;
