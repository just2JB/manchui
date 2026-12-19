import * as THREE from "three";

/**
 * 화면 위 큰 글자를 그림 한 장으로 그린다: r 면, g 테두리
 * @param item { text, font (크기는 100px), shapes (글꼴 대신 쓸 외곽선 [{ d, width }], 높이 100), 화면에서의 자리 left · top · width · height (px), bleed (가로 번짐 길이 배율, 기본 1) }. 글자의 실제 테두리가 이 자리에 꼭 맞고, 너비가 남으면 글자를 양 끝으로 벌린다
 * @returns { texture, box: [왼쪽, 위, 너비, 높이] (px), solid(x, y): 상자 안의 그 자리 둘레가 글자인지, bleed: 면이 가로로 번지는 길이 (px) }
 */
export async function drawInk({ text, font, shapes, left, top, width, height, bleed: stretch = 1 }, dpr) {
  if (!shapes) await document.fonts.load(font, text);
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = font;
  const m = measure.measureText(text);
  const w = shapes ? shapes.reduce((sum, shape) => sum + shape.width, 0) : m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = shapes ? 100 : m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = Math.min(width / w, height / h);
  // 번진 줄이 그림 밖으로 잘리지 않게 그만큼 둘레를 둔다
  const bleed = Math.round(Math.min(h * k, 200) * 0.2 * stretch), edge = 6 + bleed, scale = Math.min(dpr, 2), W = width + edge * 2, H = height + edge * 2;
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(W * scale);
    canvas.height = Math.ceil(H * scale);
    const g = canvas.getContext("2d");
    g.scale(scale, scale);
    return [canvas, g];
  };

  const [fill, f] = sheet();
  f.font = font;
  f.translate(edge, edge + (height - h * k) / 2);
  f.scale(k, k);
  const room = (width / k - w) / (text.length - 1);
  let x = shapes ? 0 : m.actualBoundingBoxLeft;
  for (const [i, letter] of [...text].entries()) {
    if (shapes) {
      const path = new Path2D();
      path.addPath(new Path2D(shapes[i].d), new DOMMatrix().translate(x, 0));
      f.fill(path, "evenodd");
    } else f.fillText(letter, x, m.actualBoundingBoxAscent);
    x += (shapes ? shapes[i].width : f.measureText(letter).width) + room;
  }

  // 누른 자리를 가려 낼 작은 그림: 손끝만큼(10px) 부풀려 둔다
  const small = document.createElement("canvas"), cell = 4;
  small.width = Math.ceil(W / cell);
  small.height = Math.ceil(H / cell);
  const s = small.getContext("2d", { willReadFrequently: true });
  for (let a = 0; a < 8; a++) s.drawImage(fill, (Math.cos((a * Math.PI) / 4) * 10) / cell, (Math.sin((a * Math.PI) / 4) * 10) / cell, W / cell, H / cell);
  const mask = s.getImageData(0, 0, small.width, small.height).data;
  const solid = (px, py) => px >= 0 && py >= 0 && px < W && py < H && mask[(Math.floor(py / cell) * small.width + Math.floor(px / cell)) * 4 + 3] > 100;

  // 테두리: 조금 부풀린 것에서 본래 모양을 뺀다
  const [rim, r] = sheet();
  for (let a = 0; a < 16; a++) r.drawImage(fill, Math.cos((a * Math.PI) / 8) * 1.25, Math.sin((a * Math.PI) / 8) * 1.25, W, H);
  r.globalCompositeOperation = "destination-out";
  r.drawImage(fill, 0, 0, W, H);

  const [out, o] = sheet();
  o.fillRect(0, 0, W, H);
  o.globalCompositeOperation = "lighter";
  for (const [g, canvas, color] of [[f, fill, "#f00"], [r, rim, "#0f0"]]) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, canvas.width, canvas.height);
    o.drawImage(canvas, 0, 0, W, H);
  }
  const texture = new THREE.CanvasTexture(out);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return { texture, box: [left - edge, top - edge, W, H], solid, bleed };
}
