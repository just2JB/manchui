/** 3D 설정 창을 기준점 아래 가운데에 (화면 밖으로 안 나가게) */
export function placePanel(panel, host, x, y) {
  if (!panel || !host) return;
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  const W = host.clientWidth;
  const H = host.clientHeight;
  let left = Math.min(Math.max(8, x - w / 2), W - w - 8);
  let top = y + 10;
  if (top + h > H - 8) top = Math.max(8, y - h - 10); // 아래 자리가 없으면 위로
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  panel.style.visibility = "visible";
}
