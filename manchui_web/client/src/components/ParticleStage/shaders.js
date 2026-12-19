import { FLOW_SECONDS } from "./particles";
import { FOCUS, GAIN } from "./points";

const vec3 = (v) => `vec3(${v.map((a) => a.toFixed(4)).join(", ")})`;

/* 무대의 셰이더. 좌표: 댄서는 x 가 보는 쪽(화면 오른쪽) · y 위 · z 보는 사람 쪽, 단위는 m */

const tools = /* glsl */ `
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float ease(float t) { t = clamp(t, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/* 색은 어두운 빨강과 먹빛뿐이다 */
vec3 reds(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.4 ? mix(vec3(0.075, 0.012, 0.015), vec3(0.27, 0.018, 0.024), t / 0.4) : mix(vec3(0.27, 0.018, 0.024), vec3(0.62, 0.046, 0.042), (t - 0.4) / 0.6);
}
vec3 grays(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.4 ? mix(vec3(0.048, 0.046, 0.048), vec3(0.150, 0.146, 0.150), t / 0.4) : mix(vec3(0.150, 0.146, 0.150), vec3(0.46, 0.45, 0.45), (t - 0.4) / 0.6);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
}
`;

/*
 * 화면 위 글자의 그림: r 면, g 테두리. 처음에는 왼쪽부터 적히고, 떠날 때도 왼쪽부터 지워진다.
 * 다른 글자로 바뀔 때는 댄서의 결처럼 가로줄로 얇아졌다가, 새 글자가 한 줄씩 그어져 면이 된다
 */
const inked = /* glsl */ `
uniform sampler2D uInk;
uniform vec4 uInkBox;   // 화면에서의 자리 (왼쪽 아래 xy, 크기 · px)
uniform vec2 uInkSpan;  // 지워진 데 · 적힌 데 (0~1)
uniform vec2 uInkTurn;  // 줄로 사라진 정도 · 줄로 그려진 정도 (0~1)
uniform float uInkGap;  // 줄 간격 (px)
uniform vec3 uInkColor;
uniform float uInkBleed; // 면이 가로로 번지는 가장 긴 길이 (px)
float inkSeen(vec2 at, vec2 uv) {
  float row = floor(at.y / uInkGap), off = abs(fract(at.y / uInkGap) - 0.5) * 2.0;
  float late = 0.30 * (1.0 - clamp((row * uInkGap - uInkBox.y) / uInkBox.w, 0.0, 1.0)) + 0.06 * fract(sin(row * 12.9898) * 43758.5453);
  float come = uInkTurn.y - late, gone = uInkTurn.x - late;
  float thick = min(smoothstep(0.26, 0.64, come), 1.0 - smoothstep(0.0, 0.34, gone));
  float edge = 2.4 / uInkGap, w = mix(0.46, 1.0 + edge, thick);
  float seen = (1.0 - smoothstep(w - edge, w, off)) * step(uv.x, come / 0.40) * step(gone < 0.24 ? -1.0 : (gone - 0.24) / 0.40, uv.x);
  seen *= smoothstep(uInkSpan.x - 0.06, uInkSpan.x, uv.x) * (1.0 - smoothstep(uInkSpan.y - 0.06, uInkSpan.y, uv.x));
  return seen * step(abs(uv.x - 0.5), 0.5) * step(abs(uv.y - 0.5), 0.5);
}
vec2 inkAt(vec2 at) {
  vec2 uv = (at - uInkBox.xy) / uInkBox.zw;
  return texture2D(uInk, uv).rg * inkSeen(at, uv);
}
/* 면의 가장자리에서 가로로 번진 가는 줄: 한 줄(1px 남짓)마다 왼쪽 · 오른쪽 길이가 다르고, 면에서 멀어질수록 옅어진다 */
float inkBleed(vec2 at) {
  vec2 uv = (at - uInkBox.xy) / uInkBox.zw;
  float seen = inkSeen(at, uv);
  if (uInkBleed <= 0.0 || seen <= 0.0) return 0.0;
  float row = floor((at.y - uInkBox.y) / max(1.0, uInkGap * 0.22)); // 글자에 붙은 줄: 스크롤해도 글자와 같이 움직인다
  float h1 = fract(sin(row * 78.233) * 43758.5453), h2 = fract(sin(row * 39.425 + 1.7) * 24634.6345), h3 = fract(sin(row * 12.731 + 4.1) * 31415.927);
  float strong = h3 < 0.15 ? 0.0 : 0.45 + 0.55 * h3; // 줄마다 진하기가 다르고, 비는 줄도 있다
  vec2 len = uInkBleed * (0.1 + 0.9 * pow(vec2(h1, h2), vec2(1.5))) / uInkBox.z; // 왼쪽으로 · 오른쪽으로
  float b = 0.0;
  for (int i = 1; i <= 10; i++) {
    float k = float(i) / 10.0, fade = pow(1.0 - k, 1.1);
    b = max(b, textureLod(uInk, uv + vec2(len.x * k, 0.0), 0.0).r * fade); // 오른쪽의 면이 왼쪽으로 번진다 (갈래 안이라 lod 를 정해 둔다)
    b = max(b, textureLod(uInk, uv - vec2(len.y * k, 0.0), 0.0).r * fade);
  }
  return b * strong * seen;
}`;

