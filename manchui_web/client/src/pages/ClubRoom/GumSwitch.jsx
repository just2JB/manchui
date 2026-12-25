import React, { useLayoutEffect, useRef } from "react";
import Gum from "../../components/Gum/Gum";
import { createGum } from "../../utils/gum";
import { isReducedMotion } from "../../utils/jelly";
import "./GumSwitch.css";

/** 손잡이의 지름과, 켰을 때 옮겨 가는 거리 (px). 바탕의 크기는 GumSwitch.css */
const KNOB = 18;
const TRAVEL = 18;
const SHAPE = { thick: KNOB, corner: KNOB / 2 };
const WALLS = { start: 0, end: KNOB + TRAVEL };
const spotOf = (on) => (on ? { start: TRAVEL, end: TRAVEL + KNOB } : { start: 0, end: KNOB });

/** 켜고 끄는 스위치 그림. 손잡이가 떡처럼 늘어나며 건너간다. 누르는 것은 이 그림을 담은 버튼이다 */
const GumSwitch = ({ on }) => {
  const markRef = useRef(null);
  const gumRef = useRef(null);
  useLayoutEffect(() => {
    if (gumRef.current && !isReducedMotion()) {
      gumRef.current.move(spotOf(on), SHAPE, 5, WALLS);
      return;
    }
    gumRef.current ??= createGum(markRef.current);
    gumRef.current.place(spotOf(on), SHAPE);
  }, [on]);

  return (
    <span className="gumSwitch" data-on={on || undefined} aria-hidden="true">
      <Gum ref={markRef} className="gumSwitch__knob" />
    </span>
  );
};

export default GumSwitch;
