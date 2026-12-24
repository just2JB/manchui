/** 입력 칸에 글을 쓰는 중이면 단축키를 받지 않는다 */
export function isTypingTarget(target) {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
}
