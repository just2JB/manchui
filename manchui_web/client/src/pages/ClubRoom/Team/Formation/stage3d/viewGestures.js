import { isTwoPointCurve } from "../model/formationModel";
import { LONG_PRESS_MS, rectFrom } from "../stage/geometry";

/** 이보다 덜 움직였으면 누르기 (px) */
const TAP_PX = 6;
/** 방향 원의 둘레를 잡는 폭 (m) */
const RING_HIT = 0.45;
/** 숨은 기능: 같은 사람을 이 간격 안에 이만큼 누르면 */
const CHEER_TAPS = 5;
const CHEER_GAP_MS = 450;
const CHEER_MS = 4000;

const distOf = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isAdditive = (e) => e.shiftKey || e.metaKey || e.ctrlKey;

/** 방향 정하는 원: 저장 좌표 각도(0 = 관객 쪽, 90 = 관객이 볼 때 오른쪽), 45° 단위 */
const snapFacing = (vx, vy) => {
  const deg = (Math.atan2(vx, vy) * 180) / Math.PI;
  return ((Math.round(deg / 45) * 45) % 360 + 360) % 360;
};

/** 휘는 점을 옮긴 뒤의 동선. 자리는 직선 위 제자리에서 벗어난 만큼으로 적는다 */
function bendTo({ bend, slot }, dx, dy) {
  if (!isTwoPointCurve(bend)) return { dx, dy };
  return slot === 0 ? { ...bend, dx, dy } : { ...bend, dx2: dx, dy2: dy };
}

/** 고르는 영역 · 꾹 누른 자리 표시. 끄는 동안 화면 컴포넌트를 다시 그리지 않게 직접 그린다 */
function makeAreaMark(host) {
  const add = (className) => {
    const el = document.createElement("div");
    el.className = className;
    el.hidden = true;
    host.appendChild(el);
    return el;
  };
  const box = add("fm3d__marquee");
  const armed = add("fm3d__armed");
  const px = (style) => Object.fromEntries(Object.entries(style).map(([k, v]) => [k, `${v}px`]));
  const disarm = () => {
    armed.hidden = true;
    host.classList.remove("fm3d--armed");
  };
  const hide = () => {
    box.hidden = true;
    disarm();
  };
  return {
    arm({ x, y }) {
      Object.assign(armed.style, px({ left: x, top: y }));
      armed.hidden = false;
      host.classList.add("fm3d--armed");
    },
    stretch({ x, y, w, h }) {
      disarm();
      Object.assign(box.style, px({ left: x, top: y, width: w, height: h }));
      box.hidden = false;
    },
    hide,
    remove() {
      hide();
      box.remove();
      armed.remove();
    },
  };
}

/**
 * 3D 무대의 손짓: 사람 고르기 · 끌기, 동선 휘기, 방향 원 돌리기, 영역 고르기. 화면 돌리기 · 확대는 OrbitControls 가 한다.
 * scene: createScene 의 것 · getProps: 지금 Formation3D 가 받은 값 (손짓이 왔을 때 물어본다). 떼는 함수를 돌려준다
 */
