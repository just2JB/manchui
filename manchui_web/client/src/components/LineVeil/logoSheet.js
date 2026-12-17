/** 테두리가 잘리지 않게 상자 밖으로 남기는 여백 (로고 그림의 단위) */
const PAD = 12;

export const logoVertex = `#version 300 es
uniform vec4 uBox;   // 로고 상자 (px, 왼쪽 위에서부터): x, y, 폭, 높이
uniform vec2 uSize, uPad;
out vec2 at;
void main() {
  at = mix(-uPad, 1.0 + uPad, vec2(gl_VertexID % 2, gl_VertexID / 2));
  vec2 p = (uBox.xy + at * uBox.zw) / uSize;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;
export const logoFragment = `#version 300 es
precision highp float;
uniform sampler2D uLogo; // r 면 · g 테두리
uniform vec4 uBox;
uniform vec2 uPad, uPour;
uniform float uFull, uTime;
in vec2 at;
out vec4 color;
void main() {
  vec2 ink = texture(uLogo, (at + uPad) / (1.0 + 2.0 * uPad)).rg;
  // 부은 자리에서 퍼져 나가는 끝. 물처럼 조금 일렁인다
  float tall = uBox.w / uBox.z, far = length((at - uPour) * vec2(1.0, tall));
  far += 0.030 * sin(at.x * 13.0 + uTime * 1.3) * sin(at.y * 11.0 - uTime) + 0.014 * sin(at.y * 31.0 + at.x * 17.0 + uTime * 2.1);
  vec2 gap = max(max(-uPour, uPour - 1.0), 0.0), wide = max(abs(uPour), abs(1.0 - uPour));
  float most = length(wide * vec2(1.0, tall)), near = length(gap * vec2(1.0, tall)), wet = near + uFull * (most - near + 0.34) - 0.02 - far;
  float line = ink.g * smoothstep(0.0, 0.03, wet), face = ink.r * smoothstep(0.04, 0.12, wet);
  float fresh = (1.0 - smoothstep(0.02, 0.30, wet)) * step(uFull, 0.999); // 막 차오른 데는 더 붉다
  float glint = pow(0.5 + 0.5 * sin(at.x * 5.0 + at.y * 3.5 - uTime * 0.7), 3.0);
  vec4 under = vec4(0.745, 0.071, 0.071, 1.0) * face * mix(0.29, 0.62, fresh);
  vec4 over = vec4(mix(vec3(0.62, 0.046, 0.042), vec3(0.92, 0.10, 0.08), max(glint, fresh)), 1.0) * line;
  color = over + under * (1.0 - over.a);
}`;

/**
 * 소개의 만취 로고. 한 점에서부터 테두리와 면이 차오르고, 한 점으로 빠진다.
 * 로고 그림을 받는 동안은 ready 가 false 이고, 페이지의 로고(.about-logo)가 보인다
 */
export function createLogoSheet(gl, program, onReady) {
  const u = Object.fromEntries(["uBox", "uSize", "uPad", "uPour", "uFull", "uTime"].map((name) => [name, gl.getUniformLocation(program, name)]));
  const texture = gl.createTexture(), page = document.createElement("canvas"), pen = page.getContext("2d");
  let art = null, drawnAt = 0;
  /** 화면에 놓이는 크기에 맞춰 로고를 그려 올린다 */
  const ink = (width) => {
    if (!art || Math.abs(width - drawnAt) < 2) return;
    drawnAt = width;
    const k = Math.min(width, 1900) / art.width;
    page.width = Math.ceil((art.width + PAD * 2) * k);
    page.height = Math.ceil((art.height + PAD * 2) * k);
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, page.width, page.height);
    pen.setTransform(page.width / (art.width + PAD * 2), 0, 0, page.height / (art.height + PAD * 2), 0, 0);
    pen.translate(PAD, PAD);
    pen.globalCompositeOperation = "lighter";
    pen.fillStyle = "#f00";
    pen.fill(art.path, "evenodd");
    pen.strokeStyle = "#0f0";
    pen.lineWidth = (1.5 * Math.min(window.devicePixelRatio || 1, 2)) / k;
    pen.stroke(art.path);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, page);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  };
  const sheet = {
    ready: false,
    /** box: 로고 상자 (화면 픽셀), pour: 차오르기 시작하는 점 (상자에 대한 비율), full: 차오른 정도 0~1 */
    draw(box, pour, full, size, clock) {
      ink(Math.round(box[2]));
      gl.useProgram(program);
      gl.uniform4fv(u.uBox, box);
      gl.uniform2fv(u.uSize, size);
      gl.uniform2f(u.uPad, PAD / art.width, PAD / art.height);
      gl.uniform2fv(u.uPour, pour);
      gl.uniform1f(u.uFull, full);
      gl.uniform1f(u.uTime, clock);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
  void fetch("/logos/shortLogo.svg").then((res) => res.text()).then((svg) => {
    const [, , width, height] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
    art = { width, height, path: new Path2D(svg.match(/ d="([^"]+)"/)[1]) };
    sheet.ready = true;
    onReady();
  }).catch(() => {});
  return sheet;
}