/* 점의 명암 */
const lighting = /* glsl */ `
// 마감 번호와 빛을 받는 정도는 points.js
const float GAIN[8] = float[8](${GAIN.map((v) => v.toFixed(2)).join(", ")});
bool isRed(float tag) { return (tag > 2.5 && tag < 3.5) || tag > 6.5; }
/* 조명: key 앞 위의 흰 조명(lit 만큼 든다), back 왼쪽 뒤의 빨간 조명, 그리고 테두리. 밝기를 돌려주고 red 에 빨간 조명의 몫을 담는다 */
float stageLight(vec3 n, float nv, vec3 key, vec3 back, float tag, float tone, float lit, out float red) {
  float b = max(dot(n, back), 0.0), k = dot(n, key);
  if (tag > 3.5 && tag < 4.5) k = k * 0.84 + 0.16; // 살결은 빛이 부드럽게 감긴다
  red = smoothstep(0.34, 1.0, b);
  return (0.07 + 0.93 * pow(max(k, 0.0) * mix(0.2, 1.0, lit), 1.3) + 0.55 * pow(b, 1.5) + 0.60 * pow(1.0 - clamp(nv, 0.0, 1.0), 2.6)) * GAIN[int(tag)] * tone * tone;
}
/* 빛을 받는 만큼 먹빛에서 잿빛으로 올라가고, 뒤의 빨간 조명이 닿는 쪽(red)은 빨강으로 물든다. grain 은 천의 결만큼만 다르게 */
vec3 paint(float tag, float t, float red, float grain) {
  float depth = pow(clamp(t, 0.0, 1.3) / 1.3, 0.80) * mix(0.70, 1.18, grain);
  return mix(grays(depth), reds(depth * 1.05 + 0.10), isRed(tag) ? 1.0 : red);
}
// 또렷하게 살리는 곳(모자 · 손)이면 1 (points.js 의 focusAt 과 같은 식)
float focusAt(vec3 p, float tag) {
  float f = 0.0, skin = tag > 3.5 && tag < 5.5 ? 1.0 : 0.0;
  vec3 d;
  ${FOCUS.map(([c, r, s]) => `d = (p - ${vec3(c)}) / ${vec3(r)}; f = max(f, mix(1.0, ${s.toFixed(2)}, skin) * exp(-0.9 * dot(d, d)));`).join(" ")}
  return f;
}
const vec3 BODY_KEY = vec3(0.43, 0.77, 0.47), BODY_BACK = vec3(-0.90, 0.32, 0.08);
// 댄서를 허리에서 뒤로 눕힌다
uniform float uLean;
const vec2 WAIST = vec2(-0.03, 1.05);
vec3 lean(vec3 p) { return vec3(WAIST + turn(-uLean) * (p.xy - WAIST), p.z); }
// 댄서의 숨(가슴이 오르내린다)과 바람(머리카락과 옷이 조금 흔들린다)
vec3 breathe(vec3 p, float tag, float time) {
  vec3 q = p + vec3(-0.0028, 0.0024, 0.0) * sin(time * 1.3) * smoothstep(0.95, 1.45, p.y);
  float airy = tag > 4.5 && tag < 5.5 ? 1.0 : tag < 2.5 ? 0.45 : 0.0;
  return q + airy * 0.0045 * vec3(sin(time * 1.7 + q.y * 9.0 + q.z * 6.0), 0.6 * cos(time * 1.3 + q.x * 8.0), sin(time * 1.1 + q.y * 7.0));
}
`;

/* 사물의 자리: 점과 가림 메시가 같은 식을 쓴다. 사물 좌표는 x 오른쪽 · y 위 · z 보는 쪽 */
const placing = /* glsl */ `
uniform float uTime, uScale;
uniform vec3 uTurn;
uniform vec2 uSpin[4];   // 누르면 도는 각도 · 튀어 오른 정도 (조각마다)
const vec3 CENTER = vec3(4.6, 1.16, 0.0);
const float BEND = 1.02; // 휘는 반지름. 링과 같은 가운데를 둔다
vec3 sway(vec3 v) {
  v.xz = turn(uTurn.x) * v.xz;
  v.zy = turn(uTurn.y) * v.zy;
  v.xy = turn(uTurn.z) * v.xy;
  return v;
}
vec3 toWorld(vec3 v) { return vec3(-v.z, v.y, v.x); }
// 조각마다 다른 박자로 기울고 떠다닌다
vec3 rock(vec3 v, float item) {
  v.xy = turn(0.09 * sin(uTime * 0.50 + item * 2.1)) * v.xy;
  v.xz = turn(0.15 * sin(uTime * 0.37 + item * 1.7)) * v.xz;
  return v;
}
// 얇은 그림은 천처럼 물결친다. xy 는 그 자리의 기울기
vec3 ripple(vec3 p) {
  float a = p.x * 2.3 - uTime * 1.1, b = p.x * 1.4 + p.y * 3.0 - uTime * 0.8;
  return vec3(0.075 * 2.3 * cos(a) + 0.03 * 1.4 * cos(b), 0.03 * 3.0 * cos(b), 0.075 * sin(a) + 0.03 * sin(b));
}
vec3 place(vec3 p, float item, vec3 at, float bend, vec2 spin) {
  if (bend > 0.5) { // 링을 따라 휘고, 누르면 궤도를 한 바퀴 돈다
    float a = p.x / BEND + spin.x, r = BEND + p.z + ripple(p).z * 0.6 + 0.10 * spin.y;
    return sway(vec3(r * sin(a), p.y + 0.12, r * cos(a) - 0.52)) * uScale;
  }
  vec3 q = p - at;
  q.xz = turn(spin.x) * q.xz;
  q = rock(q, item) * (1.0 + 0.10 * spin.y) + at;
  q.y += 0.03 * sin(uTime * 0.75 + item * 2.4) + 0.06 * spin.y;
  q.z += 0.16 * spin.y;
  return sway(q) * uScale;
}
vec3 placeNormal(vec3 n, vec3 p, float item, float bend, vec2 spin) {
  if (bend > 0.5) {
    vec2 slope = ripple(p).xy * 0.6;
    n = normalize(n - vec3(slope * n.z, 0.0));
    n.xz = turn(p.x / BEND + spin.x) * n.xz;
  } else {
    n.xz = turn(spin.x) * n.xz;
    n = rock(n, item);
  }
  return sway(n);
}`;

