import { useEffect, useState } from "react";
import "./TypeText.css";

/**
 * 글자가 한 자씩 타이핑되어 나온다 (첫 화면 문구)
 * - start 가 true 이면(기본) delay 뒤에 시작, 글자마다 speed(ms)
 * - 남은 글자는 투명하게 자리만 잡아 둬서 줄 길이 · 높이가 출렁이지 않는다
 * - 화면 읽기 프로그램에는 처음부터 전체 문장을 준다
 */
const TypeText = ({ text, start = true, delay = 0, speed = 30, calm = false }) => {
  const chars = Array.from(text);
  const total = chars.length;
  const [count, setCount] = useState(calm ? total : 0);

  useEffect(() => {
    if (calm || !start) return undefined;
    let timer = 0;
    let n = 0;
    const tick = () => {
      n += 1;
      setCount(n);
      if (n < total) timer = window.setTimeout(tick, speed);
    };
    timer = window.setTimeout(tick, delay * 1000);
    return () => window.clearTimeout(timer);
  }, [start, calm, delay, speed, total]);

  const shown = calm ? total : count;
  const typing = !calm && start && shown < total;
  return (
    <>
      <span className="typeText-sr">{text}</span>
      <span className="typeText" aria-hidden="true">
        {chars.slice(0, shown).join("")}
        {typing ? <span className="typeText-caret" /> : null}
        <span className="typeText-rest">{chars.slice(shown).join("")}</span>
      </span>
    </>
  );
};

export default TypeText;
