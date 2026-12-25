import React, { useRef } from "react";
import Gum from "../../components/Gum/Gum";
import { useNavMark } from "./useNavMark";
import "./GumTabs.css";

/**
 * 나란한 버튼 가운데 하나를 고르는 줄. 고른 버튼의 표시가 떡처럼 늘어나며 옮겨 간다.
 * active: 고른 버튼이 몇 번째인지. 표시의 색은 쓰는 쪽 CSS 의 --gum(표시) · --gum-ground(줄의 바탕)
 */
const GumTabs = ({ active, className, children, ...box }) => {
  const boxRef = useRef(null);
  const markRef = useRef(null);
  useNavMark(boxRef, markRef, active, false, "row");
  return (
    <div ref={boxRef} className={`gumTabs ${className}`} {...box}>
      <Gum ref={markRef} className="gumTabs__mark" />
      {children}
    </div>
  );
};

export default GumTabs;