export const dotsVertex = /* glsl */ `
attribute vec4 aBody, aBodyN;  // 댄서: 자리 + (마감 · 조각), 방향 + 밝기
attribute vec4 aFrom, aFromN;  // 앞 사물
attribute vec4 aTo, aToN;      // 지금 사물
attribute vec4 aRnd;
attribute float aLine; // 높은 줄부터 센 차례 0~1. 어느 모양에서나 같다
attribute vec4 aBodyS, aFromS, aToS; // 그 점이 속한 줄이 그려지기 시작하는 자리 + 거기서부터 줄을 따라간 만큼 0~1
attribute vec3 aRing;          // 링의 점: 반지름 · 각도 · 높이. 반지름 0 이면 사물의 점
uniform vec4 uBodyBox, uFromBox, uToBox;
uniform vec3 uFromAt[4], uToAt[4];
uniform float uFromBend, uToBend, uRing, uWhirl;
uniform float uMorph, uSwap, uEnter, uFlow;
uniform vec3 uHub; // 모양이 바뀔 때 결이 도는 한가운데
uniform float uHubSize, uTextSide, uRingLit;
uniform float uPx, uFloor, uAspect, uTorch, uPulse, uBeam;
uniform vec2 uLong;           // 점이 모자란 만큼 토막을 늘리는 배율: 댄서 · 사물
uniform vec2 uShift, uMouse, uPulseAt;
uniform vec3 uCore, uLamp, uHit, uPulseHit;
varying float vAlpha, vInk;
varying vec3 vColor;
uniform vec2 uPixels;
uniform vec3 uBodyGrain, uFromGrain[4], uToGrain[4]; // 얇게 썬 방향. 줄은 겉면에서 여기에 직각으로 흐른다
varying vec4 vMark;
varying float vCell;
${tools}
${lighting}
${placing}
${inked}
/*
 * 줄 하나가 그려지는 차례: 높은 줄부터, 줄 안에서는 시작 자리부터. clock 0 → 1 동안 다 그려진다.
 * 0 보다 작으면 아직, 0~1 은 마름모에서 날아오는 중, 1 부터는 제자리
 */
float turnOf(float order, float seed, float along) { return 0.40 * (0.9 * order + 0.1 * seed) + 0.18 * along; }
float arrive(float clock, float order, float seed, float along) { return (clock * 0.84 - turnOf(order, seed, along)) / 0.24; }
float seedOf(vec3 start) { return fract(sin(dot(start, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
const vec3 NEWLY = vec3(0.62, 0.046, 0.042);
vec3 alongOf(vec3 n, vec3 grain) { return normalize(cross(n, grain) + 1e-4); }

vec3 bow(vec3 a, vec3 b, vec3 c, vec3 d, float t, out vec3 way) {
  t = clamp(t, 0.0, 1.0);
  float r = 1.0 - t;
  way = normalize(r * r * (b - a) + 2.0 * r * t * (c - b) + t * t * (d - c) + 1e-5);
  return r * r * r * a + 3.0 * r * r * t * b + 3.0 * r * t * t * c + t * t * t * d;
}
/* 선이 흘러내리는 길: 한 점에서 곧게 내려오다 옆으로 누우며 줄의 시작으로 들어간다. 모두 같은 모양이라 엉키지 않는다. way 는 그 순간의 방향 */
vec3 pour(vec3 a, vec3 d, float t, out vec3 way) { return bow(a, mix(a, d, vec3(0.06, 0.62, 0.06)), mix(a, d, vec3(0.5, 1.0, 0.5)), d, t, way); }
/*
 * 모양이 바뀌는 길: 앞 모양의 줄이 위에서부터 풀려 uHub 로 모이고, 그 둘레를 나란히 한 바퀴 돈 다음, 다음 모양의 줄로 나가 그려진다.
 * from · to: 앞 줄과 다음 줄의 시작 자리, late0 · late1: 그 줄들의 차례(turnOf), groove: 도는 홈 0~1.
 * stage 에 0 아직 앞 모양 · 1 나가는 중 · 2~3 도는 중(돈 만큼) · 3.2 들어오는 중 · 4 이상 다음 모양(4 부터 지난 만큼)을 담는다
 */
const float GO = 0.50, COME = 0.42, HOP = 0.24;
vec3 ringed(float a, float r) {
  vec3 o = vec3(r * cos(a), 0.0, r * sin(a));
  o.zy = turn(0.40) * o.zy;
  o.xy = turn(0.16) * o.xy;
  return uHub + toWorld(o);
}
float bearing(vec3 p) { vec3 v = p - uHub; return atan(-v.x, v.z); }
vec3 voyage(vec3 from, vec3 to, float t, float late0, float late1, float groove, out float stage, out vec3 way) {
  float a0 = GO * late0 / 0.84, a1 = GO * (late0 + HOP) / 0.84;
  float b0 = max(COME + (1.0 - COME) * late1 / 0.84, a1 + 0.10), b1 = b0 + (1.0 - COME) * HOP / 0.84;
  way = vec3(0.0, 1.0, 0.0);
  if (t < a0) { stage = 0.0; return from; }
  if (t > b1) { stage = 4.0 + (t - b1) / (b1 - b0); return to; }
  float r = mix(0.24, 0.60, groove) * uHubSize, in_ = bearing(from) + 1.2, out_ = bearing(to) - 1.2, whole = in_ + 4.4 + mod(out_ - in_ - 4.4, 6.28318);
  if (t > a1 && t < b0) {
    stage = 2.0 + 0.99 * (t - a1) / (b0 - a1);
    float a = mix(in_, whole, stage - 2.0);
    way = normalize(ringed(a + 0.02, r) - ringed(a, r));
    return ringed(a, r);
  }
  bool leaving = t <= a1;
  stage = leaving ? 1.0 : 3.2;
  float a = leaving ? in_ : out_, f = leaving ? (a1 - t) / (a1 - a0) : (t - b0) / (b1 - b0), side = leaving ? -1.0 : 1.0;
  vec3 A = ringed(a, r), S = leaving ? from : to, along = normalize(ringed(a + 0.02, r) - A) * side;
  return bow(A, A + along * 0.34 * distance(A, S), mix(A, S, vec3(0.5, 0.9, 0.5)), S, f, way);
}

void main() {
  float fly = 0.0, dash = 4.2 * uLong.x, deep = 0.0; // fly: 선이 되어 날아가는 중, dash: 토막의 반 길이, deep: 저 뒤로 밀어 둔 깊이
  vec3 p = vec3(0.0), color = vec3(0.0);
  float alpha = 0.0, lit = 0.0, whole = 0.0; // whole: 댄서의 자리에 앉은 정도
  vec3 axis = vec3(0.0, 1.0, 0.0), bodyStart = vec3(0.0);
  float bodyOrder = 0.0;
  bool bodyLong = false;

  // ---------- 댄서
  if (uMorph < 1.0) {
    float code = floor(aBody.w * 65535.0 + 0.5);
    bool rest = code > 60000.0; // 쓰이지 않는 점
    float tag = mod(code, 8.0), tone = aBodyN.w + 1.0;
    p = aBody.xyz * uBodyBox.w + uBodyBox.xyz;
    vec3 n = normalize(aBodyN.xyz);
    n.xy = turn(-uLean) * n.xy;
    p = lean(breathe(p, tag, uTime));
    vec3 grain = uBodyGrain;
    grain.xy = turn(-uLean) * grain.xy;
    axis = alongOf(n, grain);
    whole = 1.0;
    // 마우스가 비춘 자리는 숨 쉬듯 부풀고, 누르면 물결이 몸을 타고 퍼진다
    float reach = length(p.xy - uHit.xy);
    float warm = exp(-reach * reach * 46.0) * uTorch;
    float wave = exp(-pow(length(p - uPulseHit) - uPulse * 1.5, 2.0) * 130.0) * exp(-uPulse * 1.9);
    p += n * (warm * 0.006 * (0.65 + 0.35 * sin(uTime * 4.0 - reach * 42.0)) + wave * 0.055);

    float nv = dot(n, normalize(cameraPosition - p)), red;
    float still = stageLight(n, nv, normalize(BODY_KEY), normalize(BODY_BACK), tag, tone, mod(floor(code / 32.0), 16.0) / 15.0, red);
    vec3 L = uLamp - p;
    float torch = uTorch * max(dot(n, normalize(L)), 0.0) * exp(-reach * reach * 62.0) * 0.95 * tone;
    // 손전등이 없어도 이따금 한 줄기 빛이 몸을 훑고 지나간다
    float beam = exp(-pow((dot(p - vec3(0.0, 1.4, 0.0), vec3(0.83, 0.55, 0.10)) - uBeam) * 7.0, 2.0)) * max(nv, 0.0) * 0.28 * tone;
    float focus = focusAt(aBody.xyz * uBodyBox.w + uBodyBox.xyz, tag);
    // 살리는 곳에는 앞에서 비추는 빛을 조금 더하고, 손가락 사이처럼 파인 골은 더 깊게
    float front = pow(max(dot(n, vec3(0.36, 0.30, 0.88)), 0.0), 2.0) * 0.40;
    float t = (still * mix(0.20, 1.15, focus) + front * focus) * mix(1.0, smoothstep(0.25, 1.05, tone), 0.8 * focus);
    if (tag > 5.5 && tag < 6.5) t *= mix(1.0, 0.16, focus); // 솔기와 박음질은 파인 선으로 보인다
    t += torch + beam + wave * 0.9;
    float foot = smoothstep(uFloor, uFloor + 0.35, p.y); // 아래로 갈수록 사라진다
    alpha = foot * smoothstep(-0.02, 0.15, nv);
    lit = clamp(t, 0.0, 1.2);
    color = paint(tag, t, min(1.0, red * mix(1.0, 0.55, focus) + 0.5 * wave), 0.5);

    if (rest) alpha = 0.0;

    // ---------- 마름모에서 선이 나와 위에서부터 한 줄씩 그려진다
    vec3 S = lean(aBodyS.xyz * uBodyBox.w + uBodyBox.xyz);
    bodyStart = S;
    bodyOrder = clamp((1.86 - S.y) / 0.95, 0.0, 1.0);
    bodyLong = !rest && mod(code, 1024.0) > 511.5;
    if (uFlow < ${FLOW_SECONDS.toFixed(1)} && !rest) {
      float seed = seedOf(aBodyS.xyz), f = arrive(uFlow / ${(FLOW_SECONDS * 0.84).toFixed(3)}, bodyOrder, seed, aBodyS.w);
      if (f < 1.0) {
        p = pour(uCore, S, f, axis);
        // 흘러내리는 줄기는 카메라가 다 내려온 뒤(scene.js 의 CRANE_SPAN 0.4) 곧 옅어진다: 얼굴 앞에 오래 남지 않게
        float stream = 1.0 - smoothstep(0.36, 0.52, uFlow / ${FLOW_SECONDS.toFixed(1)});
        alpha = f > 0.0 && bodyLong && seed < 0.45 ? 0.9 * stream : 0.0;
        lit = 0.22;
        color = NEWLY;
        fly = 1.0;
        whole = 0.0;
      } else {
        float fresh = 1.0 - smoothstep(1.0, 1.35, f); // 갓 그려진 줄은 빨갛다가 곧 식는다
        color = mix(color, NEWLY, fresh);
        lit = max(lit, 0.30 * fresh);
      }
    }
  }

  // ---------- 페이지의 사물
  if (uMorph > 0.0) {
    vec3 w; float wa = 0.0, wl = 0.4; float wfly = 0.0, wdash = 4.2 * uLong.y, seed = 0.0, order = 0.0; bool thread = false; vec3 from = vec3(0.0), wc = vec3(0.0), wx = vec3(0.0, 1.0, 0.0);
    bool ring = aRing.x > 0.0;
    if (!ring) {
      float codeA = floor(aFrom.w * 65535.0 + 0.5), codeB = floor(aTo.w * 65535.0 + 0.5);
      bool restA = codeA > 60000.0, restB = codeB > 60000.0;
      float itemA = mod(floor(codeA / 8.0), 4.0), itemB = mod(floor(codeB / 8.0), 4.0);
      vec3 sa = aFromS.xyz * uFromBox.w + uFromBox.xyz, sb = aToS.xyz * uToBox.w + uToBox.xyz;
      seed = seedOf(aToS.xyz); order = clamp(0.5 - 0.62 * sb.y, 0.0, 1.0);
      // 다음 사물로. 네비바 · 주소로 바로 들어오면 앞 사물 없이 한가운데를 도는 데서 시작한다
      float order0 = clamp(0.5 - 0.62 * sa.y, 0.0, 1.0), seed0 = seedOf(aFromS.xyz), groove = fract(floor(aLine * 14.0) * 0.618), stage = 5.9;
      bool entering = uSwap >= 1.0 && uEnter < 1.0;
      vec3 trip = vec3(0.0), tripWay = vec3(0.0);
      if (uSwap < 1.0 || entering) {
        vec3 SA = CENTER + toWorld(place(sa, itemA, uFromAt[int(itemA)], uFromBend, uSpin[int(itemA)])), SB = CENTER + toWorld(place(sb, itemB, uToAt[int(itemB)], uToBend, uSpin[int(itemB)]));
        trip = voyage(SA, SB, entering ? mix(0.22, 1.0, uEnter) : uSwap, turnOf(order0, seed0, 1.0 - aFromS.w), turnOf(order, seed, aToS.w), groove, stage, tripWay);
      }
      bool late = stage > 1.5;
      float item = late ? itemB : itemA, bend = late ? uToBend : uFromBend;
      vec3 q = late ? aTo.xyz * uToBox.w + uToBox.xyz : aFrom.xyz * uFromBox.w + uFromBox.xyz;
      vec2 spin = late ? uSpin[int(itemB)] : uSpin[int(itemA)];
      vec4 nt = late ? aToN : aFromN;
      float code = late ? codeB : codeA, tag = mod(code, 8.0), tone = nt.w + 1.0;
      bool rest = late ? restB : restA;
      w = CENTER + toWorld(place(q, item, late ? uToAt[int(itemB)] : uFromAt[int(itemA)], bend, spin));
      // 로고의 줄은 테두리를 따라간다
      vec3 grain = bend > 0.5 ? vec3(0.0, 0.0, 1.0) : late ? uToGrain[int(itemB)] : uFromGrain[int(itemA)];
      vec3 n = toWorld(placeNormal(normalize(nt.xyz), q, item, bend, spin)), g = toWorld(placeNormal(grain, q, item, bend, spin));
      wx = alongOf(n, g);

      vec3 eye = normalize(cameraPosition - w);
      if (mod(code, 2048.0) > 1023.5) { // 따로 담긴 줄: 어느 쪽에서 봐도 보이는 가는 실
        wx = n;
        n = normalize(eye - wx * dot(eye, wx) + 1e-4);
      }
      float nv = dot(n, eye);
      vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(0.0, 1.0, 0.0), F = cross(R, U);
      vec4 c0 = projectionMatrix * viewMatrix * vec4(w, 1.0);
      vec2 dm = (c0.xy / c0.w + uShift - uMouse) * vec2(uAspect, 1.0);
      float spot = exp(-dot(dm, dm) * 9.0) * uTorch;
      w += n * spot * 0.030 * (0.65 + 0.35 * sin(uTime * 4.0 - length(dm) * 16.0)) * (1.0 - bend);

      // 색을 정해 둔 줄(points.js 의 cord): 빛 대신 붉은 정도가 들어 있고, 명암은 밝기에 구워져 있다
      float red, dyed = code > 2047.5 && !rest ? mod(floor(code / 32.0), 16.0) / 15.0 : -1.0;
      float still = stageLight(n, nv, normalize(R * 0.45 + U * 0.75 + F * 0.50), normalize(-R * 0.88 + U * 0.24 + F * 0.06), tag, tone, dyed < 0.0 ? mod(floor(code / 32.0), 16.0) / 15.0 : 1.0, red);
      float t = still + 0.8 * spot * max(nv, 0.0) * tone;
      wa = smoothstep(-0.02, 0.15, nv);
      wl = clamp(t * 1.2, 0.0, 1.2);
      wc = paint(tag, t * 1.35, dyed < 0.0 ? red : dyed, 0.5);
      if (tag > 1.5 && tag < 2.5) wc *= 0.22; // 안감은 거의 까맣게 가라앉는다
      if (bend > 0.5) {
        // 로고: 앞 테두리는 먹빛, 뒤 테두리는 빨강. 토막을 짧고 촘촘하게 놓아 뾰족한 모서리까지 한 줄로 이어진다
        wdash = 2.4 * uLong.y;
        wl = isRed(tag) ? 0.45 * tone : 0.95;
        wc = isRed(tag) ? reds(0.95 * tone) : grays(0.95);
        wa = 1.0;
        if (isRed(tag)) deep = dot(g, eye) > 0.0 ? 0.9995 : 0.9975; // 앞에서 보면 면이 가리고, 뒤에서 보면 면보다 앞이다
      }
      if (rest || (entering && stage < 1.5)) wa = 0.0; // 들어오는 동안에는 앞 사물이 없다
      from = CENTER + toWorld(place(sb, itemB, uToAt[int(itemB)], uToBend, uSpin[int(itemB)]));
      thread = !restB && mod(codeB, 1024.0) > 511.5 && seed < (uToBend > 0.5 ? 1.0 : 0.45);
      if (stage > 0.5 && stage < 3.5) {
        bool before = !entering && !restA && mod(codeA, 1024.0) > 511.5 && seed0 < (uFromBend > 0.5 ? 1.0 : 0.45);
        float round_ = clamp(stage - 2.0, 0.0, 1.0); // 도는 동안 앞 사물의 줄이 다음 사물의 줄로 넘어간다
        w = trip; wx = tripWay;
        wa = 0.9 * max(before ? 1.0 - smoothstep(0.6, 1.0, round_) : 0.0, thread ? smoothstep(0.0, 0.4, round_) : 0.0);
        wl = 0.22; wc = NEWLY; wfly = 1.0; deep = 0.0;
      } else if (stage > 3.5) {
        float fresh = 1.0 - smoothstep(4.0, 4.7, stage);
        wc = mix(wc, NEWLY, fresh);
        wl = max(wl, 0.30 * fresh);
      }
    } else {
      // 사물을 가운데 두고 기울어져 도는 궤도. 같은 반지름의 점은 한 결로 같이 일렁인다
      wdash = 4.2;
      float strand = aRing.x * 23.0;
      float a = aRing.y + uTime * 0.26 / (aRing.x * aRing.x) + uWhirl * (1.6 - 0.6 * aRing.x);
      float r = aRing.x + 0.030 * sin(a * 3.0 - uTime * 0.5 + strand);
      vec3 o = vec3(r * cos(a), aRing.z + 0.050 * sin(a * 2.0 + uTime * 0.35 + strand * 0.7) + 0.018 * sin(a * 5.0 - uTime * 0.6 + strand), r * sin(a)) * uRing;
      float near = o.z / uRing;
      vec3 ox = vec3(-sin(a), 0.0, cos(a));
      float stream = 0.30 + 0.70 * smoothstep(-0.45, 0.75, sin(a * 2.0 - uTime * 0.21 + strand));
      o.zy = turn(0.36) * o.zy;
      o.xy = turn(0.16) * o.xy;
      ox.zy = turn(0.36) * ox.zy;
      ox.xy = turn(0.16) * ox.xy;
      wx = toWorld(ox);
      w = CENTER + toWorld(o);
      vec4 r0 = projectionMatrix * viewMatrix * vec4(w, 1.0);
      vec2 at = r0.xy / r0.w + uShift;
      vec2 dm = (at - uMouse) * vec2(uAspect, 1.0);
      float spot = exp(-dot(dm, dm) * 16.0) * uTorch;
      w += (aRnd.xyz - 0.5) * vec3(0.12, 0.10, 0.12) * spot;
      wa = 0.92 * step(aRnd.w, 0.50) * mix(1.0, 0.42, smoothstep(0.1, -0.9, near)) * stream + spot * 0.35;
      // 가로 화면에서는 왼쪽 글 뒤를 지날 때 흐려진다
      wa *= mix(1.0, mix(0.20, 1.0, smoothstep(-0.50, -0.12, at.x)), uTextSide);
      // 결마다 빨강의 깊이가 다르고, 뒤로 갈수록 가라앉는다
      wc = reds((0.20 + 0.55 * smoothstep(-0.9, 1.1, near)) * mix(0.55, 1.1, fract(strand * 1.37)) + 0.3 * spot);
      wc = 0.68 * mix(grays(0.16 + 0.30 * smoothstep(-0.9, 1.1, near)), wc, smoothstep(1.36, 1.30, aRing.x)); // 바깥 결은 먹빛
    }

    if (ring) wa *= uRingLit;
    if (ring && uEnter < 1.0) wa *= 1.0 - smoothstep(uEnter * 2.2 - 0.12, uEnter * 2.2, fract(aRing.y / 6.28318 + aRing.x * 2.7));

    if (uMorph < 1.0 && ring) {
      p = w; axis = wx; lit = wl; color = wc; dash = wdash; whole = 0.0;
      alpha = wa * (1.0 - smoothstep(uMorph * 1.5 - 0.5, uMorph * 1.5 - 0.38, fract(aRing.y / 6.28318 + aRing.x * 2.7)));
    } else if (uMorph < 1.0) {
      // 댄서의 결이 머리부터 풀려 머리 앞의 한가운데를 돌고, 카메라가 따라가면 다음 화면의 사물이 그려진다. 풀리는 게 보이게 날아가는 줄이 많다
      bool none = aBody.w > 0.9; // 댄서를 아직 못 받았다
      float seed0 = seedOf(aBodyS.xyz), stage;
      vec3 way, trip = voyage(bodyStart, from, uMorph, turnOf(bodyOrder, seed0, 1.0 - aBodyS.w), turnOf(order, seed, aToS.w), fract(floor(aLine * 14.0) * 0.618), stage, way);
      if (stage > 0.5 && stage < 3.5) {
        p = trip; axis = way;
        float round_ = clamp(stage - 2.0, 0.0, 1.0);
        alpha = 0.9 * max(bodyLong && !none && seed0 < 0.72 ? 1.0 - smoothstep(0.6, 1.0, round_) : 0.0, thread ? smoothstep(0.0, 0.4, round_) : 0.0);
        // 날아가는 실: 빨간 실 사이에 먹빛 · 검붉은 실이 섞인다 (배경의 선과 같다)
        float hue = fract((stage < 2.5 ? seed0 : seed) * 7.31);
        color = hue < 0.45 ? NEWLY : hue < 0.75 ? vec3(0.16) : vec3(0.30, 0.03, 0.028);
        lit = 0.22; fly = 1.0; whole = 0.0; dash = 4.2;
      } else if (stage > 3.5) {
        float fresh = 1.0 - smoothstep(4.0, 4.7, stage);
        p = w; alpha = wa; axis = wx; dash = wdash; whole = 0.0;
        color = mix(wc, NEWLY, fresh);
        lit = max(wl, 0.30 * fresh);
      }
    } else {
      axis = wx; lit = wl; fly = wfly; dash = wdash;
      p = w; alpha = wa; color = wc;
    }
  }

  vec4 clip = projectionMatrix * viewMatrix * vec4(p, 1.0);
  clip.xy += uShift * clip.w;
  if (deep > 0.0 && uMorph >= 1.0 && fly < 0.5) clip.z = deep * clip.w;

  // 누른 자리에서 퍼지는 물결 (사물 페이지)
  vec2 q = (clip.xy / clip.w - uPulseAt) * vec2(uAspect, 1.0);
  float hoop = length(q) - uPulse * 1.3;
  float hop = exp(-hoop * hoop * 90.0) * exp(-uPulse * 1.8) * uMorph;
  clip.y += hop * 0.045 * clip.w;
  color = mix(color, reds(1.0), hop);

  // 얼굴 바로 앞을 스치는 점은 흐린다
  vAlpha = alpha * smoothstep(0.10, 0.45, clip.w);
  vColor = color;
  gl_Position = vAlpha < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;

  // 줄을 이루는 짧은 토막: 화면에서의 방향, 반 길이, 빛을 받는 만큼의 반 굵기
  vec4 c2 = projectionMatrix * viewMatrix * vec4(p + axis * 0.01, 1.0);
  c2.xy += uShift * c2.w;
  vec2 d = (c2.xy / c2.w - clip.xy / clip.w) * uPixels * 0.5;
  float far = length(d), lie = clamp(far / (0.01 * projectionMatrix[1][1] / clip.w * uPixels.y * 0.5), 0.0, 1.0);
  // 글자와 겹친 자리의 결은 어두운 곳까지 살아난다
  vInk = whole;
  lit = max(lit, 0.42 * whole * inkAt((clip.xy / clip.w * 0.5 + 0.5) * uPixels).r);
  float W = mix(0.28, 1.6, smoothstep(0.02, 0.9, lit)), L = max(W, mix(dash, 8.0, fly) * lie);
  vMark = vec4(d / max(far, 1e-3), L * uPx, W * uPx);
  vCell = 2.1 * max(L, W) * uPx + 2.0;
  gl_PointSize = vCell;
}`;

