import React, { useEffect, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { createScene } from "./scene";
import { attachGestures } from "./viewGestures";
import { t } from "../model/i18n";

/** 지금 자리로 한 번, 그 뒤로는 자리가 바뀔 때마다 그린다 (live 가 아니면 한 번만) */
function followPositions(frames, draw, live = true) {
  let shown = null;
  const run = () => {
    const { positions } = frames.get();
    if (positions === shown) return;
    shown = positions;
    draw(positions);
  };
  run();
  return live ? frames.subscribe(run) : undefined;
}

/**
 * 3D 보기: 무대 위 인원을 사람 모양으로 세워 본다 (끌어서 돌려 보기, 휠 · 두 손가락으로 확대).
 * 무대를 돌려 봐도 3D 는 늘 앞(관객 쪽)에서 본다.
 *
 * 받는 값은 평면 무대(FormationStage)와 같은 약속이다. 없으면 그 일을 못 한다
 * - frames: 보일 자리 (model/stageFrames.js). 재생 · 이동 중에는 화면을 다시 그리지 않고 장면에 바로 넣는다
 *   자리: { x, y, facing?(도, 0 = 관객 쪽, 시계 방향), level?(0 서기 · 1 숙이기 · 2 앉기 · 3 눕기, 이동 중엔 소수) }
 * - ghost · curves · next · nextFrom · nextCurves: 앞 · 다음 대형과 동선
 * - onSelect(id | null, 더할지) · onSelectArea(ids): Shift + 끌기, 꾹 누른 다음 끌기로 고른 사람들
 * - drag: 사람 끌어 옮기기 { onStart(ids), onMove({ dx, dy }, grabbedId, ids), onEnd() }
 * - curve: 동선 휘기 { onStart(), onMove(which, id, bend), onEnd(), onReset(which, id), onSplit(which, id) }
 *   which "prev" = 앞 대형 → 지금 · "next" = 지금 → 다음
 * - facingRing: 방향 정하는 원 { ids, facing, onRotate(deg | null, "start" | "move" | "end") } · facingPanel: 그 옆에 뜨는 설정 창
 */
const Formation3D = (props) => {
  const { stage, dancers, frames, selectedIds, ghost = null, curves = null, next = null, nextFrom = null, nextCurves = null } = props;
  const { facingRing = null, facingPanel = null } = props;
  const bendable = Boolean(props.curve);
  const hostRef = useRef(null);
  const panelRef = useRef(null);
  const sceneRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const getProps = useEvent(() => props);

  // 장면과 손짓은 한 번만 만든다
  useEffect(() => {
    const host = hostRef.current;
    const scene = createScene(host, () => panelRef.current);
    if (!scene) {
      setFailed(true);
      return undefined;
    }
    sceneRef.current = scene;
    const detach = attachGestures(scene, host, getProps);
    return () => {
      detach();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [getProps]);

  // 무대는 값이 같으면 다시 만들지 않는다 (사람을 옮겨도 문서가 새로 만들어진다)
  const stageKey = JSON.stringify(stage);
  useEffect(() => {
    sceneRef.current?.setStage(JSON.parse(stageKey));
  }, [stageKey]);

  // 사람: 모습은 사람이 바뀔 때만, 자리 · 자세는 프레임마다
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return undefined;
    scene.setPeople(dancers, frames.get().positions, selectedIds);
    return followPositions(frames, scene.placePeople);
  }, [dancers, frames, selectedIds, stageKey]);

  // 이동 중 갈 동선은 출발 자리(nextFrom)에서 그어 둔 채라, 지금 자리에 잇는 선이 있을 때만 따라간다
  const live = Boolean(ghost || (next && !nextFrom));
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return undefined;
    const ways = { dancers, ghost, curves, next, nextFrom, nextCurves, bendable };
    return followPositions(frames, (positions) => scene.setTrails(ways, positions), live);
  }, [dancers, frames, ghost, curves, next, nextFrom, nextCurves, bendable, live, stageKey]);

  const ringIds = facingRing?.ids?.join(",") ?? "";
  const ringFacing = facingRing?.facing ?? null;
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return undefined;
    const ids = ringIds ? ringIds.split(",") : [];
    return followPositions(frames, (positions) => scene.setRing(ids, ringFacing, positions), ids.length > 0);
  }, [frames, ringIds, ringFacing, stageKey]);

  return (
    <div className="fm3d" ref={hostRef} data-people={props.drag ? dancers.length : undefined}>
      {failed ? <p className="fm3d__fail">{t("이 기기에서는 3D 보기를 쓸 수 없어요")}</p> : null}
      {facingRing && facingPanel ? (
        <div ref={panelRef} className="fmFacingPanel" style={{ visibility: "hidden" }}>
          {facingPanel}
        </div>
      ) : null}
    </div>
  );
};

export default Formation3D;
