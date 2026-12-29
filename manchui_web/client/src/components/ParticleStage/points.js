const MAGIC = 0x3354504d;
const HEAD = 32;
const BYTES = 10;

/**
 * 모델 파일을 받는다: 명암이 구워진 가벼운 면 + 선으로 놓을 점(스티치 · 속눈썹 …)
 * 머리 32바이트 [표식, 꼭짓점 수, 따로 놓는 점 수, 면 번호 수, 상자 왼쪽 아래 xyz, 상자 크기]
 * → 10바이트씩 (자리 u16×3, 방향 i8×2 팔면체, 밝기 u8 (128 = 1), 마감 3비트 + 주 조명이 드는 정도 5비트): 꼭짓점, 이어서 따로 놓는 점
 * → 면 번호 u16
 */
export async function loadModel(url) {
  // 잠깐 끊긴 것이면 한 번 더 받아 본다
  const res = await fetch(url).catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => fetch(url)));
  if (!res.ok) throw new Error(`모델 파일을 못 받음 (${res.status})`);
  const buffer = await res.arrayBuffer();
  const [magic, vn, lines, inum] = new Uint32Array(buffer, 0, 4);
  if (magic !== MAGIC) throw new Error("모델 파일이 아님");
  const [x0, y0, z0, size] = new Float32Array(buffer, 16, 4);
  const lo = [x0, y0, z0];
  const n = vn + lines;
  const words = new Uint16Array(buffer, HEAD, (n * BYTES) / 2);
  const small = new Int8Array(buffer, HEAD, n * BYTES);
  const at = new Float32Array(n * 3), facing = new Float32Array(n * 3), tone = new Float32Array(n), tag = new Uint8Array(n), lit = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) at[i * 3 + k] = (words[i * 5 + k] / 65535) * size + lo[k];
    let x = small[i * BYTES + 6] / 127, y = small[i * BYTES + 7] / 127;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    const l = Math.hypot(x, y, z) || 1;
    facing.set([x / l, y / l, z / l], i * 3);
    tone[i] = (words[i * 5 + 4] & 255) / 128;
    tag[i] = (words[i * 5 + 4] >> 8) & 7;
    lit[i] = (words[i * 5 + 4] >> 11) / 31;
  }
  return { vn, lines, at, facing, tone, tag, lit, index: new Uint16Array(buffer, HEAD + n * BYTES, inum) };
}

/** 마감: 0 회색 천 · 1 흰 천 · 2 어두운 안쪽 · 3 빨강 · 4 살결 · 5 머리카락 · 6 밝은 선 · 7 빨간 선. 빛을 받는 정도 */
export const GAIN = [1, 1.25, 0.34, 1.05, 1.55, 1, 1.7, 1.7];
/**
 * 댄서에서 또렷하게 살리는 곳: [가운데 xyz, 반지름 xyz, 그 안의 살결과 머리카락이 따라 밝아지는 정도]. 모자와 손. 여기만 조명이 모이고 나머지 몸은 어둠에 가라앉는다 (shaders.js 가 쓴다)
 */
export const FOCUS = [[[-0.04, 1.742, 0], [0.155, 0.11, 0.22], 0.3], [[0.152, 1.712, 0.05], [0.078, 0.08, 0.2], 1]];

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 이보다 점이 많은 줄만 선이 되어 날아온다. 짧은 줄은 제자리에서 그려진다 */
const LONG = 70;
/**
 * 줄을 따라 같은 걸음으로 점을 놓는 판.
 * strands: 줄마다 [첫 점, 점 수]. start 는 그 줄이 그려지기 시작하는 자리, along 은 거기서부터 줄을 따라간 만큼 0~1
 */
const trail = () => {
  const out = { at: [], facing: [], tone: [], tag: [], lit: [], start: [], along: [], kind: [], strands: [] };
  /**
   * 이어진 마디들 [{ p, n, tone, tag, lit }] 위를 step 마다 하나씩. wire 면 n 은 면의 방향이 아니라 줄의 방향.
   * dyed 면 색을 정해 둔 줄이라 lit 에 빛 대신 붉은 정도가 들어 있다 (shaders.js)
   */
  const walk = (nodes, step, wire = false, dyed = false) => {
    let total = 0;
    for (let i = 1; i < nodes.length; i++) total += far(nodes[i].p, nodes[i - 1].p);
    const size = Math.round(total / step), kind = (size > LONG ? 1 : 0) + (wire ? 2 : 0) + (dyed ? 4 : 0), first = out.tone.length;
    for (let i = 1, gone = 0, left = step * 0.5; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i], long = far(a.p, b.p);
      for (; left <= long; left += step) {
        const t = long ? left / long : 0, blend = (u, v) => u + (v - u) * t;
        for (let k = 0; k < 3; k++) { out.at.push(blend(a.p[k], b.p[k])); out.facing.push(blend(a.n[k], b.n[k])); }
        out.tone.push(blend(a.tone, b.tone));
        out.lit.push(blend(a.lit, b.lit));
        out.tag.push(t < 0.5 ? a.tag : b.tag);
        out.along.push((gone + left) / total);
        out.kind.push(kind);
      }
      left -= long;
      gone += long;
    }
    // 고리는 줄마다 다른 데서 그려지기 시작한다
    const count = out.tone.length - first;
    if (!count) return;
    const from = nodes[0] === nodes.at(-1) ? Math.floor(((out.strands.length * 0.618) % 1) * count) : 0, base = out.along[first + from];
    for (let i = first; i < first + count; i++) {
      for (let k = 0; k < 3; k++) out.start.push(from ? out.at[(first + from) * 3 + k] : nodes[0].p[k]);
      if (from) out.along[i] = (out.along[i] - base + 1) % 1;
    }
    out.strands.push([first, count]);
  };
  return { walk, done: () => ({ ...out, count: out.tone.length }) };
};

