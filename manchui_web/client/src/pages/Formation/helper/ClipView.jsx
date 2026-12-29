import React, { useEffect, useRef } from "react";
import useEvent from "../../../hooks/useEvent";
import { isReducedMotion } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { CLIP_H, CLIP_W, clipStep } from "./clipKit";

/** 그림에 쓰는 색. 무대처럼 늘 어둡다. one ~ four 는 사람 */
const TONES = {
  floor: "#232326",
  edge: "rgba(236,236,238,0.26)",
  faint: "rgba(236,236,238,0.12)",
  soft: "rgba(236,236,238,0.42)",
  white: "#f2f2f3",
  one: "#ff655c",
  two: "#ffa64d",
  three: "#5cc3ff",
  four: "#6fdc9c",
  // 겹칠수록 진해진다
  thin: "rgba(111,220,156,0.3)",
  deep: "#c9423b",
  blue: "#38bdf8",
  ink: "#0b0b0c",
};
const shapeAt = ({ d }, ms) => (typeof d === "string" ? d : d(ms));

/**
 * 사용법 영상 하나. 프레임마다 움직이는 겹의 모양만 바로 적는다 (clipKit.js).
 * jump: { step, no } 고른 단계. no 가 바뀔 때마다 그 단계의 처음으로 · onStep(step): 지금 보이는 단계가 바뀔 때
 */
const ClipView = ({ clip, jump, onStep }) => {
  const { ms: length, steps, layers, words = [] } = clip;
  const artRef = useRef(null);
  const tell = useEvent(onStep);
  useEffect(() => {
    const paths = [...artRef.current.children];
    const moving = layers.flatMap((layer, i) => (typeof layer.d === "string" ? [] : [[layer, paths[i]]]));
    const show = (ms) => moving.forEach(([layer, path]) => path.setAttribute("d", layer.d(ms)));
    const { at, still } = steps[jump.step];
    tell(jump.step);
    if (isReducedMotion()) {
      show(still);
      return undefined;
    }
    let frame = 0;
    let start = 0;
    let step = jump.step;
    const run = (time) => {
      start ||= time - at;
      // 끝까지 간 다음 처음부터 되풀이한다
      const ms = (time - start) % length;
      show(ms);
      const now = clipStep(clip, ms);
      if (now !== step) tell(now);
      step = now;
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [clip, jump, layers, length, steps, tell]);

  return (
    <svg className="fmClip__view" viewBox={`0 0 ${CLIP_W} ${CLIP_H}`} aria-hidden="true">
      <g ref={artRef} strokeLinecap="round" strokeLinejoin="round">
        {layers.map((layer, i) => (
          <path
            key={i}
            d={shapeAt(layer, steps[jump.step].at)}
            fill={layer.fill ? TONES[layer.fill] : "none"}
            stroke={layer.stroke ? TONES[layer.stroke] : "none"}
            strokeWidth={layer.width}
            strokeDasharray={layer.dash}
          />
        ))}
      </g>
      {words.map(({ text, x, y, w }) => (
        <Word key={t(text)} text={t(text)} x={x} y={y} w={w} />
      ))}
    </svg>
  );
};

/** 글자 하나의 폭은 대략 이만큼이다 (글자 크기의 배수) */
const widthOf = (text) => [...text].reduce((sum, c) => sum + (c > "ㄱ" ? 0.95 : c === " " ? 0.3 : 0.56), 0);
const SIZE = 5.4;
/** 칸보다 길면 글자를 줄인다 */
const Word = ({ text, x, y, w }) => (
  <text x={x} y={y} fontSize={Math.min(SIZE, w / widthOf(text))} fontWeight="700" fill={TONES.white} textAnchor="middle" dominantBaseline="central">
    {text}
  </text>
);

export default ClipView;
