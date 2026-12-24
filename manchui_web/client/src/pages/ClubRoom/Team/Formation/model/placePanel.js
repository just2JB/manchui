/**
 * 3D 설정 창을 방향 원(box: 화면 위 범위, host 기준 px) 둘레에 놓는다.
 * 아래 → 오른쪽 → 왼쪽 → 위 순서로 원 · 사람을 가리지 않고 다 들어가는 자리를 고른다.
 * 다 안 들어가면 아래에 놓고 화면 안으로 민다.
 */
const GAP = 10;
const EDGE = 8;

export function placePanel(panel, host, box) {
  if (!panel || !host || !box) return;
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  const W = host.clientWidth;
  const H = host.clientHeight;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const clampX = (x) => Math.min(Math.max(EDGE, x), W - w - EDGE);
  const clampY = (y) => Math.min(Math.max(EDGE, y), H - h - EDGE);
  const spots = [
    { left: clampX(cx - w / 2), top: box.y1 + GAP, fits: (t) => t + h <= H - EDGE },
    { left: box.x1 + GAP, top: clampY(cy - h / 2), fits: (_, l) => l + w <= W - EDGE },
    { left: box.x0 - GAP - w, top: clampY(cy - h / 2), fits: (_, l) => l >= EDGE },
    { left: clampX(cx - w / 2), top: box.y0 - GAP - h, fits: (t) => t >= EDGE },
  ];
  const spot = spots.find((s) => s.fits(s.top, s.left)) ?? { left: clampX(cx - w / 2), top: clampY(box.y1 + GAP) };
  panel.style.left = `${Math.round(spot.left)}px`;
  panel.style.top = `${Math.round(spot.top)}px`;
  panel.style.visibility = "visible";
}

/** PC · 패드에서 누른 버튼 옆에 창을 띄울 자리. 폰은 아래에서 올라오는 시트라 null */
export const anchorOf = (e) =>
  window.innerWidth >= 820 && window.innerHeight > 500 ? e.currentTarget.getBoundingClientRect() : null;
