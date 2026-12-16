/**
 * 첫 화면 로고 찢김
 * 마우스가 스친 높이의 가로 줄들이 움직인 방향으로 밀려나며 밑에 깔린 빨간 로고가 드러나고, 금방 제자리로 붙는다.
 * 빠르게 지나갈수록 크게 밀린다. 밀린 줄이 있을 때만 캔버스로 바꿔 그리고, 다 붙으면 원래 로고로 돌아간다
 */

/** 이 정도 빠르기(px/ms)면 끝까지 밀린다 · 이보다 느리면 가만히 둔다 */
const FULL_SPEED = 2.4;
const MIN_SPEED = 0.12;
/** 가장 많이 밀리는 거리: 로고 폭의 몇 배 (캔버스는 양옆으로 SIDE 만큼 더 넓다: CSS .logoGlitch__tear) */
const MAX_SHIFT = 0.052;
const SIDE = 0.08;
/** 마우스 높이에서 위아래로 영향을 받는 폭: 로고 높이의 몇 배 */
const REACH = 0.34;
/** 제자리로 붙는 데 걸리는 정도 (ms, 작을수록 빠르다) */
const SETTLE = 105;
/** 마우스가 멈추고 이만큼 지나면 계산도 쉰다 (ms) */
const IDLE = 120;

/** 로고를 가로로 자른 줄들. 높이도 밀리는 정도도 제각각이고, 몇 줄은 반대로 밀린다 */
const makeBands = (height) => {
  const bands = [];
  let top = 0;
  while (top < height) {
    const size = Math.round(height * (0.022 + Math.random() ** 2 * 0.16)) + 1;
    const pull = 0.3 + Math.random() * 0.7;
    bands.push({
      top,
      height: Math.min(height - top, size),
      pull: Math.random() < 0.22 ? -pull * 0.5 : pull,
      shift: 0,
    });
    top += size;
  }
  return bands;
};

/**
 * logo: 로고 그림(<img>)
 * onTear(true|false): 캔버스를 보일 때 · 원래 로고로 돌아갈 때
 */
export function createLogoTear({ canvas, logo, onTear }) {
  const ctx = canvas.getContext("2d");
  const white = document.createElement("canvas");
  const red = document.createElement("canvas");
  let width = 0;
  let height = 0;
  let side = 0;
  /** 화면 px → 캔버스 px */
  let ratio = 1;
  let bands = [];
  let shown = false;
  let frame = 0;
  let last = 0;
  let movedAt = 0;
  // 마우스 자리 (로고 왼쪽 위 기준, 화면 px)
  let now = null;
  let before = null;

  /** 흰 로고 · 빨간 로고를 미리 그려 둔다 (크기가 바뀌었을 때만) */
  const fit = (box) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    ratio = w / box.width;
    if (w === width && h === height) return;
    width = w;
    height = h;
    side = Math.round(w * SIDE);
    canvas.width = w + side * 2;
    canvas.height = h;
    const redFill = getComputedStyle(canvas).getPropertyValue("--brand-red-text").trim() || "#e61919";
    for (const layer of [white, red]) {
      layer.width = w;
      layer.height = h;
      layer.getContext("2d").drawImage(logo, 0, 0, w, h);
    }
    const c = red.getContext("2d");
    c.globalCompositeOperation = "source-in"; // 로고 모양만 남기고 빨갛게
    c.fillStyle = redFill;
    c.fillRect(0, 0, w, h);
    bands = makeBands(height);
  };

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const { top, height: h, shift } of bands) {
      const x = Math.round(shift);
      if (x) ctx.drawImage(red, 0, top, width, h, side, top, width, h);
      ctx.drawImage(white, 0, top, width, h, side + x, top, width, h);
    }
  };

  const show = (on) => {
    if (shown === on) return;
    shown = on;
    onTear(on);
    // 다음번에는 다른 자리가 찢어지게
    if (!on) bands = makeBands(height);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    now = null;
    before = null;
    show(false);
  };

  const tick = (time) => {
    const dt = Math.min(48, Math.max(1, time - last));
    last = time;
    const dx = now.x - before.x;
    const dy = now.y - before.y;
    before = now;
    // 위아래로 지나가도 조금은 밀린다
    const speed = (Math.abs(dx) + Math.abs(dy) * 0.5) / dt;
    const force =
      speed > MIN_SPEED ? Math.sign(dx || dy) * Math.min(1, speed / FULL_SPEED) * width * MAX_SHIFT : 0;
    const keep = Math.exp(-dt / SETTLE);
    let torn = false;
    for (const band of bands) {
      const far = (band.top + band.height / 2 - now.y * ratio) / (height * REACH);
      const hit = force * band.pull * Math.max(0, 1 - far * far);
      band.shift *= keep;
      // 밀릴 때는 바로, 돌아올 때는 천천히
      if (Math.abs(hit) > Math.abs(band.shift)) band.shift = hit;
      if (Math.abs(band.shift) >= 0.5) torn = true;
      else band.shift = 0;
    }
    if (torn) draw();
    show(torn);
    if (torn || time - movedAt < IDLE) frame = requestAnimationFrame(tick);
    else stop();
  };

  return {
    /** 로고 위에서 마우스가 움직일 때마다 부른다. box: 지금 로고 자리 */
    move(event, box) {
      if (!logo.naturalWidth) return; // 그림을 아직 못 받았을 때
      now = { x: event.clientX - box.left, y: event.clientY - box.top };
      movedAt = performance.now();
      if (frame) return;
      fit(box);
      before = now;
      last = movedAt;
      frame = requestAnimationFrame(tick);
    },
    stop,
  };
}
