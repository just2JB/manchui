import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { choreoQuery } from "../../../../../queries/choreoQueries";
import { whenIdle } from "../../../../../utils/whenIdle";
import { loadEditor } from "../editor/loadEditor";

/** 카드 위에 이만큼 머물면 열려는 것으로 본다 (ms). 지나가는 마우스 · 목록을 넘기는 손가락은 거른다 */
const STAY_MS = 60;

/** 목록을 보는 동안 편집기 코드를 받아 둔다 */
export function usePrefetchEditor() {
  useEffect(
    () =>
      whenIdle(() => {
        // 못 받아도 알리지 않는다. 대형을 열 때 다시 받는다
        Promise.all([import("../FormationEditor"), loadEditor()]).catch(() => {});
      }),
    [],
  );
}

/** 여는 버튼에 마우스를 올리거나 손가락을 대면 누르기 전에 그 대형을 받는다 */
export function usePrefetchChoreo(id) {
  const client = useQueryClient();
  const timer = useRef(null);
  const cancel = () => window.clearTimeout(timer.current);
  return {
    onPointerEnter: () => {
      cancel();
      timer.current = window.setTimeout(() => void client.prefetchQuery(choreoQuery(id)), STAY_MS);
    },
    onPointerLeave: cancel,
  };
}