export const dotsFragment = /* glsl */ `
uniform vec2 uPixels;
varying float vAlpha, vCell, vInk;
varying vec3 vColor;
varying vec4 vMark; // 방향 cos · sin, 반 길이, 반 폭 (px)
${inked}
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vCell;
  q.y = -q.y;
  float u = dot(q, vMark.xy), v = dot(q, vec2(-vMark.y, vMark.x));
  // k: 굵기만큼의 진하기. 토막이 겹친 자리가 얼룩지지 않게 색에는 이것만 곱한다
  float k = min(1.0, vMark.w * 1.6) * vAlpha, a = k * clamp(vMark.w - abs(v) + 0.5, 0.0, 1.0) * clamp(vMark.z - abs(u) + 0.5, 0.0, 1.0);
  if (a < 0.02) discard;
  vec3 c = vColor * 1.25;
  float ink = inkAt(gl_FragCoord.xy).r * vInk;
  c = mix(c, uInkColor * (0.42 + 1.5 * max(c.r, c.g)), ink); // 글자와 겹치면 글자의 색으로 물든다
  gl_FragColor = vec4(c * k, a);
}`;

/* 화면에 놓인 큰 글자. 댄서 밖에서는 면이고, 댄서와 겹치면 면이 사라져 결이 비치고 테두리만 남는다 (stencil 로 가른다) */
export const inkVertex = /* glsl */ `
uniform vec4 uInkBox;
uniform vec2 uPixels;
void main() { gl_Position = vec4((uInkBox.xy + uv * uInkBox.zw) / uPixels * 2.0 - 1.0, 0.0, 1.0); }`;
export const inkFragment = /* glsl */ `
uniform float uInside;
${inked}
void main() {
  vec2 ink = inkAt(gl_FragCoord.xy);
  float bleed = uInside < 0.5 ? inkBleed(gl_FragCoord.xy) : 0.0; // 번짐은 댄서 밖에서만
  float a = mix(max(ink.r, 0.85 * bleed), ink.g + ink.r * 0.10, uInside);
  if (a < 0.01) discard;
  gl_FragColor = vec4(uInkColor, a);
}`;

