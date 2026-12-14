import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { seoFor } from "./seoPages";

function setAttr(selector, name, value) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(name, value);
}

function applySeo(meta) {
  document.title = meta.title;
  setAttr('meta[name="description"]', "content", meta.description);
  setAttr('link[rel="canonical"]', "href", meta.url);
  setAttr('meta[property="og:url"]', "content", meta.url);
  setAttr('meta[property="og:title"]', "content", meta.ogTitle);
  setAttr('meta[property="og:description"]', "content", meta.description);
}

/**
 * 공개 페이지(MainLayout)에서 페이지를 옮기면 제목 · 설명 · 대표 주소도 바꾼다.
 * 공개 페이지를 떠나면(동아리방 · 관리자) 홈 정보로 되돌린다.
 */
export default function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    applySeo(seoFor(pathname));
  }, [pathname]);
  useEffect(() => () => applySeo(seoFor("/")), []);
  return null;
}
