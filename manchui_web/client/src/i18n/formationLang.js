import { useSyncExternalStore } from "react";
import { addWords, hasWords, lang, setLangSource } from "../pages/ClubRoom/Team/Formation/model/i18n.js";
import { firstLang } from "./firstLang.js";

/**
 * 대형 서비스(/formation) 화면의 말. 동아리방과 소개 사이트는 늘 한국어다.
 * 낱말표는 그 말로 볼 때만 받는다. 라우터가 첫 화면을 그리기 전에 loadWords 를 부른다 (App.jsx)
 */
const SAVED_KEY = "formation:lang";
const WORDS = { en: () => import("./en/index.js").then((file) => file.en) };

function readSaved() {
  try {
    return window.localStorage.getItem(SAVED_KEY);
  } catch {
    return null;
  }
}

let picked = firstLang({
  search: window.location.search,
  saved: readSaved(),
  languages: navigator.languages ?? [navigator.language],
  userAgent: navigator.userAgent,
});
const inService = () => /^\/formation(\/|$)/.test(window.location.pathname);
setLangSource(() => (inService() && hasWords(picked) ? picked : "ko"));

/** 그 말의 낱말표를 받는다. 이미 받았으면 바로 끝난다 */
export async function loadWords(code = picked) {
  if (!hasWords(code)) addWords(code, await WORDS[code]());
}

const listeners = new Set();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 말을 바꾼다. 다음에 와도 이 말로 보인다 */
export async function changeLang(code) {
  await loadWords(code);
  picked = code;
  try {
    window.localStorage.setItem(SAVED_KEY, code);
  } catch {
    /* 저장 공간이 없으면 이번에만 */
  }
  listeners.forEach((listener) => listener());
}

/** 지금 말. 바뀌면 다시 그린다 */
export const useFormationLang = () => useSyncExternalStore(subscribe, lang);

/** 서버에 알릴 지금 말. 한국어면 아무것도 보내지 않는다 */
export const langHeaders = () => (lang() === "ko" ? {} : { "X-Formation-Lang": lang() });

/** 서버가 한 말이 지금 화면의 말인지 */
export const inOurWords = (text) => lang() === "ko" || !/[가-힣]/.test(text);

/** 다른 말로 온 서버의 말은 버린다. 그러면 화면이 제 말로 적어 둔 글이 나온다 */
export function dropOtherWords(error) {
  const data = error.response?.data;
  if (typeof data?.message === "string" && !inOurWords(data.message)) delete data.message;
}