/** 모델에 따로 담긴 줄들: 이어진 꼭짓점 번호의 묶음 */
const strings = ({ vn, lines, at }) => {
  const out = [], spot = (i) => at.subarray(i * 3, i * 3 + 3);
  for (let i = vn; i < vn + lines; i++) {
    const line = out.at(-1);
    if (line && far(spot(i), spot(line.at(-1))) < 0.01) line.push(i);
    else out.push([i]);
  }
  return out;
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 사물 좌표(x 오른쪽 · y 위 · z 보는 쪽)의 조명: key 앞 위의 흰 조명 · back 왼쪽 뒤의 빨간 조명 · eye 보는 쪽 (shaders.js 의 stageLight 와 같은 방향) */
export const LIGHT = { key: [0.447, 0.744, 0.496], back: [-0.963, 0.263, 0.066], eye: [0, 0, 1] };
/**
 * 따로 담긴 줄의 색 (things.js 의 cord). u: 줄의 시작(수화기 쪽)에서 끝까지 0~1, s: 그 자리의 명암 { tone 밝기, back 빨간 조명이 닿는 정도 }
 * → { tag 마감, tone 밝기, red 붉은 정도 0~1 }
 */
export const CORDS = {
  // 몸통의 결과 같게: 잿빛 결이고, 빨간 조명이 닿는 쪽만 붉다
  grain: (u, s) => ({ tag: 1, tone: s.tone, red: s.back }),
  // 배경을 흐르는 선처럼 먹빛과 어두운 빨강이 줄을 따라 번갈아 든다
  ember: (u, s) => ({ tag: 0, tone: s.tone * 0.7, red: Math.max(smooth(0.2, 0.8, 0.5 + 0.5 * Math.sin(u * 27 + 0.6)), s.back) }),
  // 수화기 쪽은 몸통 빛, 끝으로 갈수록 짙은 빨강
  fade: (u, s) => ({ tag: 1, tone: s.tone * (1 - 0.45 * u), red: Math.max(smooth(0.1, 0.75, u), s.back) }),
};
/**
 * 꼬인 줄의 마디마다 색과 명암을 굽는다. 고리마다 바깥을 보는 방향(굽은 쪽의 반대)으로 빛을 받아,
 * 앞으로 도는 쪽은 밝고 뒤로 도는 쪽은 어둡다. 곧은 데는 고르게. light: 모델 좌표의 조명 방향
 */
const dye = (p, style, { key, back, eye } = LIGHT) => {
  const n = p.length, h = 3, bend = [], turn = [], walked = [0];
  for (let k = 1; k < n; k++) walked.push(walked[k - 1] + far(p[k], p[k - 1]));
  for (let k = 0; k < n; k++) {
    const a = p[Math.max(0, k - h)], b = p[Math.min(n - 1, k + h)], c = [0, 1, 2].map((i) => 2 * p[k][i] - a[i] - b[i]), l = Math.hypot(...c);
    bend.push(l);
    turn.push(c.map((v) => v / (l || 1)));
  }
  const most = [...bend].sort((a, b) => a - b)[Math.floor(n * 0.9)] || 1;
  return p.map((_, k) => {
    const coil = smooth(0.3, 0.6, bend[k] / most), r = turn[k];
    const lit = Math.max(0, dot(r, key)), red = smooth(0.3, 0.95, dot(r, back)), front = smooth(-0.7, 0.5, dot(r, eye));
    const shade = (0.5 + 0.7 * lit) * (0.45 + 0.55 * front);
    return CORDS[style](walked[k] / (walked[n - 1] || 1), { tone: 0.6 + (shade - 0.6) * coil, back: red * coil });
  });
};

/**
 * 결: 모양을 grain 방향으로 gap 마다 얇게 썰어 나온 등고선을 따라 점을 놓는다. 줄이 끊기지 않고 사물에 붙어 같이 돈다.
 * wire 면 모델에 따로 담긴 줄(수화기의 꼬인 줄 · 슬로건의 긴 줄)도 놓는다. 면을 썰지 않으려면 grain 에 null.
 * cord 를 주면 그 줄은 모델의 색 대신 CORDS 의 색으로 (light: 모델 좌표의 조명 방향)
 */
export function contours(model, { grain, gap, step, wire = false, cord = null, light }) {
  const { vn, at, facing, tone, tag, lit, index } = model;
  const { walk, done } = trail();
  if (wire) for (const line of strings(model)) {
    const p = line.map((i) => [...at.subarray(i * 3, i * 3 + 3)]);
    const dyed = cord && CORDS[cord] ? dye(p, cord, light) : null;
    walk(line.map((i, k) => {
      const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)], l = far(a, b) || 1;
      const look = dyed ? { tone: dyed[k].tone, lit: dyed[k].red, tag: dyed[k].tag } : { tone: tone[i], lit: lit[i], tag: tag[i] };
      return { p: p[k], n: a.map((v, c) => (b[c] - v) / l), ...look };
    }), step * 0.6, true, Boolean(dyed));
  }
  if (!grain) return done();
  const l = Math.hypot(...grain);
  const high = Float64Array.from({ length: vn }, (_, i) => (at[i * 3] * grain[0] + at[i * 3 + 1] * grain[1] + at[i * 3 + 2] * grain[2]) / l / gap + 0.50013);
  const ids = new Map(), nodes = [], next = [];
  /** 모서리가 k 번째 층을 지나는 자리 */
  const cut = (i, j, k) => {
    if (i > j) [i, j] = [j, i];
    const key = (i * vn + j) * 4096 + (k + 2048);
    let id = ids.get(key);
    if (id === undefined) {
      const t = (k - high[i]) / (high[j] - high[i]), blend = (from, c) => from[i * 3 + c] + (from[j * 3 + c] - from[i * 3 + c]) * t;
      id = nodes.length;
      ids.set(key, id);
      nodes.push({ p: [0, 1, 2].map((c) => blend(at, c)), n: [0, 1, 2].map((c) => blend(facing, c)), tone: tone[i] + (tone[j] - tone[i]) * t, lit: lit[i] + (lit[j] - lit[i]) * t, tag: t < 0.5 ? tag[i] : tag[j] });
      next.push([]);
    }
    return id;
  };
  for (let f = 0; f < index.length; f += 3) {
    const tri = [index[f], index[f + 1], index[f + 2]];
    tri.sort((i, j) => high[i] - high[j]);
    const [lo, mid, hi] = tri;
    for (let k = Math.ceil(high[lo]); k <= high[hi]; k++) {
      const a = cut(lo, hi, k), b = k <= high[mid] ? cut(lo, mid, k) : cut(mid, hi, k);
      if (a === b) continue;
      next[a].push(b);
      next[b].push(a);
    }
  }
  // 마디를 이어 한 줄로: 열린 끝에서 먼저, 남은 것은 고리
  const used = new Uint8Array(nodes.length);
  const follow = (from) => {
    const line = [];
    for (let i = from; i !== undefined; i = next[i].find((j) => !used[j])) { used[i] = 1; line.push(nodes[i]); }
    if (next[from].length > 1 && line.length > 2) line.push(line[0]);
    let long = 0;
    for (let i = 1; i < line.length; i++) long += far(line[i].p, line[i - 1].p);
    if (long > gap * 0.8) walk(line, step);
  };
  for (let i = 0; i < nodes.length; i++) if (!used[i] && next[i].length === 1) follow(i);
  for (let i = 0; i < nodes.length; i++) if (!used[i]) follow(i);
  return done();
}

