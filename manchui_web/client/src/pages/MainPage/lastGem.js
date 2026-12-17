const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** 화면에서 타임라인 선 끝이 머무는 높이 (HistoryTimeline 의 PEN_AT 과 같다) */
const PEN = 0.7;
/** 달아오르는 색: 타임라인 빨강에서 선이 다 풀려 나올 때의 빨강까지 */
const COLD = [179, 0, 0], HOT = [236, 34, 27];

/**
 * 주요 행적의 마지막 마름모. 제자리에 있으면서 달아오르고, 여기서 선이 풀려 나와 댄서가 된다.
 * 폰에는 마름모가 없어서 마지막 글 아래에 하나 돋아난다
 */
export function createLastGem(svg, section) {
  const page = section.parentElement;
  const gem = svg.querySelector("[data-gem]");
  let grown = 0;

  /** dt 초만큼 나아간다. flow: 선이 풀려 나온 정도 0~1. out 의 x · y 에 마름모의 자리를 적는다 */
  return (dt, flow, out) => {
    const lastItem = [...page.querySelectorAll(".qna-item")].at(-1);
    const dots = page.querySelectorAll(".qna-lines > .qna-dot");
    const { left, top, width, height, bottom } = (dots.length ? dots[dots.length - 1] : lastItem).getBoundingClientRect();
    const x = left + width / 2, y = dots.length ? top + height / 2 : bottom + 14;
    out.x = x;
    out.y = Math.max(y, -0.2 * window.innerHeight); // 너무 멀리서 오면 선이 성기어진다

    const on = window.innerHeight * PEN > y && lastItem.classList.contains("is-shown");
    grown += ((on ? 1 : 0) - grown) * (1 - Math.exp(-dt * 9));
    const visible = grown > 0.02 && y > -20 && y < window.innerHeight + 20;
    svg.style.visibility = visible ? "visible" : "hidden";
    if (!visible) return;
    // 선이 나오는 동안 부풀었다가, 다 풀리면 본래 크기로
    const swell = 1 + 0.6 * Math.sin(Math.PI * clamp01(flow * 1.2));
    svg.style.color = `rgb(${COLD.map((v, n) => Math.round(v + (HOT[n] - v) * clamp01(flow * 3))).join(" ")})`;
    gem.setAttribute("transform", `translate(${x} ${y}) rotate(45) scale(${(dots.length ? 1 : grown) * swell})`);
  };
}
