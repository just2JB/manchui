import { useEffect, useReducer, useRef } from "react";
import useEvent from "../../../hooks/useEvent";
import { formationTimes } from "../../ClubRoom/Team/Formation/model/formationModel";
import { k } from "../../ClubRoom/Team/Formation/model/i18n";
import { planMove, reached } from "./coach";
import { aimAt, aimOff, endPractice, showCoach, useHelper } from "./helper";
import { HELPER, setHelperSetting } from "./helperSettings";

/** 한 명 옮기기 → 사람 추가 → 대형 추가 → 여러 명 고르기 → 함께 옮기기 → 재생 → 끝 */
const ORDER = ["drag", "people", "add", "select", "group", "play"];
/** 이만큼은 있어야 할 수 있는 단계. 그 사이 사람을 지웠으면 추가부터 다시 한다 */
const NEEDS = { drag: 1, select: 2, group: 2 };

/** 한 단계를 마치고 다음을 가리키기까지 */
const PRAISE_MS = 900;
/** 두 대형 사이를 다 움직이고 나서 멈추기까지 */
const AFTER_MS = 700;
/** 마지막 대형에 멈춰 보일 때: 끝나기 이만큼 전 */
const TAIL_MS = 1800;

/** back: 사람을 추가하고 나서 돌아갈 단계 · short: 덜 했다 */
const FIRST = { step: "drag", back: null, praising: false, short: false };
/** act: "did" 해냈다 · "short" 덜 했다 · "next" 다음으로 · 단계 이름이면 그 단계로 */
function reduce(now, act) {
  if (act === "did") return { ...now, praising: true, short: false };
  if (act === "short") return now.praising ? now : { ...now, short: true };
  if (act === "next") return { ...FIRST, step: now.back ?? ORDER[ORDER.indexOf(now.step) + 1] ?? "end" };
  return { ...FIRST, step: act, back: act === "people" ? now.step : null };
}

/**
 * 첫 사용 연습. 진짜 편집기에서 직접 해 보면 다음으로 넘어간다. 연습 중이 아니면 null
 * editor: { doc, now, play, selection, view, windows, dragging, editMode, marking } (Editor.jsx) · id: 이 대형
 * 돌려주는 것: text 지금 할 일 · note 어떻게 하는지 · clip 이 단계를 보여 주는 영상 · done, count 마친 단계 수와 모두 몇 단계인지
 */
