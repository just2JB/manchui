const { inLang } = require("./english");

/**
 * 앱이 연 로그인 창에 서버가 그리는 화면: 구글 · 카카오 · Apple 로 갈 때와 앱으로 돌아갈 때.
 *
 * 갈 곳을 알아도 바로 보내지(302) 않고 이 화면을 먼저 보인다. 방금 연 창은 첫 화면이 올 때까지 아무것도 없어
 * 멈춘 것처럼 보이는데, 브라우저는 다음 화면이 올 때까지 지금 화면을 남겨 두므로 그동안 이것이 보인다.
 * 스크립트 없이 만든다 (CSP 는 이 화면에 적은 스크립트를 막는다).
 */
const NAME = "FormPlay";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ESCAPES[c]);

/** 표시: 재생 표시(▶)로 선 여섯 사람 (웹 formationBrand.js 와 같은 그림). 줄마다 묶어, 기다리는 동안 뒷줄부터 차례로 켠다 */
const LINES = [[[12.1, 9], [12.1, 18], [12.1, 27]], [[19.9, 13.5], [19.9, 22.5]], [[27.7, 18]]];
const MARK = `<svg width="72" height="72" viewBox="0 0 36 36" aria-hidden="true"><rect x="1" y="1" width="34" height="34" rx="10"/>${LINES.map(
  (line) => `<g>${line.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.8"/>`).join("")}</g>`,
).join("")}</svg>`;

const STYLE = `
:root{--back:#fff;--ink:#18181b;--sub:#52525b}
@media(prefers-color-scheme:dark){:root{--back:#0b0b0c;--ink:#f2f2f3;--sub:#a1a1aa}}
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;background:var(--back);color:var(--ink);font:500 16px/1.5 system-ui,sans-serif;text-align:center;word-break:keep-all}
rect{fill:var(--ink);opacity:.08}
circle{fill:var(--ink)}
g:last-child circle{fill:#ff655c}
h1{margin:20px 0 0;font-size:20px;line-height:1.4;font-weight:700}
p{margin:6px 0 0;color:var(--sub)}
a{box-sizing:border-box;width:100%;max-width:360px;margin-top:28px;padding:14px;border-radius:12px;background:var(--ink);color:var(--back);font-weight:700;text-decoration:none;animation:in .2s .7s both}
a:active{opacity:.8}
a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
.wait g{animation:on 1.2s ease-in-out infinite both}
.wait g:nth-of-type(2){animation-delay:.16s}
.wait g:nth-of-type(3){animation-delay:.32s}
@keyframes in{from{opacity:0}}
@keyframes on{0%,70%,to{opacity:.25}35%{opacity:1}}
@media(prefers-reduced-motion:reduce){.wait g{animation:none}}`;

/**
 * 화면 하나를 보낸다.
 * to: 뜨자마자 이어서 갈 주소 · note: 가는 동안 보일 글 (표시가 움직인다)
 * button: 저절로 가지 못했을 때 누를 단추. 바로 넘어갈 때 깜빡이지 않게 조금 뒤에 보인다
 */
function showLoginPage(res, { title = NAME, note, to, button, lang = "ko" }) {
  const tab = inLang(lang, "로그인");
  const url = to && escapeHtml(to);
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">${url ? `<meta http-equiv="refresh" content="0;url=${url}">` : ""}<title>${tab}</title><style>${STYLE}</style>`;
  const body = `<h1>${escapeHtml(title)}</h1>${note ? `<p role="status">${escapeHtml(note)}</p>` : ""}${button ? `<a href="${url}">${escapeHtml(button)}</a>` : ""}`;
  res.set("Cache-Control", "no-store").type("html").send(`<!doctype html><html lang="${lang}"><head>${head}</head><body${note ? ' class="wait"' : ""}>${MARK}${body}</body></html>`);
}

module.exports = { showLoginPage };