/* 보이지 않는 검은 몸: 앞의 모양이 뒤쪽 점을 가리게만 한다. 겉의 점이 묻히지 않게 보는 쪽에서 조금 물리고, vShow 만큼 자잘하게 채워진다 */
const shadeOut = /* glsl */ `
attribute vec2 aMark; // 마감 · 조각 번호
uniform vec2 uShift;
varying vec3 vAt;
varying vec2 vShow;   // 채워진 정도 · 아래로 갈수록 사라지는 정도
void settle(vec3 world, float back) {
  vec4 v = viewMatrix * vec4(world, 1.0);
  v.xyz *= 1.0 + back / length(v.xyz);
  gl_Position = projectionMatrix * v;
  gl_Position.xy += uShift * gl_Position.w;
}`;
export const bodyShadeVertex = /* glsl */ `
uniform float uFloor, uBodyShade, uTime;
${shadeOut}
${tools}
${lighting}
void main() {
  vAt = position;
  // 가운데부터 모인다: 얼굴과 손이 마지막 
  vShow = vec2(uBodyShade * 1.9 - 0.9 * smoothstep(0.05, 0.60, length(position - vec3(0.0, 1.44, 0.1))), smoothstep(uFloor, uFloor + 0.35, position.y));
  settle(lean(breathe(position, aMark.x, uTime)), 0.003);
}`;
export const thingShadeVertex = /* glsl */ `
uniform vec3 uShadeAt[4];
uniform float uShadeBend, uThingShade;
${shadeOut}
${tools}
${placing}
void main() {
  int i = int(aMark.y + 0.5);
  vAt = position;
  vShow = vec2(uThingShade, 1.0);
  settle(CENTER + toWorld(place(position, aMark.y, uShadeAt[i], uShadeBend, uSpin[i])), 0.004);
  if (aMark.x > 8.5) { // 비치는 면: 색은 없고, 저 뒤로 밀어 둔 로고의 뒤 테두리만 가린다
    vShow.y = 0.0;
    gl_Position.z = 0.9985 * gl_Position.w;
  }
}`;
export const shadeFragment = /* glsl */ `
varying vec3 vAt;
varying vec2 vShow;
${tools}
void main() {
  vec3 cell = floor(vAt * 500.0);
  if (hash(cell.xy + cell.z * 17.31) > vShow.x * 1.02) discard;
  gl_FragColor = vec4(0.0, 0.0, 0.0, vShow.y);
}`;

