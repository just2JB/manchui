import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import apiClient, { serverUrl } from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import {
  IoChevronBack,
  IoClipboardOutline,
  IoCloseCircle,
  IoLinkOutline,
  IoMusicalNotesOutline,
} from "react-icons/io5";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import {
  useInvalidateClubRecommendations,
  usePopularRecommendTagsQuery,
} from "../../../queries/useClubQueries";
import {
  normalizeEditorDraftTag,
  tagLineFromEditorState,
  tagListHasTag,
  toggleTagInList,
} from "./hashtagUtils";
import { RECOMMEND_SUGGESTED_TAGS } from "./recommendSuggestedTags";
import { getLinkThumbnailUrl, isInstagramLink } from "./linkThumbnailUrl";
import "./RecommendEditor.css";

const TITLE_MAX = 100;
const BODY_MAX = 5000;

/** 영상 제목에 붙는 군더더기: (Official Video) [MV] | 4K 등 */
const TITLE_NOISE =
  /\s*[([【「]\s*[^)\]】」]*?(official|m\/?v\b|music video|video|lyrics?|audio|visualizer|4k|remaster|performance|live clip|teaser|가사|뮤직비디오|공식)[^)\]】」]*[)\]】」]/gi;

function cleanFetchedTitle(raw) {
  if (!raw) return "";
  let t = String(raw).replace(TITLE_NOISE, " ");
  t = t.replace(/\s*[|｜].*$/, ""); // "곡 | 채널" 뒤쪽은 버린다
  t = t.replace(/\s+(official\s+)?(m\/?v|music video)\s*$/i, "");
  t = t.replace(/\s+/g, " ").trim();
  return t.slice(0, TITLE_MAX);
}

/** 링크처럼 보이면 https:// 붙인 주소, 아니면 null */
function normalizeLink(raw) {
  const v = String(raw ?? "").trim();
  if (!v || /\s/.test(v)) return null;
  const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProto);
    return u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

const emptyForm = () => ({
  title: "",
  videoUrl: "",
  body: "",
});

/** 링크 주소 → 어떤 서비스인지 (미리보기 문구용) */
const LINK_SERVICES = [
  [/youtu\.?be/i, "YouTube"],
  [/instagram\.com/i, "Instagram"],
  [/spotify\.com/i, "Spotify"],
  [/melon\.com/i, "멜론"],
  [/soundcloud\.com/i, "SoundCloud"],
  [/vimeo\.com/i, "Vimeo"],
  [/tiktok\.com/i, "TikTok"],
  [/music\.apple\.com/i, "Apple Music"],
  [/genie\.co\.kr/i, "지니"],
  [/vibe\.naver\.com/i, "VIBE"],
];

function describeLink(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { known: false, label: "" };
  let host = "";
  try {
    host = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).hostname;
  } catch {
    return { known: false, label: "링크 형식이 아닌 것 같아요" };
  }
  const hit = LINK_SERVICES.find(([pattern]) => pattern.test(host));
  return hit ? { known: true, label: `${hit[1]} 링크` } : { known: false, label: host.replace(/^www\./, "") };
}

