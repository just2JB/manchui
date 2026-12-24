import React from "react";
import "./Gum.css";

/** 가운데로 갈수록 깊게 파인 모양 (폭 100, 깊이 100). 가장자리가 비치지 않게 바깥으로 20 만큼 넘친다 */
const Bite = ({ part, box, path }) => (
  <svg className="gum__bite" data-part={part} viewBox={box} preserveAspectRatio="none">
    <path d={path} />
  </svg>
);

/**
 * 길게 늘어나는 알약 모양 표시. 모서리가 둥근 두 끝과 늘어나는 몸통으로 나눠, 옮기기와 늘이기만으로 모양을 만든다
 * (폭을 바꾸면 브라우저가 혼자 움직이지 못한다). 자리는 utils/gum.js 의 createGum 으로 정한다.
 * 색은 --gum(표시) · --gum-ground(바탕: 늘어난 허리를 이 색으로 파낸다)
 */
const Gum = ({ ref, className = "" }) => (
  <span ref={ref} className={`gum ${className}`} aria-hidden="true">
    <span className="gum__whole" data-part="whole">
      <span className="gum__cap" data-part="head" />
      <span className="gum__cap" data-part="tail" />
      <span className="gum__body" data-part="body" />
      <Bite part="top" box="0 -20 100 120" path="M0 -20H100V0C68 0 82 100 50 100S32 0 0 0Z" />
      <Bite part="bottom" box="0 0 100 120" path="M0 120H100V100C68 100 82 0 50 0S32 100 0 100Z" />
    </span>
  </span>
);

export default Gum;
