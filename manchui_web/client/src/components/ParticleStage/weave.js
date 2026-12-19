import { contours, LIGHT, loadModel, logoLines } from "./points";

/*
 * 모델을 무대가 그릴 줄로 짠다. 무거운 계산이라 화면과 따로(weave.worker.js) 돈다. three 를 쓰지 않는다
 */

/** 쉬는 점의 자리 번호 (안 보인다) */
const REST = 65535;
const toByte = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));

/** 점들이 들어가는 상자 [왼쪽 아래 xyz, 크기] */
const boxOf = (at) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < at.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], at[i]);
    hi[i % 3] = Math.max(hi[i % 3], at[i]);
  }
  return [...lo, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 1e-4];
};

/**
 * 점들을 무대의 점 번호(spool: 줄을 따라 이웃한 차례)에 편다.
 * 자리는 상자 안 16비트, 방향 · 밝기는 8비트로 넣어 작은 기기의 메모리를 아낀다.
 * place.w = 마감 + 조각 번호 × 8 + 조명이 드는 정도(0~15) × 32 + 긴 줄 512 + 따로 담긴 줄 1024 (방향에 줄의 방향이 들어 있다)
 *   + 색을 정해 둔 줄 2048 (조명 자리에 붉은 정도가 들어 있다)
 * 높은 줄부터 차례로 놓아서, 어느 모양에서나 같은 번호의 점은 비슷한 높이에 있다. start = 그 줄이 그려지기 시작하는 자리(같은 상자) + 거기서부터 줄을 따라간 만큼
 */
const pack = ({ at, facing, tone, tag, lit, kind, item, start, along, strands }, { spool, count }) => {
  const total = tone.length, used = Math.min(total, spool.length), box = boxOf(at);
  const place = new Uint16Array(count * 4).fill(REST), normal = new Int8Array(count * 4), from = new Uint16Array(count * 4);
  const order = new Uint32Array(total), high = ([first, size]) => at[(first + (size >> 1)) * 3 + 1];
  let n = 0;
  for (const [first, size] of [...strands].sort((a, b) => high(b) - high(a))) for (let i = first; i < first + size; i++) order[n++] = i;
  for (let j = 0; j < used; j++) {
    const i = order[Math.floor((j * total) / used)], s = spool[Math.floor((j * spool.length) / used)] * 4;
    for (let c = 0; c < 3; c++) {
      place[s + c] = ((at[i * 3 + c] - box[c]) / box[3]) * 65535;
      normal[s + c] = toByte(facing[i * 3 + c]);
      from[s + c] = ((start[i * 3 + c] - box[c]) / box[3]) * 65535;
    }
    place[s + 3] = tag[i] + (item ? item[i] * 8 : 0) + Math.round(lit[i] * 15) * 32 + kind[i] * 512;
    normal[s + 3] = toByte(tone[i] - 1);
    from[s + 3] = along[i] * 65535;
  }
  return { place, facing: normal, start: from, box, crowd: Math.max(1, total / spool.length) };
};

/** 댄서. mesh 는 앞의 모양이 뒤쪽 줄을 가리는 검은 몸 */
export async function weaveDancer({ url, cut, ...room }) {
  const model = await loadModel(url);
  const mark = new Uint8Array(model.vn * 2);
  for (let i = 0; i < model.vn; i++) mark[i * 2] = model.tag[i];
  return { ...pack(contours(model, cut), room), mesh: { at: model.at.slice(0, model.vn * 3), mark, index: model.index.slice() } };
}

/**
 * 사물 좌표의 방향을 조각의 모델 좌표로: 전체를 기울인 것(turn 도, shaders.js 의 sway 와 같은 차례)과 조각의 matrix 를 거꾸로 돌린다
 */
