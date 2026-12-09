import { useEffect, useLayoutEffect, useRef } from "react";
import { SNAP_STEP, removeMark, updateMark } from "./formationModel";
import { isTypingTarget } from "./editorStorage";

/** 간격 단축키 한 번에 좁히기 · 넓히기 배율 */
export const SPACING_IN = 0.9;
export const SPACING_OUT = 1 / 0.9;

/**
 * 대형 편집기 단축키.
 * 리스너는 한 번만 달고, 눌린 순간의 최신 값(ctx)을 ref 로 읽는다.
 * ctx: doc · editMode · history · commit · 선택/마킹 상태와 그 setter · 동작 함수들
 */
export default function useEditorShortcuts(ctx) {
  const ref = useRef(ctx);
  useLayoutEffect(() => {
    ref.current = ctx;
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      const c = ref.current;
      const { doc } = c;
      if (!doc || isTypingTarget(event.target)) return;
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
        if (event.target?.closest?.("button")) return; // 버튼 누르기와 겹치지 않게
        event.preventDefault();
        void c.togglePlay();
      } else if ((key === "[" || key === "]") && !mod) {
        event.preventDefault();
        c.changeSpacing(key === "[" ? SPACING_IN : SPACING_OUT);
      } else if (key === "t" && !mod) {
        c.tapBeat();
      } else if (key === "home" && !mod) {
        event.preventDefault();
        c.rewind();
      } else if (mod && key === "z" && !event.shiftKey) {
        event.preventDefault();
        if (c.editMode) c.history.undo();
      } else if (mod && (key === "y" || (key === "z" && event.shiftKey))) {
        event.preventDefault();
        if (c.editMode) c.history.redo();
      } else if (mod && key === "c" && c.selection.size > 0 && c.stageEditable) {
        event.preventDefault();
        c.copyPositions();
      } else if (mod && key === "v" && c.hasClipboard && c.stageEditable) {
        event.preventDefault();
        c.pastePositions();
      } else if (mod && key === "a") {
        event.preventDefault();
        c.setSelectedIds(new Set(doc.dancers.map((d) => d.id)));
      } else if (key === "escape" && c.markMode) {
        if (c.selectedMarkId) c.setSelectedMarkId(null);
        else c.setMarkMode(false);
      } else if (key.startsWith("arrow") && c.markMode && c.selectedMarkId) {
        // 고른 마킹을 화살표로 옮기기 (Shift = 크게)
        event.preventDefault();
        const mark = (doc.stage.marks ?? []).find((m) => m.id === c.selectedMarkId);
        if (mark) {
          const { dx, dy } = arrowDelta();
          c.commit(updateMark(doc, mark.id, { x: mark.x + dx, y: mark.y + dy }));
        }
      } else if ((key === "delete" || key === "backspace") && c.markMode && c.selectedMarkId) {
        event.preventDefault();
        c.commit(removeMark(doc, c.selectedMarkId));
        c.setSelectedMarkId(null);
      } else if (key === "escape") {
        if (c.stageFocus && c.selection.size === 0) c.setStageFocus(false);
        else c.setSelectedIds(new Set());
      } else if ((key === "delete" || key === "backspace") && c.selection.size > 0) {
        event.preventDefault();
        void c.removeSelected([...c.selection]);
      } else if (key.startsWith("arrow")) {
        if (c.selection.size > 0 && c.stageEditable) {
          event.preventDefault();
          const { dx, dy } = arrowDelta();
          c.nudgeSelection(dx, dy);
        } else if (key === "arrowleft" || key === "arrowright") {
          // 아무도 안 골랐으면 좌우 화살표로 대형 넘기기 (이동 중이면 앞뒤 대형으로)
          event.preventDefault();
          if (key === "arrowleft") c.selectFormation(c.currentIndex - 1);
          else c.selectFormation(c.moving ? c.currentIndex : c.currentIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
