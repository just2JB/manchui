import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import words from "./scripts/eslintWords.js";

export default [
  { ignores: ["dist"] },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: "latest",
        ecmaFeatures: { jsx: true },
        sourceType: "module",
      },
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "no-unused-vars": "off",
      "react/prop-types": "off",
    },
  },
  {
    // 대형 서비스의 화면과, 그 화면도 쓰는 공용 파일. 동아리방 · 소개 사이트는 한국어뿐이다
    files: [
      "src/pages/Formation/**/*.{js,jsx}",
      "src/pages/ClubRoom/Team/Formation/**/*.{js,jsx}",
      "src/api/formationSession.js",
      "src/hooks/{ManchuiModal.jsx,useSlow.js}",
      "src/layouts/{ProtectedRoute,RouteError}.jsx",
    ],
    ignores: [
      "**/model/i18n.js",
      // 자음으로 이름 찾기
      "**/panels/nameSearch.js",
      // 약관 · 방침은 말마다 글 전체가 따로 있다
      "src/pages/Formation/legal/ko/**",
    ],
    plugins: { formplay: { rules: { words } } },
    rules: { "formplay/words": "error" },
  },
];
