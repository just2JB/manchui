import React from "react";

/* 작은 무대 위 다섯 명이 대형 세 개(한 줄 → V → 두 줄)를 오가는 모습. 좌표는 viewBox 100 × 64 */
const SHAPES = [
  [[20, 32], [35, 32], [50, 32], [65, 32], [80, 32]],
  [[20, 16], [35, 28], [50, 42], [65, 28], [80, 16]],
  [[30, 22], [50, 22], [70, 22], [40, 42], [60, 42]],
];
const GRID_X = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const GRID_Y = [12, 22, 32, 42, 52];

/**
 * 대형을 불러오는 동안 보여주는 화면.
 * - 편집기(edit): 칸 눈금 위에서 사람들이 탁탁 자리를 잡고, 한 명은 고른 표시가 따라다닌다
 * - 재생 모드(play): 사람들이 부드럽게 흘러가고, 아래에서 이퀄라이저 막대가 통통 튄다
 */
const FormationLoading = ({ edit }) => {
  const label = edit ? "편집기 여는 중" : "재생 모드로 여는 중";
  return (
    <div className={`fmEditor fmEditor--message fmLoad ${edit ? "fmLoad--edit" : "fmLoad--play"}`} aria-busy="true">
      <svg className="fmLoad__stage" viewBox="0 0 100 64" role="img" aria-label={label}>
        {edit ? (
          <g className="fmLoad__grid">
            {GRID_X.map((x) => (
              <line key={`x${x}`} x1={x} y1="4" x2={x} y2="60" />
            ))}
            {GRID_Y.map((y) => (
              <line key={`y${y}`} x1="4" y1={y} x2="96" y2={y} />
            ))}
          </g>
        ) : null}
        {SHAPES[0].map((_, i) => {
          const style = {};
          SHAPES.forEach((shape, k) => {
            style[`--x${k}`] = shape[i][0];
            style[`--y${k}`] = shape[i][1];
          });
          return (
            <g key={i} className="fmLoad__dot" style={style}>
              {edit && i === 2 ? <circle r="5.2" className="fmLoad__ring" /> : null}
              <circle r="3.4" />
            </g>
          );
        })}
      </svg>
      {edit ? null : (
        // 음악이 흐르는 느낌: 통통 튀는 이퀄라이저 막대 (진행률처럼 보이지 않게)
        <div className="fmLoad__eq" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      )}
      <p className="fmLoad__label">{label}</p>
    </div>
  );
};

export default FormationLoading;
