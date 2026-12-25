import { useEffect, useLayoutEffect, useRef } from "react";
import { SNAP_STEP } from "../../model/formationModel";
import { isTypingTarget } from "../../ui/isTypingTarget";

/** 간격 단축키 한 번에 좁히기 · 넓히기 배율 */
const SPACING_IN = 0.9;
const SPACING_OUT = 1 / 0.9;

/**
 * 대형 편집기 단축키.
 * 리스너는 한 번만 달고, 눌린 순간의 최신 값(ctx)을 ref 로 읽는다.
 * ctx: Editor.jsx 가 나눠 갖는 상태와 동작 (history · play · now · selection · marks · moves · dancers …)
 */
export default function useEditorShortcuts(ctx) {
  const ref = useRef(ctx);
  useLayoutEffect(() => {
    ref.current = ctx;
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      const { history, play, now, selection, marks, moves, ...c } = ref.current;
      if (isTypingTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      // 한글 자판이면 key 가 'ㅋ' 처럼 나오므로 글자 단축키는 자판 위치(code)로 본다
      const key = event.code?.startsWith("Key") ? event.code.slice(3).toLowerCase() : event.key.toLowerCase();
      // 관객 방향을 뒤집어 보고 있으면 화살표도 화면 방향에 맞춘다
      const arrowDelta = () => {
        const step = event.shiftKey ? SNAP_STEP : 0.1;
        const sign = c.flipped ? -1 : 1;
        return {
          dx: (key === "arrowleft" ? -step : key === "arrowright" ? step : 0) * sign,
          dy: (key === "arrowup" ? -step : key === "arrowdown" ? step : 0) * sign,
        };
      };
      if (key === " " && !mod) {
        // 스페이스는 늘 재생 · 멈춤만 (버튼에 초점이 있어도 그 버튼을 누르지 않게)
        event.preventDefault();
        if (!event.repeat) void play.toggle();
      } else if ((key === "[" || key === "]") && !mod) {
        event.preventDefault();
        moves.changeSpacing(key === "[" ? SPACING_IN : SPACING_OUT);
      } else if (key === "home" && !mod) {
        event.preventDefault();
        play.rewind();
      } else if (mod && key === "z" && !event.shiftKey) {
        event.preventDefault();
        if (c.editMode) history.undo();
      } else if (mod && (key === "y" || (key === "z" && event.shiftKey))) {
        event.preventDefault();
        if (c.editMode) history.redo();
      } else if (mod && key === "c" && selection.ids.size > 0 && c.editable) {
        event.preventDefault();
        moves.copy();
      } else if (mod && key === "v" && moves.canPaste && c.editable) {
        event.preventDefault();
        moves.paste();
      } else if (mod && key === "a") {
        event.preventDefault();
        selection.set(history.doc.dancers.map((d) => d.id));
      } else if (key === "escape" && marks.on) {
        if (marks.selected) marks.select(null);
        else marks.stop();
      } else if (key.startsWith("arrow") && marks.selected) {
        // 고른 마킹을 화살표로 옮기기 (Shift = 크게)
        event.preventDefault();
        const { dx, dy } = arrowDelta();
        marks.nudge(dx, dy);
      } else if ((key === "delete" || key === "backspace") && marks.selected) {
        event.preventDefault();
        marks.remove();
      } else if (key === "escape") {
        if (c.focused && selection.ids.size === 0) c.onUnfocus();
        else selection.clear();
      } else if ((key === "delete" || key === "backspace") && selection.ids.size > 0) {
        event.preventDefault();
        void c.dancers.remove([...selection.ids]);
      } else if (key.startsWith("arrow")) {
        if (selection.ids.size > 0 && c.editable) {
          event.preventDefault();
          const { dx, dy } = arrowDelta();
          moves.nudge(dx, dy);
        } else if (key === "arrowleft" || key === "arrowright") {
          // 아무도 안 골랐으면 좌우 화살표로 대형 넘기기
          event.preventDefault();
          if (key === "arrowleft") now.selectPrevious();
          else now.selectNext();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
