/**
 * 웹 앱(홈 화면) 설치.
 * 크롬·엣지는 beforeinstallprompt 이벤트를 앱이 켜질 때 한 번 보내므로, 마이페이지에 가기 전에
 * 지나가 버리지 않게 main.jsx 에서 initPwaInstall() 로 일찍 잡아 둔다.
 * iOS 사파리는 이 이벤트가 없어서 "공유 → 홈 화면에 추가" 안내로 대신한다.
 */
import { useSyncExternalStore } from "react";
import { installEnv, isSnoozed, SNOOZE_KEY } from "./pwaInstallEnv.mjs";

let deferredPrompt = null;
let installed = false;
let started = false;
const listeners = new Set();
let snapshot = null;

function emit() {
  snapshot = null;
  listeners.forEach((fn) => fn());
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export function initPwaInstall() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // 브라우저 기본 미니 배너 대신 우리 버튼·알림으로 띄운다
    deferredPrompt = e;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    emit();
  });
}

function getSnapshot() {
  if (snapshot) return snapshot;
  const nav = typeof navigator === "undefined" ? {} : navigator;
  const env = installEnv(nav.userAgent || "", isStandalone() || installed, nav.maxTouchPoints || 0);
  snapshot = { ...env, canPrompt: !env.installed && Boolean(deferredPrompt) };
  return snapshot;
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** { installed, ios, inApp, canPrompt } */
export function usePwaInstall() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** 설치 창을 띄운다. 결과: "accepted" | "dismissed" | "unavailable" */
export async function promptInstall() {
  const e = deferredPrompt;
  if (!e) return "unavailable";
  deferredPrompt = null; // 한 번 쓴 이벤트는 다시 못 쓴다
  emit();
  try {
    await e.prompt();
    const { outcome } = await e.userChoice;
    return outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    return "unavailable";
  }
}

export function isNoticeSnoozed() {
  try {
    return isSnoozed(localStorage.getItem(SNOOZE_KEY), Date.now());
  } catch {
    return false;
  }
}

export function snoozeNotice() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now()));
  } catch {
    /* 저장이 막혀 있으면 이번 세션만 닫힌다 */
  }
}

export const IOS_GUIDE = "공유 버튼을 누르고\n'홈 화면에 추가'를 선택해 주세요.";
export const IN_APP_GUIDE =
  "카카오톡·인스타그램 같은 앱 안에서는 설치할 수 없어요.\n크롬이나 사파리로 열어서 설치해 주세요.";
export const MENU_GUIDE = "브라우저 메뉴에서 '앱 설치' 또는\n'홈 화면에 추가'를 선택해 주세요.";