export function usePractice({ doc, now, play, selection, view, windows, dragging, editMode, marking }, id) {
  const on = useHelper((one) => one.practice === id);
  const [{ step, praising, short }, move] = useReducer(reduce, FIRST);
  const running = play.playing || play.counting;
  const last = doc.formations.length - 1;
  const many = selection.ids.size >= 2;
  /** 점선 자리로 끄는 단계에서 끌고 있다 · 빈 곳을 꾹 눌러 감싸고 있다 */
  const carrying = dragging && (step === "drag" || step === "group");
  const sweeping = useHelper((one) => one.grip) && step === "select";
  /** 이 단계의 사용법 영상을 보는 중 */
  const watching = useHelper((one) => one.clip != null);
  /** 편집 모드에서만 할 수 있는데 재생 모드로 바꿨다 */
  const strayed = !editMode && step !== "play" && step !== "end";

  /** 단계를 시작할 때의 문서 */
  const baseRef = useRef(null); // { step, doc }
  /** 끌어서 옮기는 단계: 누구를 어디까지. up: 화면에서 위로 간다 */
  const goalRef = useRef(null); // { key, to, up }
  const did = useEvent(() => {
    // 고른 사람들은 다음 단계에서 함께 옮긴다
    if (step !== "select") selection.clear();
    showCoach(null);
    aimOff(true);
    move("did");
  });

  /** 단계마다 무대를 보여 줄 때로 옮기고 가리킨다 */
  const watchedRef = useRef(false);
  const point = useEvent(() => {
    // 재생이 막 멈췄다: 되감지 않고 그대로 끝난다
    if (watchedRef.current) return;
    // 끌다 말고 다시 가리킬 때는 처음 것과 견준다
    if (baseRef.current?.step !== step) baseRef.current = { step, doc };
    view.flatten();
    if (strayed) {
      showCoach(null);
      aimAt(["to-edit"], { tap: true });
    } else if (step === "add") {
      // 대형 추가 버튼이 타임라인 가운데 선 가까이 보이게
      now.scrub(Math.max(0, formationTimes(doc)[last].end - TAIL_MS));
      aimAt(["add", "copy"], { tap: true });
    } else if (step === "play") {
      now.scrub(0);
      // 폰 가로에서 타임라인이 움직이는 사람들을 가리지 않게
      aimAt(["play"], { deck: "down", tap: true });
    } else if (step === "people") aimAt(["people", "add-dancer"], { tap: true });
    else if (step === "select") {
      showCoach({ kind: "frame" });
      aimAt(["coach-from"], { side: "top" });
    } else if (step !== "end") {
      const from = now.formation.positions;
      const ids = step === "drag" ? doc.dancers.slice(0, 1).map((one) => one.id) : [...selection.ids];
      const key = [step, now.formation.id, ...ids].join();
      // 덜 갔으면 같은 자리까지 이어서 끈다
      if (goalRef.current?.key !== key) {
        const to = planMove(from, ids, doc.stage);
        goalRef.current = { key, to, up: ids.some((one) => to[one]?.y < from[one]?.y) !== view.flipped };
      }
      const { to, up } = goalRef.current;
      showCoach({ kind: "move", from, to, held: false });
      // 가는 길을 가리지 않게 반대쪽에 앉는다
      aimAt([step === "drag" ? "dancer-0" : "dancer-on"], { side: up ? "bottom" : "top" });
    }
  });
  /** 끄는 동안 · 재생하는 동안 · 영상을 보거나 마킹을 놓는 동안에는 비켜 있는다 */
  const busy = dragging || running || sweeping || watching || marking;
  // 무대 위의 자리를 보이는 단계에서는 사람 · 대형 · 고른 것이 바뀔 때마다 (되돌리기, 다른 대형) 다시 가리킨다
  const ground = step === "drag" || step === "select" || step === "group" ? now.formation : null;
  const chosen = step === "group" ? selection.ids : null;
  useEffect(() => {
    if (on && !praising && !busy) point();
  }, [on, step, praising, busy, strayed, ground, chosen, point]);
  // 끄는 동안 도우미는 끝낼 자리에 먼저 가 있는다
  const wait = useEvent(() => {
    if (!carrying && !sweeping) {
      showCoach(null);
      aimOff();
      return;
    }
    const goal = goalRef.current;
    if (goal && carrying) showCoach({ kind: "move", from: now.formation.positions, to: goal.to, held: true });
    aimAt(["coach-to"], { side: carrying && goal?.up ? "top" : "bottom" });
  });
  useEffect(() => {
    if (on && busy && !praising) wait();
  }, [on, busy, praising, wait]);

  const { positions } = now.formation;
  useEffect(() => {
    const base = baseRef.current?.doc;
    if (!on || praising || busy || !base) return;
    if (doc.dancers.length < (NEEDS[step] ?? 0)) {
      move("people");
      return;
    }
    // 고른 것을 풀었다
    if (step === "group" && !many) {
      move("select");
      return;
    }
    const goal = goalRef.current;
    const carried = step === "drag" || step === "group";
    const done = {
      drag: goal != null && reached(positions, goal.to),
      group: goal != null && reached(positions, goal.to),
      people: doc.dancers.length > base.dancers.length,
      add: doc.formations.length > base.formations.length,
      select: many,
    }[step];
    if (done) did();
    else if (carried && doc !== base) move("short");
    // 끌다 만 것을 되돌렸다
    else if (carried && short) move(step);
  }, [on, praising, busy, step, short, doc, positions, many, did]);
  // 꾹 누르지 않고 끌어서 무대가 밀렸다 (stage/CoachLayer.jsx 가 되돌려 놓는다): 꾹 누르는 것부터라고 알려 준다
  const slips = useHelper((one) => one.slips);
  const slipped = useEvent(() => {
    if (on && step === "select") move("short");
  });
  useEffect(() => {
    if (slips) slipped();
  }, [slips, slipped]);

  const next = useEvent(() => {
    // 사람을 더한 창이 무대를 덮고 있다
    if (step === "people") windows.close("panel");
    move("next");
  });
  useEffect(() => {
    if (!praising) return undefined;
    const timer = setTimeout(next, PRAISE_MS);
    return () => clearTimeout(timer);
  }, [praising, next]);

  /* 재생: 두 번째 대형에 다 모이면 멈춘다. 그 전에 멈춰도 끝난 것으로 친다 */
  const { time } = play;
  const arrive = formationTimes(doc)[1]?.arrive ?? 0;
  const halt = useEvent(() => play.stop());
  const moving = on && step === "play" && play.playing;
  useEffect(() => {
    if (!moving) {
      // 재생하다 건너뛰었으면 이미 끝났다
      if (watchedRef.current && on) did();
      watchedRef.current = false;
      return undefined;
    }
    watchedRef.current = true;
    return time.subscribe(() => {
      if (time.get() >= arrive + AFTER_MS) halt();
    });
  }, [moving, on, time, arrive, halt, did]);

  const finish = useEvent(() => {
    windows.close("add", "panel");
    endPractice(true);
  });
  useEffect(() => {
    if (on) setHelperSetting(HELPER.met, 1);
  }, [on]);

  if (!on) return null;
  const done = step === "end" ? ORDER.length : ORDER.indexOf(step) + (praising ? 1 : 0);
  const note = praising ? k("잘했어요") : noteOf({ step, strayed, short, carrying, sweeping, running, adding: windows.shown.add != null, listing: windows.shown.panel != null });
  return { text: NAMES[step], note, clip: step === "select" || step === "group" ? "select" : null, done, count: ORDER.length, ended: step === "end", finish };
}

const NAMES = {
  drag: k("한 명 옮기기"),
  people: k("사람 추가"),
  add: k("대형 추가"),
  select: k("여러 명 고르기"),
  group: k("함께 옮기기"),
  play: k("재생"),
  end: k("연습 끝"),
};

/** 바로 지금 할 일 하나 */
function noteOf({ step, strayed, short, carrying, sweeping, running, adding, listing }) {
  if (strayed) return k("편집 누르기");
  if (carrying) return k("점선 자리에서 손 떼기");
  if (step === "drag") return short ? k("점선 자리까지 더 끌기") : k("1번을 누른 채 점선까지 끌기");
  if (step === "people") return listing ? k("댄서 추가 누르기") : k("인원 누르기");
  if (step === "add") return adding ? k("지금 대형 복제 누르기") : k("타임라인의 + 누르기");
  if (step === "select") return sweeping ? k("모두 감싸고 손 떼기") : short ? k("먼저 꾹 누른 다음 끌기") : k("빈 곳을 꾹 누른 채 끌기");
  if (step === "group") return short ? k("점선 자리까지 더 끌기") : k("고른 한 명을 점선까지 끌기");
  if (step === "play") return running ? k("두 대형 사이를 움직이는 중") : k("재생 버튼 누르기");
  return null;
}
