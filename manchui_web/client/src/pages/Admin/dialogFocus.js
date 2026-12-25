/** 상세 칸 · 시트 포커스의 계산 부분 (화면 없이 시험할 수 있게 DOM 을 쓰지 않는다) */

/** 겹쳐 열린 칸 · 시트. 나중에 연 것이 위이고, Esc · Tab 은 맨 위 하나만 받는다 */
export function layerStack() {
  const layers = [];
  return {
    open(layer) {
      layers.push(layer);
    },
    close(layer) {
      const at = layers.lastIndexOf(layer);
      if (at !== -1) layers.splice(at, 1);
    },
    isTop(layer) {
      return layers.length > 0 && layers[layers.length - 1] === layer;
    },
  };
}

/** Tab 으로 갈 수 있는 것 중 지금 포커스보다 앞 · 뒤에 있는 수. precedes(el, current): el 이 앞이면 true */
export function countAround(items, current, precedes) {
  let before = 0;
  let after = 0;
  for (const el of items) {
    if (el === current) continue;
    if (precedes(el, current)) before += 1;
    else after += 1;
  }
  return { before, after };
}

/**
 * 가둔 칸에서 Tab 을 눌렀을 때 대신 옮길 곳 (items 의 번호). null 이면 브라우저 차례대로 둔다.
 * 포커스가 칸 밖이거나 잃었으면 before · after 를 0 으로 준다 → 첫 칸 · 끝 칸으로 들인다.
 */
export function trapTab({ count, before, after, backward }) {
  // 갈 곳이 없으면 (화면에서 숨은 시트) 가두지 않는다
  if (count === 0) return null;
  if (backward) return before === 0 ? count - 1 : null;
  return after === 0 ? 0 : null;
}
