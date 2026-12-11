import React, { useEffect, useRef } from "react";

/*
 * 소개 탭 시연: 편집기 화면을 줄인 작은 그림이 실제 기능처럼 움직인다 (영상 대신 SVG · CSS, 가볍게).
 * 화면에 보일 때만 움직이고, 동작 줄이기 설정이면 멈춘 그림만.
 * 모두 viewBox 120 × 72, 무대는 (4,4)–(116,52) 또는 전체.
 */

const GRID_X = [16, 28, 40, 52, 64, 76, 88, 100];
const GRID_Y = [12, 20, 28, 36, 44];

/** 보일 때만 움직이기: CSS 애니메이션은 클래스로, SVG 애니메이션은 pause/unpause */
function useVisibleMotion() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const setRunning = (on) => {
      el.classList.toggle("fmDemo--off", !on);
      if (on) el.unpauseAnimations?.();
      else el.pauseAnimations?.();
    };
    setRunning(false);
    const io = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

const Stage = ({ bottom = 52 }) => (
  <>
    <rect x="4" y="4" width="112" height={bottom - 4} rx="3" className="fmDemo__floor" />
    <g className="fmDemo__grid">
      {GRID_X.map((x) => (
        <line key={`x${x}`} x1={x} y1="4" x2={x} y2={bottom} />
      ))}
      {GRID_Y.filter((y) => y < bottom).map((y) => (
        <line key={`y${y}`} x1="4" y1={y} x2="116" y2={y} />
      ))}
    </g>
    <text x="60" y={bottom + 5.5} className="fmDemo__front">
      무대 앞
    </text>
  </>
);

/** 대형 짜기: 인원 하나를 끌어다 칸에 놓으면 딱 맞고, 고른 표시 */
export const DemoBuild = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo fmDemo--build" viewBox="0 0 120 72" aria-hidden="true">
      <Stage />
      {[
        [40, 20, "1"],
        [64, 20, "2"],
        [88, 20, "3"],
        [52, 36, "4"],
      ].map(([x, y, n]) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <circle r="4" className="fmDemo__dot" />
          <text y="1.6" className="fmDemo__num">
            {n}
          </text>
        </g>
      ))}
      <g className="fmDemo__drag">
        <circle r="6.2" className="fmDemo__ring" />
        <circle r="4" className="fmDemo__dot" />
        <text y="1.6" className="fmDemo__num">
          5
        </text>
        <path d="M2 2 L2 9.5 L4.2 7.6 L6 11 L7.4 10.3 L5.7 7 L8.6 6.8 Z" className="fmDemo__cursor" />
      </g>
    </svg>
  );
};

/** 동선 재생: 점선 동선을 따라 사람들이 움직이고, 아래 재생바가 흐른다 */
const PATHS = [
  "M28 16 C28 30 40 40 52 40",
  "M60 14 C70 18 72 26 64 30",
  "M92 16 C92 30 80 40 72 40",
  "M44 30 C38 26 36 20 40 14",
];
export const DemoPath = () => {
  const ref = useVisibleMotion();
  const timing = { dur: "3.6s", repeatCount: "indefinite" };
  return (
    <svg ref={ref} className="fmDemo" viewBox="0 0 120 72" aria-hidden="true">
      <Stage bottom={50} />
      {PATHS.map((d) => (
        <path key={d} d={d} className="fmDemo__path" />
      ))}
      {PATHS.map((d) => (
        <circle key={`d${d}`} r="4" className="fmDemo__dot">
          <animateMotion
            path={d}
            {...timing}
            calcMode="spline"
            keyPoints="0;0;1;1"
            keyTimes="0;0.2;0.7;1"
            keySplines="0 0 1 1;0.45 0 0.55 1;0 0 1 1"
          />
        </circle>
      ))}
      {/* 재생바: 대형 카드 두 장 + 이동 구간, 지나가는 재생 위치 */}
      <rect x="10" y="61" width="30" height="7" rx="2" className="fmDemo__block" />
      <rect x="44" y="63.5" width="32" height="2" rx="1" className="fmDemo__move" />
      <rect x="80" y="61" width="30" height="7" rx="2" className="fmDemo__block" />
      <line y1="58" y2="71" className="fmDemo__head">
        <animate attributeName="x1" values="10;110" {...timing} />
        <animate attributeName="x2" values="10;110" {...timing} />
      </line>
    </svg>
  );
};

