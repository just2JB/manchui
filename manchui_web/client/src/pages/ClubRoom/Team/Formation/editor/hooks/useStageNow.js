import { useCallback, useMemo } from "react";
import useEvent from "../../../../../../hooks/useEvent";
import { formationLabel, formationTimes } from "../../model/formationModel";
import { createStageFrames, spotKey, spotOf, stageTrails } from "../../model/stageFrames";
import { useTicker } from "../../playback/useTicker";
import { useStageMotion } from "./useStageMotion";

/**
 * 지금 무대: 재생 위치의 대형, 보일 자리(frames)와 앞뒤 동선(trails), 다른 대형으로 옮겨 가기.
 *
 * 화면은 대형이 바뀌거나 이동이 시작 · 끝날 때만 다시 그린다. 그 사이는 무대가 frames 를 구독해 점만 옮긴다.
 * times: 대형마다의 시간 (formationTimes) · play: usePlayback 의 값 · view: useViewOptions 의 값
 */
export function useStageNow({ doc, times, play, view }) {
  const { time, endMs, playing, seek } = play;
  const { formations } = doc;
  const spot = spotOf(useTicker(time, (t) => spotKey(doc, t, times)));
  const { index, moving } = spot;
  const formation = formations[index];
  const last = formations.length - 1;

  // 누른 대형으로 옮겨 가기(jump) · 뒤집기나 붙여넣기처럼 한 번에 바뀐 자리로 옮겨 가기(tween)
  const { motion, jumpFrom, tweenFrom, stopMotion } = useStageMotion();
  const jump = motion?.kind === "jump" ? motion : null;
  const settled = !moving && !jump;
  const frames = useMemo(() => createStageFrames({ doc, times, time, motion }), [doc, times, time, motion]);

  /** 대형 i 가 다 모인 순간으로. nextDoc: 방금 바꿔서 아직 화면에 안 나온 문서 */
  const goTo = useEvent((i, nextDoc = doc) => {
    const list = formationTimes(nextDoc);
    const end = list.length - 1;
    // 방금 늘어난 대형이면 지금 끝(endMs)보다 뒤일 수 있다
    seek(list[Math.min(Math.max(0, i), end)].arrive, Math.max(endMs, list[end].end));
  });

  /** 대형 고르기 (카드 · 화살표): 동선을 보여 주며 옮겨 간다 */
  const select = useEvent((i) => {
    const target = Math.min(Math.max(0, i), last);
    if (target === index && settled) return;
    if (!playing) {
      // 바로 옆 대형으로 넘어갈 때는 휜 동선을 그대로 따라간다
      // (앞으로: 다음 대형의 곡선, 뒤로: 지금 대형의 곡선을 거꾸로. 가운데 점이 같아 그대로 쓴다)
      const along = target === index + 1 ? target : target === index - 1 ? index : null;
      jumpFrom(frames.get().positions, settled && along != null ? formations[along].curves : null);
    }
    goTo(target);
  });

  /** 다음에 고치는 자리로 부드럽게 옮겨 간다 (고치기 바로 전에 부른다) */
  const animateNext = useEvent(() => {
    if (!playing) tweenFrom(frames.get().positions);
  });
  /** 재생 위치를 끌어 옮긴다: 옮겨 가던 움직임은 멈춘다 */
  const scrub = useCallback(
    (t) => {
      stopMotion();
      seek(t);
    },
    [stopMotion, seek],
  );

  return {
    index,
    count: formations.length,
    formation,
    label: formationLabel(formation, index),
    note: formation.note?.trim() ?? "",
    /** 앞 대형에서 옮겨 오는 중 */
    moving,
    /** 한 대형에 멈춰 있다 (이동 중도, 누른 대형으로 옮겨 가는 중도 아니다) */
    settled,
    /** 다음 대형으로 움직이기 시작하는 때 */
    leaveMs: moving || index === last ? null : times[index].end,
    frames,
    trails: stageTrails({ formations, spot, jump, showGhost: view.ghost, showNext: view.next }),
    goTo,
    select,
    selectPrevious: () => select(index - 1),
    /** 이동 중이면 도착할 대형으로 */
    selectNext: () => select(moving ? index : index + 1),
    scrub,
    animateNext,
    stopMotion,
  };
}
