import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./api/apiClient";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./index.css";
import App from "./App.jsx";
import { initPwaInstall } from "./utils/pwaInstall";

if (typeof window !== "undefined") {
  window.history.scrollRestoration = "manual";
}
// 설치 이벤트는 앱이 켜질 때 한 번 오므로 화면을 그리기 전에 잡아 둔다
initPwaInstall();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
