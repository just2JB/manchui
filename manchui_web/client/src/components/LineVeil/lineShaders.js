/** 선 하나를 이루는 마디의 수 */
export const KNOTS = 190;
/**
 * 선이 이루는 모양
 * FREE 돌아다니는 다발 · RING 사물이 그려질 자리를 도는 고리 · FRAME 영상의 테두리 · POINT 연표의 첫 점.
 * POINT 에 다 들어가면 선은 보이지 않고, 다음 모양은 거기서 나온다
 */
export const FREE = 0, RING = 1, FRAME = 2, POINT = 3;
/**
 * 선은 실처럼 제 길을 따라 한 가닥씩 미끄러져 간다: 앞 모양의 끝 → 이어 주는 곡선 → 다음 모양. 길이의 단위는 실 한 가닥.
 * TURN 고리에 감긴 실 한 가닥의 각도 · REACH 이어 주는 곡선의 길이 · LAG 첫 가닥과 마지막 가닥이 떠나는 차이 · SOFT 천천히 떠나기 시작하는 동안
 */
export const TURN = 5, REACH = 0.34, LAG = 0.5, SOFT = 0.24;
/** 연표의 첫 점으로 들어가는 길은 더 길다: 위에 넓게 늘어섰다가(DRAPE 까지) 부채꼴로 모여 들어간다 */
export const FUNNEL = 0.9, DRAPE = 0.36;

const f = (n) => n.toFixed(4);

/**
 * 그래픽 카드는 함수를 부른 자리마다 펼쳐서 준비한다. 길을 묻는 곳(curve)이 여럿이면 준비에 몇 초가 걸리고 그동안 화면이 멈춘다.
 * 그래서 물을 것을 모아 반복문에서 한 번만 부른다. 반복 횟수를 미리 알면 다시 펼치므로 uTwice(= 2)로 감춘다
 */