/**
 * 로고: 속은 비우고 테두리만. 앞에 한 줄(1), 두께는 그 테두리를 뒤로 겹쳐 놓은 빨간 줄(3).
 * band: 앞 테두리 바로 뒤의 가는 띠 (wide: 반 너비). 뒤의 줄이 앞 테두리 위로 비치지 않게 가린다
 */
export function logoLines(model, { step, rows, wide = step * 1.5 }) {
  const { vn, at } = model;
  const { walk, done } = trail();
  let deep = 0;
  for (let i = 2; i < vn * 3; i += 3) deep = Math.min(deep, at[i]);
  const band = { at: [], index: [] };
  for (const line of strings(model)) {
    const rim = [...line, line[0]].map((i) => [at[i * 3], at[i * 3 + 1]]);
    const sides = rim.slice(1).map((b, i) => {
      const a = rim[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0];
    });
    for (let row = 0; row <= rows; row++) {
      const node = ([x, y], n) => ({ p: [x, y, (deep * row) / rows + (row ? 0 : 0.002)], n, tone: 1 - (0.45 * row) / rows, lit: 1, tag: row ? 3 : 1 });
      walk(sides.flatMap((n, i) => [node(rim[i], n), node(rim[i + 1], n)]), step); // 모서리에서 꺾이도록 마디마다 제 방향을 쓴다
    }
    sides.forEach((n, i) => {
      const first = band.at.length / 3, w = wide;
      for (const [x, y] of [rim[i], rim[i + 1]]) for (const s of [-w, w]) band.at.push(x + n[0] * s, y + n[1] * s, -0.002);
      band.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    });
  }
  return { ...done(), band };
}