export function attachGestures(scene, host, getProps) {
  const { canvas } = scene;
  const mark = makeAreaMark(host);
  const fingers = new Set();
  const cheers = new Set();
  /** 하는 중인 손짓 { kind: ring | curve | dancer | area | turn | pinch, pointerId, from, at, moved, timer, … } */
  let now = null;
  let taps = { id: null, n: 0, at: 0 };

  const spotOf = (e) => {
    const r = host.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** 손짓 시작. 화면 돌리기(turn) 말고는 그동안 화면을 멈춰 둔다 */
  const begin = (e, kind, more) => {
    const at = spotOf(e);
    now = { kind, pointerId: e.pointerId, from: at, at, moved: false, timer: null, ...more };
    if (kind === "turn") return;
    scene.lockView(true);
    canvas.setPointerCapture?.(e.pointerId);
  };

  /** 그대로 누르고 있으면 onLong. 끌기 시작하거나 떼면 타이머를 끈다 */
  const holdFor = (onLong) => {
    const g = now;
    g.timer = window.setTimeout(() => {
      g.timer = null;
      if (now !== g) return;
      navigator.vibrate?.(12);
      onLong(g);
    }, LONG_PRESS_MS);
  };

  /** 하던 손짓을 끝내고 무엇이었는지 돌려준다 (손을 떼거나, 다른 손가락이 닿거나, 브라우저가 가져갔을 때) */
  const settle = () => {
    const g = now;
    now = null;
    if (!g) return null;
    window.clearTimeout(g.timer);
    scene.lockView(false);
    mark.hide();
    if (g.kind === "ring") {
      scene.setPull(null);
      getProps().facingRing?.onRotate(null, "end");
    }
    if (g.kind === "curve" && g.moved) getProps().curve?.onEnd();
    if (g.kind === "dancer" && g.moved) getProps().drag?.onEnd();
    return g;
  };

  /* ───────── 누르기 ───────── */

  /** 원을 손가락 쪽으로 돌린다 */
  const turnRing = (e, g) => {
    const ring = scene.ringSpot;
    const p = ring && scene.floorAt(e, ring.y);
    if (!p) return;
    scene.setPull(p);
    const deg = snapFacing(p.x - ring.c.x, p.y - ring.c.y);
    if (deg === g.deg) return;
    g.deg = deg;
    getProps().facingRing?.onRotate(deg, "move");
  };

  /** 방향 원의 둘레를 잡았나 */
  const pressRing = (e) => {
    const ring = scene.ringSpot;
    const p = ring && scene.floorAt(e, ring.y);
    if (!p || Math.abs(distOf(p, ring.c) - ring.r) >= RING_HIT) return false;
    begin(e, "ring");
    getProps().facingRing?.onRotate(null, "start");
    turnRing(e, now);
    return true;
  };

  /** 동선 가운데 점: 끌어서 휘기 · 꾹 누르면 점 1개 → 2개, 2개 → 곧게 (2D 와 같게) */
  const pressCurve = (e) => {
    const handle = getProps().curve ? scene.handleAt(e) : null;
    if (!handle) return false;
    const { which, id, slot, bend, a, b } = handle;
    const two = isTwoPointCurve(bend);
    const t = !two ? 0.5 : slot === 0 ? 1 / 3 : 2 / 3;
    // mid: 휘는 점이 직선 위에 있을 때의 자리
    begin(e, "curve", { handle, mid: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, longPressed: false });
    holdFor((g) => {
      g.longPressed = true;
      const { curve } = getProps();
      if (two) curve?.onReset(which, id);
      else curve?.onSplit(which, id);
    });
    return true;
  };

  /** Shift + 끌기: 영역 고르기 (끌지 않고 떼면 더하기 · 빼기) */
  const pressArea = (e) => {
    if (!e.shiftKey || !getProps().onSelectArea) return false;
    begin(e, "area", { held: false });
    return true;
  };

  /** 사람: 화면 돌리기 대신 끌어 옮기기 (고른 사람을 누르면 고른 사람 모두) */
  const pressDancer = (e) => {
    const { drag, selectedIds } = getProps();
    const id = drag && !isAdditive(e) ? scene.dancerAt(e) : null;
    const y = id ? scene.heightOf(id) : 0;
    const start = id ? scene.floorAt(e, y) : null;
    if (!start) return false;
    begin(e, "dancer", { id, ids: selectedIds?.has?.(id) ? [...selectedIds] : [id], y, start });
    return true;
  };

  /** 빈 곳: 끌면 화면 돌리기, 꾹(0.5초) 누른 다음 끌면 영역 고르기 */
  const pressEmpty = (e) => {
    begin(e, "turn");
    if (!getProps().onSelectArea || (e.pointerType !== "touch" && e.button !== 0)) return;
    holdFor((g) => {
      Object.assign(g, { kind: "area", held: true });
      scene.lockView(true);
      mark.arm(g.from);
    });
  };

  /** 끌지 않고 뗐다: 그 자리 사람 고르기 */
  const tap = (e) => {
    const id = scene.dancerAt(e);
    getProps().onSelect?.(id, isAdditive(e));
    // 숨은 기능: 같은 사람을 빠르게 5번 누르면 만취 시그니처 포즈 (4초)
    const time = performance.now();
    const again = id && taps.id === id && time - taps.at < CHEER_GAP_MS;
    taps = { id, n: again ? taps.n + 1 : 1, at: time };
    if (!id || taps.n < CHEER_TAPS) return;
    taps = { id: null, n: 0, at: 0 };
    if (scene.isCheering(id)) return;
    scene.setCheers(id, true);
    const timer = window.setTimeout(() => {
      cheers.delete(timer);
      scene.setCheers(id, false);
    }, CHEER_MS);
    cheers.add(timer);
  };

  /* ───────── 끌기 ───────── */

  const DRAGS = {
    ring: turnRing,
    curve(e, g, first) {
      const { curve } = getProps();
      if (first) curve?.onStart();
      const p = scene.floorAt(e, 0.03);
      if (p) curve?.onMove(g.handle.which, g.handle.id, bendTo(g.handle, p.x - g.mid.x, p.y - g.mid.y));
    },
    dancer(e, g, first) {
      const { drag, selectedIds, onSelect } = getProps();
      if (first) {
        if (!selectedIds?.has?.(g.id)) onSelect?.(g.id, false);
        drag?.onStart(g.ids);
      }
      const p = scene.floorAt(e, g.y);
      if (p) drag?.onMove({ dx: p.x - g.start.x, dy: p.y - g.start.y }, g.id, g.ids);
    },
    area: (_, g) => mark.stretch(rectFrom(g.from, g.at)),
  };

  /* ───────── 포인터 ───────── */

  /**
   * 두 번째 손가락: 하던 손짓을 끝내고 확대 · 이동(OrbitControls)에 넘긴다.
   * OrbitControls 보다 먼저 받아야 그 손가락까지 세므로 host 에서 미리 듣는다
   */
  const onFinger = (e) => {
    if (e.pointerType !== "touch" || e.target !== canvas) return;
    fingers.add(e.pointerId);
    if (fingers.size < 2) return;
    settle();
    now = { kind: "pinch" };
  };

  const onDown = (e) => {
    if (now?.kind === "pinch") return;
    if (pressRing(e) || pressCurve(e) || pressArea(e) || pressDancer(e)) return;
    pressEmpty(e);
  };

  const onMove = (e) => {
    const g = now;
    if (!g || g.pointerId !== e.pointerId || g.longPressed) return;
    g.at = spotOf(e);
    const first = !g.moved;
    if (first && g.kind !== "ring" && distOf(g.at, g.from) <= TAP_PX) return;
    g.moved = true;
    window.clearTimeout(g.timer);
    DRAGS[g.kind]?.(e, g, first);
  };

  const onUp = (e) => {
    fingers.delete(e.pointerId);
    if (now?.kind === "pinch") {
      if (fingers.size === 0) now = null;
      return;
    }
    if (now?.pointerId !== e.pointerId) return;
    const { kind, moved, held, from, at } = settle();
    if (e.type === "pointercancel") return;
    if (kind === "area" && moved) getProps().onSelectArea?.(scene.dancersIn(rectFrom(from, at)));
    else if (!moved && !held && kind !== "ring" && kind !== "curve") tap(e);
  };

  host.addEventListener("pointerdown", onFinger, true);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  return () => {
    host.removeEventListener("pointerdown", onFinger, true);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
    window.clearTimeout(now?.timer);
    cheers.forEach((timer) => window.clearTimeout(timer));
    mark.remove();
  };
}
