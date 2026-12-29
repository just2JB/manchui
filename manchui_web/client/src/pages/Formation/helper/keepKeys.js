/**
 * 도우미 창의 onKeyDown: 누른 키를 뒤의 편집기로 넘기지 않고 (스페이스로 재생, Delete 로 삭제),
 * Tab 은 창 안에서만 돈다
 */
export function keepKeys(event) {
  event.stopPropagation();
  if (event.key !== "Tab") return;
  const box = event.currentTarget;
  const stops = [...box.querySelectorAll("button:not(:disabled), input")];
  const at = document.activeElement;
  const [edge, next] = event.shiftKey ? [stops[0], stops.at(-1)] : [stops.at(-1), stops[0]];
  if (at !== edge && !(event.shiftKey && at === box)) return;
  event.preventDefault();
  next?.focus();
}