export const vertex = /* glsl */ `#version 300 es
uniform float uTime, uLines, uPx, uTall, uShow;
uniform float uRise;     // 돌아다니는 다발이 첫 화면을 따라 올라간 정도 (px)
uniform float uGone;     // 실이 미끄러져 간 길이. 옮겨 가는 중이 아니면 -1
uniform int uPose[2];    // 앞 모양 · 다음 모양
uniform int uTwice;      // 늘 2
uniform vec4 uHub[2];    // 그 모양의 한가운데 (px, 위에서부터)와 크기
uniform vec2 uPhase;     // 고리나 테두리가 돌아간 각도 (다발마다)
uniform vec2 uOut, uIn;  // 고리나 테두리에서 나가는 자리 · 들어가는 자리
uniform float uLeft;     // 연표로 들어갈 때 왼쪽에 늘어설 다발
uniform vec2 uFlip;      // 돌아다니는 다발에서 실이 나아가는 쪽 1 · -1. 가까운 끝으로 드나든다
uniform vec2 uRim;       // 영상 테두리: 영상에서 떨어진 정도와 폭의 반
uniform vec2 uSize, uLook;
out float vSide, vWide, vAlpha;
out vec3 vColor;
const float KNOTS = ${f(KNOTS)}, TURN = ${f(TURN)}, REACH = ${f(REACH)}, LAG = ${f(LAG)}, FUNNEL = ${f(FUNNEL)}, DRAPE = ${f(DRAPE)}, SOFT = ${f(SOFT)}, TAU = 6.28318;

mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
/* 다발 한가운데가 지나는 길: 박자가 다른 큰 물결을 겹쳐, 화면 밖까지 크게 휘돌다 돌아온다 (lines.js 의 wander 와 같다) */
vec3 path(float s, float k) {
  return vec3(
    2.9 * sin(s * 0.62 + k * 2.4) + 0.55 * sin(s * 1.43 + k),
    1.05 * sin(s * 0.97 + 0.8 + k * 1.9) + 0.42 * cos(s * 1.71 + k),
    1.35 * cos(s * 0.79 + k * 1.3) + 0.35 * sin(s * 1.9));
}
/* 선 하나(j -1~1)의 자리. 다발은 리본처럼 꼬이며 넓어졌다 좁아진다 */
vec3 strand(float s, float j, float k) {
  vec3 p = path(s, k), t = normalize(path(s + 0.03, k) - p);
  float roll = s * 0.85 + 0.5 * sin(uTime * 0.11 + k * 2.0);
  vec3 side = normalize(cross(t, vec3(0.25 * sin(s), cos(roll), sin(roll)))), up = cross(side, t);
  return p + side * j * (0.62 + 0.34 * sin(s * 1.27 + k)) + up * 0.20 * sin(j * 2.6 + s * 1.6 + uTime * 0.16);
}
/* 화면의 자리 (px, 위에서부터)와 카메라까지의 거리 */
vec3 seen(vec3 p) {
  p.xz = turn(uLook.x * 0.22) * p.xz;
  p.zy = turn(0.16 - uLook.y * 0.16) * p.zy;
  float w = max(5.2 - p.z, 0.2); // 카메라는 앞쪽 5.2
  vec2 ndc = vec2((p.x + 0.55 * step(1.0, uSize.x / uSize.y)) * uSize.y / uSize.x, p.y) * 2.35 * uTall / w;
  return vec3((ndc.x * 0.5 + 0.5) * uSize.x, (0.5 - ndc.y * 0.5) * uSize.y, w);
}

/* ---------- 이 가닥 */
float i, j, k, lag, start;
int kth;
float along(float x) { return start + (x - 0.5) * 6.4 * uFlip[kth]; }

/* 사물이 그려질 자리의 홈: 무대에서 결이 도는 궤도(ParticleStage/shaders.js 의 ringed)와 같은 기울기 */
vec2 ringed(vec4 hub, float a) {
  float r = mix(0.24, 0.60, fract(floor(i * 0.5 + k * 3.0) * 0.618));
  vec3 o = vec3(r * cos(a), 0.0, r * sin(a));
  o.zy = turn(0.46) * o.zy;
  o.xy = turn(0.16) * o.xy;
  return hub.xy + vec2(o.x, -o.y) * hub.z;
}
/* 영상의 테두리: 모서리가 둥근 네모를 돈다. 리본처럼 꼬이며 넓어졌다 좁아진다 */
float lane() { return mod(i, 4.0) / 1.5 - 1.0; }
float ribbon(float a) { return cos(a + uTime * 0.35 + k * 2.1); }
vec2 framed(vec4 hub, float a) {
  float off = uPx * (uRim.x + uRim.y * lane() * ribbon(a)), r = off + 2.0 * uPx, arc = 1.570796 * r;
  vec2 e = hub.zw * 0.5 + off, c = e - r;
  float half_ = 2.0 * (c.x + c.y + arc), d = fract(a / TAU) * 2.0 * half_, way = d < half_ ? 1.0 : -1.0;
  d = mod(d, half_);
  vec2 p;
  if (d < 2.0 * c.x) p = vec2(d - c.x, -e.y);
  else if ((d -= 2.0 * c.x) < arc) p = vec2(c.x + r * sin(d / r), -c.y - r * cos(d / r));
  else if ((d -= arc) < 2.0 * c.y) p = vec2(e.x, d - c.y);
  else { d -= 2.0 * c.y; p = vec2(c.x + r * cos(d / r), c.y + r * sin(d / r)); }
  return hub.xy + way * p;
}
bool loops(int pose) { return pose == ${RING} || pose == ${FRAME}; }
/* n(0 앞 · 1 다음) 모양에서 실이 지나는 길. x 0 들어가는 쪽 → 1 나가는 쪽 */
vec2 curve(int n, float x) {
  int pose = uPose[n];
  vec4 hub = uHub[n];
  if (loops(pose)) {
    float a = (n == 1 && uGone >= 0.0 ? uIn[kth] : uPhase[kth] - TURN * lag) + TURN * x;
    return pose == ${RING} ? ringed(hub, a) : framed(hub, a);
  }
  if (pose == ${POINT}) return hub.xy;
  return seen(strand(along(x), j, k)).xy - vec2(0.0, uRise);
}
vec2 bow(vec2 a, vec2 b, vec2 c, vec2 d, float t) { float r = 1.0 - t; return r * r * r * a + 3.0 * r * r * t * b + 3.0 * r * t * t * c + t * t * t * d; }
/* 연표의 첫 점으로: 점 위에 넓게 늘어선 자리(Q)를 지나 부채꼴로 모인다. 마름모에서 선이 쏟아져 댄서가 되는 길(ParticleStage/shaders.js 의 pour)을 거꾸로 감은 모양 */
vec2 funnel(vec2 A, vec2 from, vec2 B, float t) {
  float order = (abs(k - uLeft) * uLines + i) / (2.0 * uLines) - 0.5;
  vec2 Q = B + vec2(order * min(0.80 * uSize.x, 0.62 * uSize.y), -(0.60 + 0.10 * fract(i * 0.618 + k * 0.4)) * uSize.y);
  vec2 c = mix(B, Q, vec2(0.60, 0.86));
  if (t > DRAPE) return bow(Q, c, mix(B, Q, vec2(0.06, 0.60)), B, (t - DRAPE) / (1.0 - DRAPE));
  float pull = 0.45 * distance(A, Q);
  return bow(A, A + from * pull, Q - normalize(c - Q) * pull, Q, t / DRAPE);
}
/* 실의 한 마디(at)가 지금 있는 자리. g: 0 앞 모양 · 0~1 잇는 곡선 · 1 다음 모양, x: 그 모양에서의 자리 */
vec2 place(float at, out float g, out float x) {
  // 물을 것: 모양 위에 있으면 그 자리 하나, 잇는 곡선 위면 두 끝과 그 바로 옆 (드나드는 방향)
  int ask = 1, shape[4] = int[4](1, 0, 1, 1);
  float spot[4] = float[4](at, 0.0, 0.0, 0.01);
  g = 1.0;
  x = at;
  if (uGone >= 0.0) {
    float late = uGone - lag, gone = late < 0.0 ? 0.0 : late < SOFT ? late * late / (2.0 * SOFT) : late - 0.5 * SOFT, end = 1.0, reach = uPose[1] == ${POINT} ? FUNNEL : REACH;
    if (loops(uPose[0])) { // 돌고 있던 실은 나가는 자리를 지날 때 차례로 떠난다
      gone = uGone;
      end += mod(uOut[kth] - uPhase[kth] + TURN * lag - TURN, TAU) / TURN;
    }
    float v = at + gone - end;
    g = clamp(v / reach, 0.0, 1.0);
    if (g <= 0.0) {
      x = at + gone;
      shape[0] = 0;
      spot[0] = x;
    } else if (g >= 1.0) {
      x = uPose[1] == ${FREE} ? min(at, v - reach) : v - reach;
      spot[0] = x;
    } else {
      x = uPose[0] == ${FREE} ? 1.0 : 0.0;
      ask = 4;
      shape[0] = 0;
      spot[0] = end;
      spot[1] = end - 0.01;
    }
  }
  vec2 got[4];
  for (int n = 0; n < ask; n++) got[n] = curve(shape[n], spot[n]);
  if (ask == 1) return got[0];
  vec2 A = got[0], B = got[2];
  vec2 leave = uPose[0] == ${POINT} ? vec2(0.0, -1.0) : normalize(A - got[1] + 1e-4);
  if (uPose[1] == ${POINT}) return funnel(A, leave, B, g);
  float pull = 0.45 * distance(A, B);
  return bow(A, A + leave * pull, B - normalize(got[3] - B + 1e-4) * pull, B, g);
}

const vec3 RED = vec3(0.775, 0.058, 0.052);
/* 모양마다의 색과 진하기 */
vec4 dyed(int n, vec4 free, float ends, float a) {
  int pose = uPose[n];
  if (pose == ${RING}) return vec4(RED, 0.40 * ends * uShow);
  if (pose == ${POINT}) return vec4(RED, mod(i, 5.0) == 0.0 || mod(i, 5.0) == 2.0 ? 0.90 * ends : 0.0); // 다섯 가닥에 둘만 들어가고, 나머지는 다가가며 사라진다
  if (pose == ${FRAME}) return vec4(mix(vec3(0.36), vec3(0.80, 0.066, 0.056), smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(a + uTime * 0.28 + k * 1.6 + lane()))), mix(0.16, 0.42, abs(ribbon(a))) * ends);
  return free;
}

void main() {
  float line = float(gl_InstanceID), at = float(gl_VertexID / 2) / KNOTS;
  k = floor(line / uLines);
  kth = int(k);
  i = mod(line, uLines);
  j = i / (uLines - 1.0) * 2.0 - 1.0;
  // 나란한 가닥부터 차례로. 연표의 점으로는 댄서가 그려질 때처럼 들쭉날쭉하게
  lag = LAG * (uPose[1] == ${POINT} && !loops(uPose[0]) ? fract(i * 0.618 + k * 0.31) : (i + 0.5 * k) / uLines);
  start = uTime * 0.23 + k * 3.1 + 0.55 * fract(i * 0.618);

  float g = 0.0, x = 0.0;
  vec2 here = vec2(0.0), way = vec2(0.0);
  for (int n = 0; n < uTwice; n++) { // 이 마디의 자리, 그리고 바로 다음 자리로 가는 방향
    float g1, x1;
    vec2 p = place(at + 0.003 * float(n), g1, x1);
    if (n == 0) { here = p; g = g1; x = x1; }
    else way = normalize(p - here + 1e-4);
  }

  // 다발이 이루는 면이 빛을 받는 만큼 굵고 밝다. 빛을 등진 곳은 비워진다
  vec4 free = vec4(0.0);
  float wide = 0.5 * uPx;
  if (uPose[0] == ${FREE} || uPose[1] == ${FREE}) {
    float s = along(clamp(x, 0.0, 1.0));
    vec3 near_[3];
    for (int n = 0; n <= uTwice; n++) near_[n] = strand(s + (n == 1 ? 0.02 : 0.0), j + (n == 2 ? 0.04 : 0.0), k);
    vec3 p = near_[0], n = normalize(cross(near_[1] - p, near_[2] - p));
    float key = pow(abs(dot(n, normalize(vec3(0.35, 0.62, 0.70)))), 2.2), back = pow(abs(dot(n, normalize(vec3(-0.88, 0.25, 0.10)))), 1.6);
    float light = clamp(0.06 + 0.80 * key + 0.70 * back, 0.0, 1.0), w = seen(p).z, near = smoothstep(7.4, 3.6, w);
    vec3 red = mix(vec3(0.20, 0.012, 0.016), vec3(0.80, 0.066, 0.056), light), gray = mix(vec3(0.05), vec3(0.50), light);
    free.rgb = mix(gray, red, smoothstep(0.10, 0.45, back - 0.55 * key + 0.35));
    free.a = smoothstep(0.0, 0.16, at) * (1.0 - smoothstep(0.84, 1.0, at)) * smoothstep(0.05, 0.40, light) * mix(0.35, 1.0, near) * smoothstep(0.9, 1.9, w);
    // 글 뒤를 지날 때는 옅어진다: 가로 화면은 왼쪽, 세로 화면은 가운데
    vec2 to = (here + vec2(0.0, uRise)) / uSize * 2.0 - 1.0;
    free.a *= 1.0 - smoothstep(0.55, 0.96, to.y); // 첫 화면의 아래끝을 넘지 않는다
    free.a *= uSize.x > uSize.y ? mix(0.22, 1.0, smoothstep(-0.50, 0.12, to.x)) : mix(0.30, 1.0, smoothstep(0.22, 0.52, abs(to.y - 0.02)));
    wide = mix(wide, mix(0.35, 1.15, light) * mix(0.75, 1.45, near) * uPx, uPose[0] == ${FREE} ? 1.0 - g : g);
  }
  if (uPose[1] == ${POINT}) wide = mix(wide, 0.75 * uPx, smoothstep(0.0, DRAPE, g));

  float ends = smoothstep(0.0, 0.06, at) * (1.0 - smoothstep(0.94, 1.0, at));
  float base = uPhase[kth] - TURN * lag + TURN * x;
  vec4 dye = g <= 0.0 ? dyed(0, free, ends, base)
    : g >= 1.0 ? dyed(1, free, ends, uGone >= 0.0 ? uIn[kth] + TURN * x : base)
    : mix(dyed(0, free, ends, uOut[kth]), dyed(1, free, ends, uIn[kth]), smoothstep(0.0, uPose[1] == ${POINT} ? DRAPE : 1.0, g));
  // 점 속에 있는 동안은 보이지 않는다
  if (uPose[0] == ${POINT}) dye.a *= smoothstep(0.0, 0.16, g);
  if (uPose[1] == ${POINT}) dye.a *= 1.0 - smoothstep(0.985, 1.0, g);

  vColor = dye.rgb;
  vAlpha = dye.a;
  vWide = wide;
  vSide = (float(gl_VertexID % 2) * 2.0 - 1.0) * (wide + 1.0);
  here += vec2(-way.y, way.x) * vSide;
  gl_Position = vec4(here.x / uSize.x * 2.0 - 1.0, 1.0 - here.y / uSize.y * 2.0, 0.0, 1.0);
}`;

export const fragment = /* glsl */ `#version 300 es
precision highp float;
in float vSide, vWide, vAlpha;
in vec3 vColor;
out vec4 color;
void main() {
  float a = clamp(vWide - abs(vSide) + 0.5, 0.0, 1.0) * min(1.0, vWide * 1.6) * vAlpha;
  color = vec4(vColor * a, a);
}`;