/** 음원에 맞추기: 파형 위 박자선(초록), 재생 위치가 지나갈 때 1 2 3 4 */
const WAVE = Array.from({ length: 35 }, (_, i) => {
  const x = 10 + i * 3;
  const h = 4 + Math.abs(Math.sin(i * 1.7) * 9 + Math.sin(i * 0.6) * 6);
  return [x, Math.min(h, 18)];
});
export const DemoAudio = () => {
  const ref = useVisibleMotion();
  const beat = 0.5; // 초
  return (
    <svg ref={ref} className="fmDemo" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="4" y="4" width="112" height="64" rx="3" className="fmDemo__floor" />
      {WAVE.map(([x, h]) => (
        <rect key={x} x={x - 0.8} y={28 - h} width="1.6" height={h * 2} rx="0.8" className="fmDemo__wave" />
      ))}
      {[12, 24, 36, 48, 60, 72, 84, 96, 108].map((x, i) => (
        <line key={x} x1={x} x2={x} y1="8" y2="48" className={`fmDemo__beat${i % 4 === 0 ? " fmDemo__beat--bar" : ""}`} />
      ))}
      <line y1="6" y2="50" className="fmDemo__head">
        <animate attributeName="x1" values="12;108" dur={`${beat * 8}s`} repeatCount="indefinite" />
        <animate attributeName="x2" values="12;108" dur={`${beat * 8}s`} repeatCount="indefinite" />
      </line>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${42 + i * 12} 60)`}>
          <circle r="4.2" className="fmDemo__count">
            <animate
              attributeName="opacity"
              values="1;0.2"
              keyTimes="0;0.25"
              calcMode="discrete"
              dur={`${beat * 4}s`}
              begin={`${beat * i}s`}
              repeatCount="indefinite"
            />
          </circle>
          <text y="1.7" className="fmDemo__countNum">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
};

/** 템플릿: 같은 인원이 줄 → V → 원으로 한 번에 */
const T_LINE = [[22, 28], [37, 28], [52, 28], [68, 28], [83, 28], [98, 28]];
const T_V = [[24, 12], [36, 22], [48, 34], [72, 34], [84, 22], [96, 12]];
const T_CIRCLE = [[78, 28], [69, 43], [51, 43], [42, 28], [51, 13], [69, 13]];
export const DemoTemplate = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo fmDemo--template" viewBox="0 0 120 72" aria-hidden="true">
      <Stage bottom={50} />
      {T_LINE.map((_, i) => (
        <circle
          key={i}
          r="4"
          className="fmDemo__dot fmDemo__shape"
          style={{
            "--x0": T_LINE[i][0],
            "--y0": T_LINE[i][1],
            "--x1": T_V[i][0],
            "--y1": T_V[i][1],
            "--x2": T_CIRCLE[i][0],
            "--y2": T_CIRCLE[i][1],
          }}
        />
      ))}
      <rect x="27" y="58" width="20" height="10" rx="5" className="fmDemo__chipOn" />
      {[
        [37, "줄"],
        [60, "V"],
        [83, "원"],
      ].map(([x, label]) => (
        <text key={label} x={x} y="64.8" className="fmDemo__chip">
          {label}
        </text>
      ))}
    </svg>
  );
};

/** 무대 전체 보기 · 메모: 위아래 막대가 비켜나며 무대가 커지고, 메모가 붙는다 */
export const DemoView = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo fmDemo--view" viewBox="0 0 120 72" aria-hidden="true">
      <rect x="4" y="4" width="112" height="64" rx="3" className="fmDemo__floor" />
      <rect x="8" y="8" width="104" height="8" rx="2" className="fmDemo__bar fmDemo__bar--top" />
      <rect x="8" y="56" width="104" height="8" rx="2" className="fmDemo__bar fmDemo__bar--bottom" />
      <g className="fmDemo__zoom">
        <rect x="22" y="19" width="76" height="34" rx="2" className="fmDemo__inner" />
        {[
          [36, 28],
          [60, 28],
          [84, 28],
          [48, 44],
          [72, 44],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" className="fmDemo__dot" />
        ))}
        <g className="fmDemo__memo">
          <path d="M66 6 h40 a3 3 0 0 1 3 3 v8 a3 3 0 0 1 -3 3 h-26 l-4 4 l-1 -4 h-9 a3 3 0 0 1 -3 -3 v-8 a3 3 0 0 1 3 -3 z" />
          <text x="86" y="15">
            2번 반 칸 앞
          </text>
        </g>
      </g>
    </svg>
  );
};

/** 팀과 같이: 왼쪽 폰(편집)에서 옮기면 저장되고, 오른쪽 폰(팀원)에도 같은 대형이 뜬다 */
const PHONE_DOTS = [
  [12, 14],
  [24, 14],
  [36, 14],
  [18, 28],
];
const Phone = ({ x, label, moving }) => (
  <g transform={`translate(${x} 6)`}>
    <rect x="0" y="0" width="48" height="60" rx="6" className="fmDemo__phone" />
    <text x="24" y="8" className="fmDemo__phoneLabel">
      {label}
    </text>
    <rect x="4" y="11" width="40" height="38" rx="2" className="fmDemo__inner" />
    {PHONE_DOTS.map(([dx, dy]) => (
      <circle key={`${dx}-${dy}`} cx={4 + dx} cy={11 + dy - 4} r="2.6" className="fmDemo__dot" />
    ))}
    <circle r="2.6" className={`fmDemo__dot ${moving}`} />
  </g>
);
export const DemoTeam = () => {
  const ref = useVisibleMotion();
  return (
    <svg ref={ref} className="fmDemo fmDemo--team" viewBox="0 0 120 72" aria-hidden="true">
      <Phone x={6} label="곡장 · 편집" moving="fmDemo__teamMove fmDemo__teamMove--edit" />
      <Phone x={66} label="팀원 · 보기" moving="fmDemo__teamMove fmDemo__teamMove--view" />
      {/* 저장 → 전달 표시 */}
      <g className="fmDemo__sync">
        <path d="M56 36 h8" className="fmDemo__syncLine" />
        <path d="M62 33 l3 3 l-3 3" className="fmDemo__syncLine" />
      </g>
      <text x="30" y="62" className="fmDemo__saved">
        저장됨
      </text>
    </svg>
  );
};
