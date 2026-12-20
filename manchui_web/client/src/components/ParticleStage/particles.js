/**
 * 점 무대로 가는 통로. three 를 부르지 않아서 첫 묶음이 커지지 않는다.
 * 무거운 장면(scene.js)은 처음 필요할 때 받아, 공개 페이지를 오가는 동안 계속 쓴다
 */

/** 화면 위에서 흘러내린 선이 댄서로 다 감길 때까지 (초) */
export const FLOW_SECONDS = 1.9;

/**
 * 홈에 댄서 말고 다른 선 그림도 띄우는지: 첫 화면을 돌아다니는 선 다발, 주요 활동 · 자주 묻는 질문의 사물,
 * 영상 테두리와 연표의 첫 점으로 모이는 선 (LineVeil · ActivityModel). 지금은 꺼 둔다.
 * 선 다발은 예전 순서(맨 위가 긴 로고 화면, 맨 아래가 댄서)에 맞춰져 있다. 다시 켜려면 lines.js 의 HERO · rise · station 을 지금 순서에 맞게 고쳐야 한다
 */
export const HOME_EXTRAS = false;
/** 소개(ABOUT)의 만취 로고: 페이지의 로고와 그 위를 채우는 선 (MainPage · LineVeil). 지금은 꺼 둔다. true 로 바꾸면 그대로 돌아온다 */
export const ABOUT_LOGO = false;

/** 홈 첫 화면(댄서)의 진행. JoinSection 이 매 프레임 적고 장면이 읽는다 */
export const home = {
  near: false, // 그 섹션이 화면에 걸쳐 있는지
  top: 0, // 한 화면짜리 칸의 위끝 (px)
  flow: 0, // 선이 풀려 나와 감긴 정도 (0 ~ FLOW_SECONDS)
  entry: "first", // 홈에 들어온 길: "first" 처음(검은 화면 뒤 카메라가 위에서 내려온다) · "back" 다른 페이지에서 돌아왔다(앞 페이지의 사물이 있던 데서 선이 흘러온다)
  ink: null, // 무대가 그릴 큰 글자 { place: 글자와 자리를 돌려준다(ink.js), drawn: 무대가 그리기 시작하면 부른다 }
  hold: 0, // 다 모인 뒤 더 내린 정도 0~1
  away: false, // 첫 화면에서 내려가기 시작했다: 큰 글자가 줄로 풀려 사라진다 (다시 맨 위로 오면 돌아온다)
  slots: new Set(), // 사물을 띄울 칸들 { name: things.js 의 이름, box: 칸의 자리를 돌려준다 }
  /** 그중 화면 가운데에 가장 가까운 것. 없으면 null */
  get act() {
    let near = null, least = Infinity;
    for (const slot of this.slots) {
      const box = slot.box(), off = box ? Math.abs(box.top + box.height / 2 - window.innerHeight / 2) : Infinity;
      if (off < least) { least = off; near = slot; }
    }
    return near;
  },
};

/**
 * 배경의 선(LineVeil)과 무대가 주고받는 것. 선이 한곳으로 모여 돌면, 무대가 거기서부터 사물을 그린다.
 * gather: 모인 정도 0~1 (적는 쪽은 배경의 선), taken: 사물이 그려지기 시작해 선을 거둬도 된다 · busy: 사물이 아직 풀리는 중이라 선이 기다려야 한다
 * loose: 홈에 떠 있는 사물을 풀어낼 정도 0~1. 풀린 결은 선이 되어 연표로 간다 (적는 쪽은 배경의 선)
 * hold: 홈으로 돌아온 사물이 어디로 이어질지 정하는 중이라 선은 가만히 있는다 (적는 쪽은 무대)
 */
export const relay = { gather: 1, taken: false, busy: false, hold: false, loose: 0 };
/** 이만큼 모이면 사물이 그려지기 시작한다 */
export const GATHERED = 0.8;

/** 페이지의 사물이 놓이는 자리: 화면 좌표(-1~1)와, 거기서 1m 가 차지하는 높이의 비율 */
export const pageSpot = (portrait) => (portrait ? { x: 0, y: 0.42, unit: 1 / 3.77 } : { x: 0.34, y: 0, unit: 1 / 2.61 });
/** 주요 활동의 칸에 놓이는 사물의 크기 (px) */
export const actSize = ({ width, height }) => 0.84 * Math.min(height, width * 0.95);

let host = null;
let canvas = null;
let calm = false;
let view = null;
let scene = null;
let opening = null;

/** 지금 쓸 수 있는 장면. 아직 못 받았거나 WebGL 이 없으면 null */
export const getStage = () => scene;

/** 장면을 받아 켠다. 실패하면 null: 그림 없이 글만 보인다 */
export function openStage() {
  const el = canvas;
  if (!el) return Promise.resolve(null);
  opening ??= import("./scene")
    .then(({ createScene }) => {
      if (canvas !== el) return null;
      scene = createScene(el, { calm, home });
      scene.setView(view);
      return scene;
    })
    .catch((error) => {
      console.warn("점 무대를 켜지 못함", error);
      opening = null;
      return null;
    });
  return opening;
}

/** 캔버스를 만들어 붙인다. 돌려주는 함수로 치운다 */
export function attachStage(element, calmNow) {
  host = element;
  calm = calmNow;
  canvas = document.createElement("canvas");
  host.append(canvas);
  if (view && view !== "home") void openStage();
  return () => {
    scene?.dispose();
    canvas.remove();
    scene = opening = canvas = null;
  };
}

/** 보여 줄 것: null · "home" · things.js 의 이름. toAct: 홈의 주요 활동으로 바로 들어왔다 */
export function setStageView(next, toAct = false) {
  if (next === view) return;
  view = next;
  scene?.setView(view, toAct);
  // 홈은 첫 화면의 JoinSection 이 첫 그림이 나간 뒤에 켠다
  if (view && view !== "home") void openStage();
}
