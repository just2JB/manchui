import { useState } from "react";
import { SETTINGS } from "../../model/editorSettings";
import { useSavedFlag } from "../../ui/useSavedSetting";

/**
 * 무대 보기: 3D · 관객 방향(flipped) · 좌우 반전(mirrored) · 이전 대형(ghost) · 다음 대형(next).
 * 이전 · 다음 대형은 모드마다 고른 값을 따로 기억한다.
 * 이전 대형은 기본 끔 (고른 사람은 늘 보인다), 다음 대형은 재생 모드에서만 기본 켬
 */
export function useViewOptions(editMode) {
  const [view3d, setView3d] = useState(false);
  const [flipped, setFlipped] = useSavedFlag(SETTINGS.flipped);
  const [mirrored, setMirrored] = useSavedFlag(SETTINGS.mirrored);
  const [paths, setPaths] = useState({ edit: { ghost: false, next: false }, play: { ghost: false, next: true } });
  const mode = editMode ? "edit" : "play";
  const togglePath = (name) => setPaths((now) => ({ ...now, [mode]: { ...now[mode], [name]: !now[mode][name] } }));

  return {
    view3d,
    flipped,
    mirrored,
    ...paths[mode],
    toggle: {
      view3d: () => setView3d(!view3d),
      flipped: () => setFlipped(!flipped),
      mirrored: () => setMirrored(!mirrored),
      ghost: () => togglePath("ghost"),
      next: () => togglePath("next"),
    },
    /** 평면 무대로 (마킹은 평면에서 한다) */
    flatten: () => setView3d(false),
  };
}
