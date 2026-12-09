import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [react(), pretendardFontDisplayBlock],
  server: {
    host: "0.0.0.0", // 외부 접속 허용
    port: 5173, // 포트 번호 확인
    strictPort: true,
    allowedHosts: ["localhost"],
  },
});