const toModel = (m, turn) => (d) => {
  const [a, b, c] = turn.map((v) => (v * Math.PI) / 180), cos = Math.cos, sin = Math.sin;
  let [x, y, z] = d;
  [x, y] = [x * cos(c) - y * sin(c), x * sin(c) + y * cos(c)];
  [z, y] = [z * cos(b) - y * sin(b), z * sin(b) + y * cos(b)];
  [x, z] = [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)];
  const out = [0, 1, 2].map((k) => m[k * 4] * x + m[k * 4 + 1] * y + m[k * 4 + 2] * z), l = Math.hypot(...out) || 1;
  return out.map((v) => v / l);
};

/**
 * 페이지의 사물. parts: [{ url, cut, matrix (제자리에 놓는 4×4), size }]
 * @param job.bend 휘는 로고 · clear 가림 메시에서 비치는 면의 마감 번호 · turn 사물 전체의 각도(도, things.js)
 */
export async function weaveThing({ parts, bend, clear, turn = [0, 0, 0], ...room }) {
  const raws = await Promise.all(parts.map((part) => loadModel(part.url)));
  const lightOf = (part) => {
    const back = toModel(part.matrix, turn);
    return Object.fromEntries(Object.entries(LIGHT).map(([name, d]) => [name, back(d)]));
  };
  const all = raws.map((raw, i) => (bend ? logoLines(raw, parts[i].cut) : contours(raw, { ...parts[i].cut, light: parts[i].cut.cord ? lightOf(parts[i]) : undefined })));
  const put = ({ matrix: m }, from, i, to, o, far = 1) => {
    const x = from[i], y = from[i + 1], z = from[i + 2];
    for (let c = 0; c < 3; c++) to[o + c] = m[c] * x + m[4 + c] * y + m[8 + c] * z + m[12 + c] * far;
  };

  // 가림 메시
  const verts = [], marks = [], index = [], reach = [], spot = [0, 0, 0];
  raws.forEach((raw, item) => {
    const part = parts[item], m = part.matrix, first = verts.length / 3, { band } = all[item], reached = [0, 0];
    for (let i = 0; i < raw.vn; i++) {
      put(part, raw.at, i * 3, spot, 0);
      reached[0] = Math.max(reached[0], Math.hypot(spot[0] - m[12], spot[2] - m[14]));
      reached[1] = Math.max(reached[1], Math.abs(spot[1] - m[13]));
      verts.push(...spot);
      marks.push(band ? clear : raw.tag[i], item);
    }
    // 로고의 면은 뒤 테두리만 가리고 배경은 비친다 (앞면만 쓴다)
    for (let f = 0; f < raw.index.length; f += 3) {
      const face = raw.index.subarray(f, f + 3);
      if (!band || face.every((i) => raw.tag[i] === 1)) for (const i of face) index.push(i + first);
    }
    if (band) for (const i of band.index) index.push(i + verts.length / 3);
    if (band) for (let i = 0; i < band.at.length; i += 3) {
      put(part, band.at, i, spot, 0);
      verts.push(...spot);
      marks.push(1, item);
    }
    reach.push(reached);
  });

  // 조각들을 한데 모은다
  const total = all.reduce((sum, dust) => sum + dust.count, 0);
  const sum = { at: new Float32Array(total * 3), facing: new Float32Array(total * 3), start: new Float32Array(total * 3), item: new Uint8Array(total), tone: [], tag: [], lit: [], kind: [], along: [], strands: [] };
  let base = 0;
  all.forEach((dust, item) => {
    const part = parts[item];
    for (let i = 0; i < dust.count; i++) {
      put(part, dust.at, i * 3, sum.at, (base + i) * 3);
      put(part, dust.start, i * 3, sum.start, (base + i) * 3);
      put(part, dust.facing, i * 3, sum.facing, (base + i) * 3, 0);
      for (let c = 0; c < 3; c++) sum.facing[(base + i) * 3 + c] /= part.size;
      sum.item[base + i] = item;
      for (const key of ["tone", "tag", "lit", "kind", "along"]) sum[key].push(dust[key][i]);
    }
    for (const [first, size] of dust.strands) sum.strands.push([base + first, size]);
    base += dust.count;
  });
  return { ...pack(sum, room), reach, mesh: { at: new Float32Array(verts), mark: new Uint8Array(marks), index: new Uint32Array(index) } };
}