/* 빈 공간에 떠다니는 먼지: 카메라 둘레 상자 안에서 돌려 쓴다. 가까운 것은 크고 흐리다 */
export const dustVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uPx, uAspect, uTorch, uDust, uTextSide;
uniform vec2 uShift, uMouse;
varying float vAlpha;
varying vec3 vColor;
${tools}
const vec3 BOX = vec3(5.0, 2.8, 5.0);
void main() {
  vec3 drift = vec3(0.030, 0.026, 0.018) * uTime + 0.06 * vec3(sin(uTime * 0.31 + aSeed.y * 40.0), sin(uTime * 0.23 + aSeed.z * 40.0), cos(uTime * 0.27 + aSeed.x * 40.0));
  vec3 w = cameraPosition + mod(aSeed.xyz * BOX + drift - cameraPosition, BOX) - 0.5 * BOX;
  vec4 view = viewMatrix * vec4(w, 1.0);
  float d = -view.z;
  vec4 clip = projectionMatrix * view;
  clip.xy += uShift * clip.w;
  vec2 at = clip.xy / clip.w;
  vec2 dm = (at - uMouse) * vec2(uAspect, 1.0);
  float spot = exp(-dot(dm, dm) * 10.0) * uTorch;
  float close = 1.0 - smoothstep(0.35, 1.3, d);
  float a = 0.75 * smoothstep(0.18, 0.5, d) * (1.0 - smoothstep(1.7, 2.45, d)) * mix(1.0, 0.45, close);
  a = (a + spot * 0.22) * uDust;
  // 왼쪽 글 뒤에서는 옅게
  a *= mix(1.0, 0.35, uTextSide * smoothstep(0.0, -0.45, at.x));
  vAlpha = a;
  vColor = aSeed.w > 0.6 ? grays(0.34) : reds(0.34);
  gl_Position = a < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
  gl_PointSize = uPx * 3.4 * mix(0.85, 1.05, aSeed.w) * mix(1.0, 2.0, close);
}`;
export const dustFragment = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5))); }`;

/* 맨 뒤: 등 뒤의 붉은 빛과 선이 나오는 마름모의 빛. 아주 어두워서 띠가 지지 않게 흩뿌린다 */
export const glowVertex = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
export const glowFragment = /* glsl */ `
uniform vec2 uGlowAt, uFlashAt, uPixels;
uniform vec3 uGlow;   // 세기 · 가로 퍼짐 · 세로 퍼짐
uniform float uFlash, uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = gl_FragCoord.xy / uPixels * 2.0 - 1.0;
  float aspect = uPixels.x / uPixels.y;
  vec2 g = (uv - uGlowAt) * vec2(aspect, 1.0) * uGlow.yz;
  float glow = uGlow.x * exp(-dot(g, g));
  vec2 f = (uv - uFlashAt) * vec2(aspect, 1.0);
  float d2 = dot(f, f);
  vec3 c = vec3(0.62, 0.035, 0.045) * glow;
  c += uFlash * vec3(0.62, 0.05, 0.05) * exp(-d2 * 40.0);
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0 * step(0.0005, glow + uFlash);
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;