const RecommendEditor = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const nav = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const modal = useManchuiModal();
  const invalidateRecommendations = useInvalidateClubRecommendations();

  const [form, setForm] = useState(emptyForm);
  const [committedTags, setCommittedTags] = useState([]);
  const [tagDraft, setTagDraft] = useState("");
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  /** 링크로 가져온 미리보기: { url, status: "loading"|"done"|"error", title, author, thumbnailUrl, siteName, duplicate } */
  const [preview, setPreview] = useState(null);
  /** 사용자가 제목을 직접 고쳤으면 자동으로 덮어쓰지 않는다 */
  const titleTouchedRef = useRef(isEdit);
  const urlInputRef = useRef(null);
  const popularTagsQuery = usePopularRecommendTagsQuery();
  const suggestedTags = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const t of [...(popularTagsQuery.data ?? []).map((x) => x.tag), ...RECOMMEND_SUGGESTED_TAGS]) {
      const key = String(t).toLowerCase();
      if (!t || seen.has(key)) continue;
      seen.add(key);
      out.push(t);
      if (out.length >= 10) break;
    }
    return out;
  }, [popularTagsQuery.data]);

  const normalizedUrl = normalizeLink(form.videoUrl);

  /** 링크가 바뀌면 잠시 뒤 서버에서 제목 · 썸네일을 받아 온다 */
  useEffect(() => {
    if (!normalizedUrl || !serverUrl || !user?._id) {
      setPreview(null);
      return undefined;
    }
    let cancelled = false;
    setPreview((p) => (p?.url === normalizedUrl ? p : { url: normalizedUrl, status: "loading" }));
    const t = setTimeout(async () => {
      try {
        const res = await apiClient.get("/api/recommendations/preview", {
          params: { url: normalizedUrl },
          withCredentials: true,
        });
        if (cancelled) return;
        const d = res.data ?? {};
        setPreview({ url: normalizedUrl, status: "done", ...d });
        const fetchedTitle = cleanFetchedTitle(d.title);
        if (fetchedTitle && !titleTouchedRef.current) {
          setForm((f) => ({ ...f, title: fetchedTitle }));
        }
      } catch {
        if (!cancelled) setPreview({ url: normalizedUrl, status: "error" });
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [normalizedUrl, user?._id]);

  const pasteFromClipboard = async () => {
    try {
      const text = (await navigator.clipboard.readText())?.trim();
      if (text) {
        setForm((f) => ({ ...f, videoUrl: text }));
        return;
      }
    } catch {
      /* 권한이 없으면 입력칸으로 */
    }
    urlInputRef.current?.focus();
  };

  const clearLink = () => {
    setForm((f) => ({ ...f, videoUrl: "", title: titleTouchedRef.current ? f.title : "" }));
    setPreview(null);
    urlInputRef.current?.focus();
  };

  const loadItem = useCallback(async () => {
    if (!isEdit || !serverUrl) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    setForbidden(false);
    try {
      const res = await apiClient.get(`/api/recommendations/${id}`, {
        withCredentials: true,
      });
      const item = res.data?.item;
      if (!item) {
        setLoadError("불러올 수 없습니다.");
        return;
      }
      if (!item.canEdit) {
        setForbidden(true);
        return;
      }
      setForm({
        title: item.title || "",
        videoUrl: item.videoUrl || "",
        body: item.body || "",
      });
      setCommittedTags(Array.isArray(item.tags) ? item.tags : []);
      setTagDraft("");
    } catch (e) {
      setLoadError(e?.response?.data?.message || "추천을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [isEdit, id]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!serverUrl || !user?._id) {
      await modal("로그인 후 이용할 수 있습니다.");
      return;
    }
    if (!form.title.trim() || !normalizedUrl) {
      await modal(!normalizedUrl ? "링크를 확인해 주세요." : "제목을 적어 주세요.");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      title: form.title.trim(),
      videoUrl: normalizedUrl,
      tagLine: tagLineFromEditorState(committedTags, tagDraft),
    };
    try {
      let savedId = id;
      if (isEdit) {
        await apiClient.patch(`/api/recommendations/${id}`, payload, {
          withCredentials: true,
        });
      } else {
        const res = await apiClient.post("/api/recommendations", payload, {
          withCredentials: true,
        });
        savedId = res.data?.recommendation?._id;
      }
      invalidateRecommendations();
      // 완료 알림 없이 글로: 수정은 왔던 상세로 돌아가고, 새 글은 방금 올린 글로 (뒤로 가면 목록)
      if (isEdit && location.key !== "default") nav(-1);
      else nav(savedId ? `/club/recommend/${savedId}` : "/club/recommend", { replace: true });
    } catch (err) {
      await modal(err?.response?.data?.message || "저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (location.key !== "default") nav(-1);
    else nav("/club/recommend");
  };

  const commitTag = useCallback((rawTag) => {
    const normalized = String(rawTag ?? "")
      .replace(/^#+/, "")
      .trim();
    if (!normalized) return;
    setCommittedTags((prev) => {
      if (prev.some((t) => t.toLowerCase() === normalized.toLowerCase())) {
        return prev;
      }
      return [...prev, normalized];
    });
  }, []);

  const tryCommitDraft = useCallback(
    (raw) => {
      const tag = normalizeEditorDraftTag(raw);
      if (!tag) return false;
      commitTag(tag);
      setTagDraft("");
      return true;
    },
    [commitTag],
  );

  const handleTagDraftChange = useCallback(
    (e) => {
      const next = e.target.value;
      if (/\s$/.test(next)) {
        if (tryCommitDraft(next.trimEnd())) return;
      }
      setTagDraft(next);
    },
    [tryCommitDraft],
  );

  const handleTagKeyDown = useCallback(
    (e) => {
      if (e.key === "Backspace") {
        if (e.nativeEvent?.isComposing) return;
        const el = e.currentTarget;
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        if (start === 0 && end === 0 && !tagDraft && committedTags.length > 0) {
          e.preventDefault();
          setCommittedTags((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (e.key === "Enter" && e.nativeEvent?.isComposing) return;

      const isSpace =
        e.code === "Space" ||
        e.key === " " ||
        e.key === "Spacebar" ||
        (e.key === "" && (e.keyCode === 32 || e.which === 32));
      const isEnter = e.key === "Enter";
      if (!isSpace && !isEnter) return;

      if (isSpace && e.nativeEvent?.isComposing) return;

      const draft = e.currentTarget.value;
      if (!normalizeEditorDraftTag(draft)) return;
      e.preventDefault();
      tryCommitDraft(draft);
    },
    [tryCommitDraft, tagDraft, committedTags.length],
  );

  const handleTagKeyUp = useCallback(
    (e) => {
      if (e.nativeEvent?.isComposing) return;
      const isSpace =
        e.code === "Space" ||
        e.key === " " ||
        e.key === "Spacebar" ||
        (e.key === "" && (e.keyCode === 32 || e.which === 32));
      if (!isSpace) return;
      const el = e.currentTarget;
      const v = el.value;
      const sel = el.selectionStart ?? v.length;
      const before = v.slice(0, sel);
      if (!/\s$/.test(before)) return;
      const tag = normalizeEditorDraftTag(before.trimEnd());
      if (!tag) return;
      commitTag(tag);
      setTagDraft(v.slice(sel));
    },
    [commitTag],
  );

  const removeCommittedTag = useCallback((label) => {
    setCommittedTags((prev) =>
      prev.filter((t) => t.toLowerCase() !== label.toLowerCase()),
    );
  }, []);

  if (forbidden) {
    return (
      <div className="recommendEditor">
        <div className="recommendEditor__error">
          수정할 권한이 없습니다.
          <br />
          <button
            type="button"
            className="recommendEditor__errorLink"
            onClick={() => nav("/club/recommend")}
          >
            추천 목록으로
          </button>
        </div>
      </div>
    );
  }

  if (isEdit && loadError) {
    return (
      <div className="recommendEditor">
        <div className="recommendEditor__error">{loadError}</div>
        <div style={{ textAlign: "center" }}>
          <button
            type="button"
            className="recommendEditor__errorLink"
            onClick={() => nav("/club/recommend")}
          >
            추천 목록으로
          </button>
        </div>
      </div>
    );
  }

  if (isEdit && loading) {
    return (
      <div className="recommendEditor">
        <div className="recommendEditor__loading">불러오는 중…</div>
      </div>
    );
  }

  const linkInfo = describeLink(form.videoUrl);
  const previewLoading = preview?.status === "loading";
  const previewThumb = isInstagramLink(form.videoUrl)
    ? null
    : preview?.thumbnailUrl || getLinkThumbnailUrl(normalizedUrl ?? "");
  /** 새 글: 링크를 넣기 전엔 나머지 칸을 접어 둔다 (링크 → 나머지 순서) */
  const showRest = isEdit || Boolean(normalizedUrl);
  const siteLabel = preview?.siteName || linkInfo.label;

  return (
    <div className="recommendEditor">
      <header className="recommendEditor__header">
        <button
          type="button"
          className="recommendEditor__back"
          onClick={handleBack}
          aria-label="뒤로"
        >
          <IoChevronBack size={22} aria-hidden />
        </button>
        <h1 className="recommendEditor__headTitle">
          {isEdit ? "추천 수정" : "곡 추천하기"}
        </h1>
      </header>

      <form className="recommendEditor__form" onSubmit={handleSubmit}>
        {/* 1. 링크: 붙여 넣으면 제목 · 썸네일을 가져온다 */}
        <div className="recommendEditor__field">
          <label htmlFor="re-url" className="recommendEditor__label">
            영상·음원 링크 <span className="recommendEditor__req">필수</span>
          </label>
          <div className="recommendEditor__urlWrap">
            <IoLinkOutline className="recommendEditor__urlIcon" aria-hidden />
            <input
              id="re-url"
              ref={urlInputRef}
              type="url"
              inputMode="url"
              className="recommendEditor__input recommendEditor__input--url"
              value={form.videoUrl}
              onChange={(e) => setForm((f) => ({ ...f, videoUrl: e.target.value }))}
              placeholder="https:// 링크 붙여 넣기"
              autoComplete="off"
              autoFocus={!isEdit}
              required
            />
            {form.videoUrl ? (
              <button
                type="button"
                className="recommendEditor__urlAction"
                onClick={clearLink}
                aria-label="링크 지우기"
              >
                <IoCloseCircle aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className="recommendEditor__urlAction recommendEditor__urlAction--paste"
                onClick={() => void pasteFromClipboard()}
              >
                <IoClipboardOutline aria-hidden />
                붙여넣기
              </button>
            )}
          </div>

          {normalizedUrl ? (
            <div
              className={`recommendEditor__preview${previewLoading ? " recommendEditor__preview--loading" : ""}`}
              data-known={linkInfo.known || preview?.siteName ? true : undefined}
              aria-live="polite"
            >
              <span className="recommendEditor__previewMedia">
                {previewThumb ? (
                  <img src={previewThumb} alt="" className="recommendEditor__previewImg" />
                ) : (
                  <IoMusicalNotesOutline className="recommendEditor__previewIcon" aria-hidden />
                )}
              </span>
              <span className="recommendEditor__previewText">
                <small className="recommendEditor__previewSite">{siteLabel}</small>
                <strong>
                  {previewLoading
                    ? "…"
                    : preview?.title || "제목 없음"}
                </strong>
                {preview?.author ? <small>{preview.author}</small> : null}
              </span>
            </div>
          ) : form.videoUrl.trim() ? (
            <p className="recommendEditor__hint recommendEditor__hint--warn">링크를 확인해 주세요</p>
          ) : null}

          {preview?.duplicate && String(preview.duplicate._id) !== String(id ?? "") ? (
            <p className="recommendEditor__dup">
              이미 올라온 곡이에요 ·{" "}
              <button
                type="button"
                className="recommendEditor__dupLink"
                onClick={() => nav(`/club/recommend/${preview.duplicate._id}`)}
              >
                {preview.duplicate.title} 보기
              </button>
            </p>
          ) : null}
        </div>

        {showRest ? (
          <>
            {/* 2. 제목 (링크에서 가져온 값, 고칠 수 있음) */}
            <div className="recommendEditor__field recommendEditor__field--reveal">
              <label htmlFor="re-title" className="recommendEditor__label">
                제목 <span className="recommendEditor__req">필수</span>
                <span className="recommendEditor__count">{form.title.length}/{TITLE_MAX}</span>
              </label>
              <input
                id="re-title"
                className="recommendEditor__input recommendEditor__input--title"
                value={form.title}
                onChange={(e) => {
                  titleTouchedRef.current = true;
                  setForm((f) => ({ ...f, title: e.target.value.slice(0, TITLE_MAX) }));
                }}
                placeholder="곡 이름 - 아티스트"
                required
              />
            </div>

            {/* 3. 태그 */}
            <div className="recommendEditor__field recommendEditor__field--reveal">
              <label htmlFor="re-tags" className="recommendEditor__label">
                태그 <span className="recommendEditor__opt">선택</span>
              </label>
              <div className="recommendEditor__suggestedTags" role="group" aria-label="자주 쓰는 태그">
                {suggestedTags.map((tag) => {
                  const active = tagListHasTag(committedTags, tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`recommendEditor__tagChip${active ? " recommendEditor__tagChip--active" : ""}`}
                      aria-pressed={active}
                      onClick={() => setCommittedTags((prev) => toggleTagInList(prev, tag))}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
              <div className="recommendEditor__tagBox">
                {committedTags
                  .filter((t) => !suggestedTags.some((s) => s.toLowerCase() === t.toLowerCase()))
                  .map((t) => (
                    <button
                      key={t.toLowerCase()}
                      type="button"
                      className="recommendEditor__tagCommitChip"
                      onClick={() => removeCommittedTag(t)}
                      aria-label={`태그 ${t} 빼기`}
                    >
                      #{t} <span aria-hidden>×</span>
                    </button>
                  ))}
                <input
                  id="re-tags"
                  type="text"
                  className="recommendEditor__tagInputField"
                  value={tagDraft}
                  onChange={handleTagDraftChange}
                  onKeyDown={handleTagKeyDown}
                  onKeyUp={handleTagKeyUp}
                  placeholder="태그 추가"
                  autoComplete="off"
                />
              </div>
            </div>

            {/* 4. 한마디 */}
            <div className="recommendEditor__field recommendEditor__field--reveal">
              <label htmlFor="re-body" className="recommendEditor__label">
                추천하는 이유 <span className="recommendEditor__opt">선택</span>
              </label>
              <textarea
                id="re-body"
                className="recommendEditor__input recommendEditor__textarea"
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                maxLength={BODY_MAX}
                placeholder="무드, 안무 포인트 등"
                rows={4}
              />
            </div>
          </>
        ) : null}

        <div className="recommendEditor__actions">
          <button
            type="button"
            className="recommendEditor__btn recommendEditor__btn--ghost"
            onClick={handleBack}
            disabled={saving}
          >
            취소
          </button>
          <button
            type="submit"
            className="recommendEditor__btn recommendEditor__btn--primary"
            disabled={saving || !user?._id || !form.title.trim() || !normalizedUrl}
          >
            {saving ? "저장 중…" : isEdit ? "저장하기" : "추천 올리기"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RecommendEditor;
