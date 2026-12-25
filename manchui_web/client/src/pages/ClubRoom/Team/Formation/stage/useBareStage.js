import { useMemo } from "react";

/** 마킹을 뺀 무대. 마킹만 바뀌면 같은 객체를 준다 (마킹을 끄는 동안 바닥까지 다시 그리지 않게) */
export function useBareStage(stage) {
  const key = JSON.stringify({ ...stage, marks: undefined });
  return useMemo(() => JSON.parse(key), [key]);
}
