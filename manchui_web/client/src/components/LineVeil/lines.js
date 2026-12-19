import { tilt, watchTilt } from "../../utils/tilt";
import { ABOUT_LOGO, actSize, GATHERED, home, HOME_EXTRAS, pageSpot, relay } from "../ParticleStage/particles";
import { fragment, FRAME, FREE, FUNNEL, KNOTS, LAG, POINT, REACH, RING, SOFT, TURN, vertex } from "./lineShaders";
import { createLogoSheet, logoFragment, logoVertex } from "./logoSheet";

/** 다발마다 선의 수. 폰은 선을 덜 그린다 */
const BUNDLES = 2, LINES = 34, LINES_SMALL = 22;
/** 그 모양으로 옮겨 가는 시간 (초) */
const SECONDS = { [FREE]: 1.2, [RING]: 0.85, [FRAME]: 1.25, [POINT]: 1 };
/** 가만히 있을 때 도는 빠르기 (라디안/초) */
const SPIN = { [RING]: 7.5, [FRAME]: 0.4 };
/** 연표의 첫 점이 화면의 이 높이(위에서부터의 비율)에 올 때 선이 모이기 시작해서, 이 높이에 올 때 다 들어간다 */
const YEAR_FROM = 1.14, YEAR_TO = 0.40;
/** 첫 화면에서 이만큼 내려가기 전까지는 돌아다니는 다발이다 (화면 높이의 비율) */
const HERO = 0.7;
/** 소개의 로고가 차오르고 빠지는 시간 (초) */
const FILL_SECONDS = 0.7, DRAIN_SECONDS = 0.5;
/** 소개 칸의 위끝이 화면의 이 높이(위에서부터의 비율) 사이에 들면 로고가 차오른다. 이 밖으로 나가면 빠진다 */
const LOGO_IN = [-0.55, 0.6], LOGO_OUT = [-0.8, 0.85];
/** 로고가 차오르기 시작하거나 다 빠지는 점: 위와 아래. x 는 로고 폭에 대한 비율, off 는 로고에서 떨어진 거리 (px) */
const TOP = { x: 0.448, off: -38 }, FOOT = { x: 0.50, off: 46 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const loops = (pose) => pose === RING || pose === FRAME;
const middle = ({ left, top, width, height }) => [left + width / 2, top + height / 2, width, height];

/**
 * 캔버스에 그리기 시작한다. { setView: 보여 주는 페이지가 바뀜, stop: 치운다 }를 돌려준다.
 * 그래픽 카드가 셰이더를 준비하는 동안(첫 방문에는 몇 초) 화면은 멈추지 않고, 다 되면 선이 나타난다.
 * WebGL 이 없으면 아무것도 그리지 않고 null
 */
export function drawLines(canvas, { calm }) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl || gl.isContextLost()) return null;
  const build = (...sources) => {
    const made = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, n) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, sources[n]);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    });
    gl.linkProgram(made);
    return made;
  };
  const program = build(vertex, fragment);
  const logoProgram = calm || !ABOUT_LOGO ? null : build(logoVertex, logoFragment); // 소개의 로고도 여기서 그린다 (꺼 두면 만들지 않는다)
  const programs = [program, logoProgram].filter(Boolean);
  // 되었는지 바로 물으면 다 될 때까지 화면이 멈춘다. 멈추지 않고 물어보는 길로 묻는다
  const aside = gl.getExtension("KHR_parallel_shader_compile");
  const compiled = () => !aside || programs.every((one) => gl.getProgramParameter(one, aside.COMPLETION_STATUS_KHR));
  const works = (one) => {
    if (gl.getProgramParameter(one, gl.LINK_STATUS)) return true;
    console.warn("선 배경을 켜지 못함", gl.getProgramInfoLog(one), ...(gl.getAttachedShaders(one) ?? []).map((s) => gl.getShaderInfoLog(s)));
    return false;
  };
  let sheet = { ready: false }, u = {}, on = false;
  const findUniforms = () => Object.fromEntries(["uTime", "uLines", "uPx", "uTall", "uRise", "uShow", "uGone", "uPose", "uTwice", "uHub", "uPhase", "uOut", "uIn", "uLeft", "uFlip", "uRim", "uSize", "uLook"].map((name) => [name, gl.getUniformLocation(program, name)]));
  let lines = LINES, raf = 0, last = 0, clock = 21, blank = false;
  let view = null, width = 1, height = 1, dpr = 1;
  const look = { x: 0, y: 0 }, mouse = { x: 0, y: 0 };

  // ---------- 모양이 놓이는 자리: [가운데 x, y, 크기 …] (px). 지금 없으면 null 이고, 그러면 마지막 자리에 머문다
  const rectOf = (selector) => {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    return box?.height > 0 ? box : null;
  };
  const places = {
    free: () => [0, 0, 1, 1],
    page: () => {
      const { x, y, unit } = pageSpot(width < height);
      return [((x + 1) / 2) * width, ((1 - y) / 2) * height, height * unit, 1];
    },
    video: () => { const box = rectOf("#videos .videoPlayer"); return box && middle(box); },
    /** 첫 해의 점. 폰에는 점이 없어 첫 해의 글 위로 모인다 */
    year: () => {
      const dot = rectOf("#qna .qna-list .qna-dot"), box = dot ?? rectOf("#qna .qna-list");
      return box && [box.left + box.width / 2, dot ? box.top + box.height / 2 : box.top - 6, 1, 1];
    },
  };
  /** 사물이 뜨는 칸(home.slots)의 자리. 떠난 뒤에도 그 칸을 따라가게 칸마다 따로 둔다 */
  const reads = new WeakMap();
  const inSlot = (slot) => {
    if (!reads.has(slot)) {
      reads.set(slot, () => {
        const box = slot.box();
        if (!(box?.height > 0)) return null;
        // 화면 밖이면 바로 바깥에서 기다린다. 멀리서 오느라 늦지 않게
        return [box.left + box.width / 2, Math.min(1.35 * height, Math.max(-0.35 * height, box.top + box.height / 2)), actSize(box), 1];
      });
    }
    return reads.get(slot);
  };
  const shape = (pose, read) => ({ pose, read, hub: read() ?? [0, 0, 1, 1], slide: 0 });

  // ---------- 지금 선의 모양: from → to 로 move(0~1)만큼 옮겨 갔다
  let from = shape(FREE, places.free), to = from, move = 1;
  /** 고리가 보이는 정도 · 고리가 도는 빠르기 */
  let show = 1, spin = 0;
  let phase = [0, 0], out = [0, 0], into = [0, 0], left = 0, flip = [1, 1];

  /** 돌아다니는 다발은 첫 화면에 붙어 있어서 같이 올라간다. 화면을 벗어나면 바로 위에서 기다린다 (px) */
  const rise = () => (view === "home" ? Math.min(window.scrollY, 1.3 * height) : 0);

  /** 돌아다니는 다발 k 의 한가운데가 지나는 자리 (lineShaders.js 의 path · seen 과 같다) */
  const wander = (k, at) => {
    const s = clock * 0.23 + k * 3.1 + 0.27 + (at - 0.5) * 6.4 * flip[k], a = look.x * 0.22, b = 0.16 - look.y * 0.16;
    const x = 2.9 * Math.sin(s * 0.62 + k * 2.4) + 0.55 * Math.sin(s * 1.43 + k), y = 1.05 * Math.sin(s * 0.97 + 0.8 + k * 1.9) + 0.42 * Math.cos(s * 1.71 + k);
    const z = 1.35 * Math.cos(s * 0.79 + k * 1.3) + 0.35 * Math.sin(s * 1.9), deep = Math.cos(a) * z - Math.sin(a) * x;
    const tall = (1.175 * (width < height ? 0.95 : 1) * height) / Math.max(0.2, 5.2 - Math.cos(b) * deep - Math.sin(b) * y);
    return [width / 2 + (Math.cos(a) * x + Math.sin(a) * z + (width >= height ? 0.55 : 0)) * tall, height / 2 - rise() - (Math.cos(b) * y - Math.sin(b) * deep) * tall];
  };
  /** 고리나 테두리에서 각도 a 의 자리 */
  const around = ({ pose, hub: [x, y, w, h] }, a) => {
    if (pose === RING) {
      const c = 0.42 * Math.cos(a), s = 0.42 * Math.sin(a) * Math.sin(0.46);
      return [x + w * (Math.cos(0.16) * c - Math.sin(0.16) * s), y + w * (Math.sin(0.16) * c + Math.cos(0.16) * s)];
    }
    let d = (((a / (Math.PI * 2)) % 1) + 1) % 1 * 2 * (w + h);
    if (d < w) return [x - w / 2 + d, y - h / 2];
    if ((d -= w) < h) return [x + w / 2, y - h / 2 + d];
    if ((d -= h) < w) return [x + w / 2 - d, y + h / 2];
    return [x - w / 2, y + h / 2 - (d - w)];
  };
  /** 다른 자리(point)와 꺾이지 않고 이어지는 각도. 가까운 쪽을 고른다 */
  const tangent = (one, point, leaving) => {
    let best = 0, high = -Infinity;
    for (let n = 0; n < 64; n++) {
      const a = (n / 64) * Math.PI * 2, p = around(one, a), q = around(one, a + 0.04), sign = leaving ? 1 : -1;
      const v = [(point[0] - p[0]) * sign, (point[1] - p[1]) * sign], far = Math.hypot(...v) || 1, t = [q[0] - p[0], q[1] - p[1]];
      const score = (v[0] * t[0] + v[1] * t[1]) / far / (Math.hypot(...t) || 1) - (0.6 * far) / Math.min(width, height);
      if (score > high) { high = score; best = a; }
    }
    return best;
  };

  /** 다 옮겨 갈 때까지 실이 미끄러지는 길이 */
  const whole = () => 1 + (to.pose === POINT ? FUNNEL : REACH) + (loops(from.pose) ? (Math.PI * 2) / TURN : LAG + SOFT / 2);
  const gone = () => {
    if (from.pose === RING || to.pose === POINT) return move * whole(); // 이미 돌고 있었다 · 스크롤이 끈다
    return ((move < 0.25 ? move * move * 2 : move - 0.125) / 0.875) * whole();
  };
  const go = (next) => {
    from = to;
    to = next;
    move = 0;
    if (to.pose === RING && relay.taken) { // 무대의 사물이 스스로 이어지고 있다. 선은 나서지 않는다
      move = 1;
      show = 0;
      return;
    }
    // 돌아다니는 다발은 상대와 가까운 끝으로 드나든다
    const free = from.pose === FREE ? 1 : to.pose === FREE ? 0 : null, other = free === 1 ? to.hub : from.hub;
    if (free !== null) {
      flip = [0, 1].map((k) => {
        const [near, far] = [free, 1 - free].map((at) => { const [x, y] = wander(k, at); return Math.hypot(x - other[0], y - other[1]); });
        return near <= far ? flip[k] : -flip[k];
      });
    }
    const start = [0, 1].map((k) => (from.pose === FREE ? wander(k, 1) : from.hub)), end = [0, 1].map((k) => (to.pose === FREE ? wander(k, 0) : to.hub));
    if (loops(from.pose)) out = end.map((point) => tangent(from, point, true));
    if (loops(to.pose)) into = start.map((point) => tangent(to, point, false));
    left = start[0][0] < start[1][0] ? 0 : 1;
  };
  /** 다 옮겨 갔다. 고리와 테두리는 그대로 이어서 돈다 */
  const arrive = () => {
    if (!loops(to.pose)) return;
    const total = whole();
    phase = into.map((a, k) => (loops(from.pose) ? a - out[k] + phase[k] + TURN * (total - REACH) : a + TURN * (total - SOFT / 2 - 1 - REACH)));
    spin = (TURN * total) / SECONDS[to.pose];
  };
  /** 소개의 로고: 소개 칸이 화면에 반쯤 들어오면(멈추지 않아도) 한 점에서부터 차오르고, 떠나면 한 점으로 빠진다. 첫 화면 쪽은 위, 주요 활동 쪽은 아래의 점 */
  const logo = { full: 0, on: false, gate: TOP, box: null };
  const fillLogo = (dt) => {
    const part = sheet.ready && view === "home" ? rectOf("#about") : null, box = part && rectOf("#about .about-logo");
    logo.box = box && [box.left, box.top, box.width, box.height];
    if (!box) { logo.full = 0; return; }
    const off = part.top / height;
    if (off < LOGO_OUT[0] || off > LOGO_OUT[1]) logo.on = false;
    else if (off > LOGO_IN[0] && off < LOGO_IN[1]) logo.on = true;
    if ((logo.full === 0 || logo.full === 1) && Math.abs(off) > 0.01) logo.gate = off > 0 ? TOP : FOOT;
    logo.full = clamp01(logo.full + (logo.on ? dt / FILL_SECONDS : -dt / DRAIN_SECONDS));
  };
  /** 지금 화면에서 선이 이루어야 할 모양. 붙을 것이 없는 소개 같은 곳에서는 마지막 모양대로 제자리에 남는다 */
  const station = () => {
    if (view !== "home") return shape(RING, places.page);
    if (window.scrollY < height * HERO) return shape(FREE, places.free);
    const year = places.year();
    if (year && year[1] < height * YEAR_FROM) return shape(POINT, places.year);
    const video = places.video(), slot = home.act, act = slot?.box();
    const onVideo = video && video[1] + video[3] / 2 > height * 0.12 && video[1] - video[3] / 2 < height * 0.82;
    const onAct = act?.height > 0 && act.top + act.height / 2 > height * 0.06 && act.top < height * 0.8;
    if (onAct && !(onVideo && video[1] < act.top)) return shape(RING, inSlot(slot));
    if (onVideo) return shape(FRAME, places.video);
    return to;
  };
  /** 페이지에 붙어 있는 자리를 따라간다. 자리를 옮기는 중(slide)이면 부드럽게 */
  const follow = (one, dt) => {
    const hub = one.read();
    if (!hub) return;
    one.slide = Math.max(0, one.slide - dt);
    const k = one.slide > 0 ? 1 - Math.exp(-dt * 14) : 1;
    one.hub = one.hub.map((v, n) => v + (hub[n] - v) * k);
  };
  const steer = (dt) => {
    if (relay.hold) return; // 무대의 사물이 어디로 이어질지 정하는 중
    const next = station(), waiting = from.pose === RING && relay.busy;
    if (next.pose === to.pose) {
      if (next.read !== to.read) {
        to.read = next.read;
        to.slide = to.hub[1] > 0 && to.hub[1] < height ? 0.5 : 0; // 화면 밖에 있던 고리는 새 자리에서 바로 돈다
      }
      if (to.pose === POINT) { // 내린 만큼만 들어간다. 되돌아가면 거꾸로 풀려 나온다
        const goal = clamp01((YEAR_FROM - next.hub[1] / height) / (YEAR_FROM - YEAR_TO)), most = dt / SECONDS[POINT];
        move += Math.min(most, Math.max(-most, (goal - move) * (1 - Math.exp(-dt * 9))));
        if (goal === 1 && move > 0.995) move = 1;
      } else if (move < 1 && !waiting) {
        move = Math.min(1, move + dt / SECONDS[to.pose]);
        if (move === 1) arrive();
      }
    } else if (next.pose === from.pose && move < 1) {
      move -= dt / SECONDS[to.pose];
      if (move <= 0) [from, to, move] = [to, from, 1];
    } else if (move < 1) { // 빠르게 지나가는 중: 마저 가고 나서 다음으로
      move = Math.min(1, move + (dt * 2.5) / SECONDS[to.pose]);
      if (move === 1) arrive();
    } else go(next);
    if (move < 1) follow(from, dt);
    follow(to, dt);
    if (move === 1 && loops(to.pose)) {
      spin += (SPIN[to.pose] - spin) * (1 - Math.exp(-dt * 2.5));
      phase = phase.map((a) => a + spin * dt);
    }
    // 사물이 그려지기 시작하면 고리를 거둔다. 다시 풀릴 때는 바로 보인다
    relay.gather = to.pose === RING ? move : from.pose === RING ? 1 - move : 0;
    const over = relay.busy || (to.pose === RING && relay.gather >= GATHERED && relay.taken);
    // 물음표는 연표로 내려간 만큼 풀리고, 풀린 만큼 선이 되어 나온다
    relay.loose = from.pose === RING && to.pose === POINT ? clamp01(move / 0.34) : 0;
    if (relay.loose > 0) show = relay.loose;
    else show = over ? Math.max(0, show - dt / 0.35) : Math.min(1, show + dt / 0.12);
  };
  const draw = () => {
    if (!on) return;
    const quiet = view === "home" && !HOME_EXTRAS; // 홈에서는 선 다발을 띄우지 않는다. 소개의 로고만 그린다 (ABOUT_LOGO 이면)
    const hidden = { [FREE]: view !== "home" || rise() >= height, [RING]: show < 0.004, [FRAME]: false }[to.pose] ?? true, still = quiet || (move >= 1 && hidden), nothing = still && !(logo.box && logo.full > 0);
    if (nothing && blank) return;
    blank = nothing;
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (nothing) return;
    if (logo.box && logo.full > 0) {
      const h = logo.box[3], { x: at, off } = logo.gate;
      sheet.draw(logo.box.map((v) => v * dpr), [at, off < 0 ? off / h : 1 + off / h], logo.full, [canvas.width, canvas.height], clock);
      gl.useProgram(program);
      if (still) return;
    }
    gl.uniform1f(u.uRise, rise() * dpr);
    gl.uniform1f(u.uTime, clock);
    gl.uniform1f(u.uShow, show);
    gl.uniform1f(u.uGone, move < 1 ? gone() : -1);
    gl.uniform1iv(u.uPose, [from.pose, to.pose]);
    gl.uniform4fv(u.uHub, [...from.hub, ...to.hub].map((v) => v * dpr));
    gl.uniform2fv(u.uPhase, phase.map((a) => a % (Math.PI * 2)));
    gl.uniform2fv(u.uOut, out);
    gl.uniform2fv(u.uIn, into);
    gl.uniform1f(u.uLeft, left);
    gl.uniform2fv(u.uFlip, flip);
    gl.uniform2f(u.uLook, look.x, look.y);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (KNOTS + 1) * 2, lines * BUNDLES);
  };
  const resize = () => {
    if (!on) return;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    width = w;
    height = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const small = w < 700;
    lines = small ? LINES_SMALL : LINES;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uSize, canvas.width, canvas.height);
    gl.uniform1f(u.uPx, dpr);
    gl.uniform1f(u.uLines, lines);
    gl.uniform1f(u.uTall, w < h ? 0.95 : 1);
    gl.uniform2f(u.uRim, small ? 8 : 12, small ? 5 : 9);
    blank = false;
    draw();
  };
  const onMove = (e) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = 1 - (e.clientY / window.innerHeight) * 2;
  };
  /** 셰이더가 다 되었다. 쓸 수 없으면 false */
  const begin = () => {
    if (!works(program)) return false;
    on = true;
    u = findUniforms();
    gl.useProgram(program);
    gl.uniform1i(u.uTwice, 2);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (ABOUT_LOGO && logoProgram && works(logoProgram)) sheet = createLogoSheet(gl, logoProgram, () => { if (on) document.documentElement.classList.add("lines-pour"); }); // 그릴 수 있으면 페이지의 로고를 감춘다
    settle();
    resize();
    canvas.classList.add("is-on");
    return true;
  };
  /** 홈이 아닌 데서 시작하면 모일 선이 없다. 사물이 바로 그려진다 */
  const settle = () => {
    if (view === null || view === "home") return;
    from = to = station();
    move = 1;
    show = 0;
  };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!on) {
      if (!compiled()) return;
      if (!begin() || calm) { cancelAnimationFrame(raf); return; }
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    if (view === null) { cancelAnimationFrame(raf); return; } // 선이 없는 페이지에서는 쉰다
    clock += dt;
    const lead = tilt.on ? tilt : mouse, k = 1 - Math.exp(-dt * 3);
    look.x += (lead.x - look.x) * k;
    look.y += (lead.y - look.y) * k;
    if (view !== "home" || HOME_EXTRAS) steer(dt); // 선 다발이 없는 홈에서는 모양을 따라가지 않는다 (매 프레임 자리를 재지 않게)
    if (ABOUT_LOGO) fillLogo(dt); // 로고를 끄면 소개의 자리를 재지 않는다
    draw();
  };
  const sized = new ResizeObserver(resize);
  sized.observe(canvas);
  let stopTilt = () => {};
  if (calm) window.addEventListener("scroll", draw, { passive: true });
  else {
    stopTilt = watchTilt();
    window.addEventListener("pointermove", onMove, { passive: true });
  }
  raf = requestAnimationFrame(loop);
  return {
    setView(next) {
      const first = view === null, fromQuiet = view === "home" && !HOME_EXTRAS && next !== "home";
      view = next;
      last = 0;
      if (first && on && !calm) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
      if (calm) { relay.gather = 1; draw(); return; }
      if ((first || fromQuiet) && on) settle(); // 선 다발이 없던 홈에서 오면 모일 선이 없다. 사물이 바로 그려진다
    },
    stop() {
      on = false;
      cancelAnimationFrame(raf);
      sized.disconnect();
      stopTilt();
      Object.assign(relay, { gather: 1, loose: 0 });
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", draw);
      document.documentElement.classList.remove("lines-pour");
      canvas.classList.remove("is-on");
      programs.forEach((one) => gl.deleteProgram(one));
    },
  };
}
