import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { SEO_PAGES, formationHtml, seoFor, withSeo } from "./src/seo/seoPages.js";

/**
 * Pretendard 패키지 CSS 는 font-display: swap 이라 기본 글꼴로 먼저 그렸다가 바뀌며 글자가 흔들린다.
 * 글자 범위별로 나뉜 작은 woff2 라 받는 시간이 짧아서, 받을 때까지 잠깐 기다렸다 처음부터 Pretendard 로 그린다.
 */
const pretendardFontDisplayBlock = {
  name: "pretendard-font-display-block",
  enforce: "pre",
  transform(code, id) {
    if (!id.includes("pretendardvariable-dynamic-subset.css")) return null;
    return code.replaceAll("font-display: swap", "font-display: block");
  },
};

/**
 * 검색 로봇 · 카카오톡 미리보기는 JS 를 안 돌리고 처음 받은 HTML 의 제목 · 설명만 본다.
 * 공개 페이지마다 제목 · 설명 · 대표 주소를 넣은 HTML 을 따로 만든다 (/join → join/index.html).
 */
const seoPageHtml = {
  name: "seo-page-html",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const index = bundle["index.html"];
    if (!index || index.type !== "asset") return;
    const html = String(index.source);
    index.source = withSeo(html, seoFor("/"));
    this.emitFile({ type: "asset", fileName: "formation/index.html", source: formationHtml(html) });
    for (const path of Object.keys(SEO_PAGES)) {
      if (path === "/") continue;
      this.emitFile({
        type: "asset",
        fileName: `${path.slice(1)}/index.html`,
        source: withSeo(html, seoFor(path)),
      });
    }
  },
};

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [react(), pretendardFontDisplayBlock, seoPageHtml],
  // 관리자 아카이브 그래프에서만 쓰는 d3-force 는 늦게 발견되면 미리 묶은 버전이 어긋나 504 로 화면이 깨진다 → 처음부터 묶기
  optimizeDeps: {
    include: ["d3-force", "three", "three/addons/controls/OrbitControls.js"],
  },
  server: {
    host: "0.0.0.0", // 외부 접속 허용
    port: 5173, // 포트 번호 확인
    strictPort: true,
    allowedHosts: ["localhost"],
  },
});
