import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  patchRecommendationInLists,
  useInvalidateClubRecommendations,
} from "../../../queries/useClubQueries";
import apiClient, { serverUrl } from "../../../api/apiClient";
import { clubKeys } from "../../../queries/clubQueryKeys";
import RecommendCardThumb from "./RecommendCardThumb";
import { useAuth } from "../../../context/AuthContext";
import {
  IoBookmark,
  IoBookmarkOutline,
  IoChevronBack,
  IoChevronForward,
  IoEllipsisVertical,
  IoHeart,
  IoHeartOutline,
  IoOpenOutline,
  IoShareSocialOutline,
} from "react-icons/io5";
import InstagramLinkArt from "./InstagramLinkArt";
import {
  extractYouTubeId,
  getLinkThumbnailUrl,
  isInstagramLink,
} from "./linkThumbnailUrl";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { popJelly } from "../../../utils/jelly";
import {
  likePatchFromResponse,
  optimisticLikePatch,
  optimisticScrapPatch,
  reactionSnapshot,
  scrapPatchFromResponse,
} from "./recommendationReactions";
import "./Recommend.css";
import "./RecommendDetail.css";

const RecommendDetail = () => {
  const { id } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  /** 목록에서 왔으면 뒤로 가기(검색 조건 유지), 주소로 바로 왔으면 목록으로 */
  const goBack = () => {
    if (location.key !== "default" && window.history.length > 1) nav(-1);
    else nav("/club/recommend");
  };
  const goTag = (label) => nav(`/club/recommend?tag=${encodeURIComponent(label)}`);

  /** 목록에서 넘겨준 정렬 · 검색 조건 (없으면 최신순 전체) — 다음 글로 넘어가도 그대로 이어 간다 */
  const listCtx = location.state?.listCtx ?? { sort: "latest", q: "" };
  const adjacentQuery = useQuery({
    queryKey: [...clubKeys.all, "recommendations", "adjacent", id, listCtx.sort, listCtx.q],
    queryFn: async () => {
      const res = await apiClient.get(`/api/recommendations/${id}/adjacent`, {
        params: { sort: listCtx.sort, q: listCtx.q || undefined },
      });
      return res.data;
    },
    enabled: Boolean(serverUrl && id),
    staleTime: 60 * 1000,
  });
  const nextItem = adjacentQuery.data?.next ?? null;
  const prevItem = adjacentQuery.data?.prev ?? null;
  /** 앞뒤 글로는 기록을 쌓지 않고 바꾼다: 뒤로 가기는 늘 목록으로 */
  const goTo = (targetId) =>
    nav(`/club/recommend/${targetId}`, { replace: true, state: { ...location.state, listCtx } });

  const modal = useManchuiModal();

  const [item, setItem] = useState(null);
  const itemRef = useRef(null);
  itemRef.current = item;
  const [switching, setSwitching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const [manageMenuOpen, setManageMenuOpen] = useState(false);
  const manageMenuRef = useRef(null);

  /** signal: 다른 글로 넘어가면 끊긴다. 늦게 온 이전 글의 응답이 지금 글을 덮어쓰지 않게 */
  const load = useCallback(async (signal) => {
    if (!serverUrl || !id) {
      setLoading(false);
      setError("잘못된 경로입니다.");
      return;
    }
    // 이미 글이 떠 있으면(다음 · 랜덤으로 넘어갈 때) 스켈레톤 대신 지금 글을 흐리게 두고 바꾼다
    const switching = itemRef.current != null;
    if (switching) setSwitching(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/api/recommendations/${id}`, {
        withCredentials: true,
        signal,
      });
      if (signal.aborted) return;
      const it = res.data?.item;
      if (!it) {
        setError("추천을 찾을 수 없습니다.");
        setItem(null);
        return;
      }
      setItem(it);
      if (switching) window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      if (signal.aborted) return;
      setItem(null);
      setError(e?.response?.data?.message || "추천을 불러오지 못했습니다.");
    } finally {
      if (!signal.aborted) {
        setLoading(false);
        setSwitching(false);
      }
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    setManageMenuOpen(false);
  }, [id]);

  useEffect(() => {
    if (!manageMenuOpen) return;
    const onDoc = (e) => {
      if (manageMenuRef.current && !manageMenuRef.current.contains(e.target)) {
        setManageMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setManageMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [manageMenuOpen]);

  const queryClient = useQueryClient();
  const invalidateRecommendations = useInvalidateClubRecommendations();
  /** 상세에서 누른 좋아요 · 스크랩도 목록 캐시에 같이 반영. 응답이 오기 전에 다른 글로 넘어갔으면 화면은 그대로 둔다 */
  const patchItem = (targetId, patch) => {
    setItem((prev) => (prev?._id === targetId ? { ...prev, ...patch } : prev));
    patchRecommendationInLists(queryClient, targetId, patch);
  };
  /** 지운 글을 목록 캐시에서 바로 빼고, 다음에 열 때 새로 받게 한다 */
  const removeFromLists = (targetId) => {
    queryClient.setQueriesData({ queryKey: [...clubKeys.all, "recommendations"] }, (old) =>
      old?.pages
        ? {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.filter((it) => it._id !== targetId),
            })),
          }
        : old,
    );
    invalidateRecommendations();
  };

  const handleToggleLike = async () => {
    if (!user?._id) {
      await modal("로그인 후 이용할 수 있습니다.");
      return;
    }
    if (!item?._id) return;
    const snapshot = reactionSnapshot(item);
    const optimistic = optimisticLikePatch(item);
    patchItem(item._id, optimistic);
    setBusyAction("like");
    try {
      const res = await apiClient.post(
        `/api/recommendations/${item._id}/like`,
        {},
        { withCredentials: true },
      );
      patchItem(item._id, likePatchFromResponse(res, { ...item, ...optimistic }));
    } catch (e) {
      patchItem(item._id, {
        likedByMe: snapshot.likedByMe,
        likeCount: snapshot.likeCount,
      });
      await modal(e?.response?.data?.message || "좋아요 처리에 실패했습니다.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleScrap = async () => {
    if (!user?._id) {
      await modal("로그인 후 이용할 수 있습니다.");
      return;
    }
    if (!item?._id) return;
    const snapshot = reactionSnapshot(item);
    const optimistic = optimisticScrapPatch(item);
    patchItem(item._id, optimistic);
    setBusyAction("scrap");
    try {
      const res = await apiClient.post(
        `/api/recommendations/${item._id}/scrap`,
        {},
        { withCredentials: true },
      );
      patchItem(item._id, scrapPatchFromResponse(res, { ...item, ...optimistic }));
    } catch (e) {
      patchItem(item._id, {
        scrapedByMe: snapshot.scrapedByMe,
        scrapCount: snapshot.scrapCount,
      });
      await modal(e?.response?.data?.message || "스크랩 처리에 실패했습니다.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (!item?._id) return;
    if (!(await modal("이 추천을 삭제할까요?", "confirm"))) return;
    try {
      await apiClient.delete(`/api/recommendations/${item._id}`, {
        withCredentials: true,
      });
      removeFromLists(item._id);
      // 뒤로 가기로 지운 글에 돌아가지 않게 이 자리를 목록으로 바꾼다
      nav("/club/recommend", { replace: true });
    } catch (e) {
      await modal(e?.response?.data?.message || "삭제에 실패했습니다.");
    }
  };

  const youtubeId = item ? extractYouTubeId(item.videoUrl) : null;
  const isInstagram = item ? isInstagramLink(item.videoUrl) : false;
  const thumbUrl =
    item && !youtubeId && !isInstagram
      ? getLinkThumbnailUrl(item.videoUrl, item.thumbnailUrl)
      : null;
  const tags = Array.isArray(item?.tags) ? item.tags : [];
  const hasBody = Boolean(item?.body && String(item.body).trim());
  const hasVideoLink = Boolean(item?.videoUrl && String(item.videoUrl).trim());
  const showManage = Boolean(item?.canEdit);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: item?.title || "곡 추천", url });
        return;
      }
    } catch (e) {
      if (e?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      await modal("링크를 복사했습니다.");
    } catch {
      await modal("링크 복사에 실패했습니다.");
    }
  };

  const header = (
    <header className="recommendDetail__header">
      <button
        type="button"
        className="recommendDetail__back"
        onClick={goBack}
        aria-label="뒤로"
      >
        <IoChevronBack size={22} aria-hidden />
      </button>
      <h1 className="recommendDetail__title">곡 추천</h1>
      {item && showManage ? (
        <div className="recommendDetail__moreWrap" ref={manageMenuRef}>
          <button
            type="button"
            className="recommendDetail__moreBtn"
            aria-label="더보기"
            aria-expanded={manageMenuOpen}
            aria-haspopup="menu"
            onClick={() => setManageMenuOpen((v) => !v)}
          >
            <IoEllipsisVertical size={20} aria-hidden />
          </button>
          {manageMenuOpen ? (
            <ul ref={popJelly} className="recommendDetail__moreMenu" role="menu" aria-label="글 관리">
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="recommendDetail__moreItem"
                  onClick={() => {
                    setManageMenuOpen(false);
                    nav(`/club/recommend/${item._id}/edit`);
                  }}
                >
                  수정
                </button>
              </li>
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="recommendDetail__moreItem recommendDetail__moreItem--danger"
                  onClick={() => {
                    setManageMenuOpen(false);
                    void handleDelete();
                  }}
                >
                  삭제
                </button>
              </li>
            </ul>
          ) : null}
        </div>
      ) : null}
    </header>
  );

  if (loading) {
    return (
      <div className="recommend recommendDetail" aria-busy="true">
        {header}
        <article className="recommendDetail__card">
          <div className="recommendDetail__mediaSkeleton" aria-hidden />
          <div className="recommendDetail__lineSkeleton" aria-hidden />
          <div className="recommendDetail__lineSkeleton recommendDetail__lineSkeleton--short" aria-hidden />
        </article>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="recommend recommendDetail">
        {header}
        <p className="recommendDetail__error">{error || "없음"}</p>
        <button
          type="button"
          className="recommendDetail__errorBtn"
          onClick={() => nav("/club/recommend")}
        >
          추천 목록으로
        </button>
      </div>
    );
  }

  const dateLabel = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <div className="recommend recommendDetail">
      {header}

      <article
        key={item._id}
        className={`recommendDetail__card recommendDetail__card--in${switching ? " recommendDetail__card--switching" : ""}`}
      >
        {youtubeId ? (
          <div className="recommendDetail__videoWrap">
            <iframe
              className="recommendDetail__youtube"
              src={`https://www.youtube.com/embed/${youtubeId}`}
              title={item.title ? `${item.title} 영상` : "YouTube 영상"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        ) : isInstagram ? (
          <a
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="recommendDetail__thumbLink recommendDetail__instaLink"
            aria-label="Instagram 링크 열기"
          >
            <InstagramLinkArt variant="detail" />
          </a>
        ) : thumbUrl ? (
          <a
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="recommendDetail__thumbLink"
            aria-label="영상·음원 링크 열기"
          >
            <img
              className="recommendDetail__thumb"
              src={thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </a>
        ) : null}

        <div className="recommendDetail__head">
          <h2 className="recommendDetail__songTitle">{item.title}</h2>
          {item.authorName || dateLabel ? (
            <p className="recommendDetail__byline">
              {item.authorName ? <span className="recommendDetail__author">{item.authorName}</span> : null}
              {item.authorName && dateLabel ? <span aria-hidden> · </span> : null}
              {dateLabel ? <time dateTime={new Date(item.createdAt).toISOString()}>{dateLabel}</time> : null}
            </p>
          ) : null}
        </div>

        <div className="recommendDetail__actionBar">
          <div className="recommendDetail__actions">
            <div className="recCard__stat">
              <button
                type="button"
                className={`recCard__iconBtn${item.likedByMe ? " recCard__iconBtn--active" : ""}`}
                disabled={!user?._id || busyAction === "like"}
                title={user?._id ? "좋아요" : "로그인 후 이용 가능"}
                aria-pressed={Boolean(item.likedByMe)}
                onClick={handleToggleLike}
              >
                {item.likedByMe ? (
                  <IoHeart aria-hidden className="recCard__heart" />
                ) : (
                  <IoHeartOutline aria-hidden />
                )}
              </button>
              <span className="recCard__statNum" aria-label="좋아요 수">
                {item.likeCount ?? 0}
              </span>
            </div>
            <div className="recCard__stat">
              <button
                type="button"
                className={`recCard__iconBtn${item.scrapedByMe ? " recCard__iconBtn--scrapActive" : ""}`}
                disabled={!user?._id || busyAction === "scrap"}
                title={user?._id ? "스크랩" : "로그인 후 이용 가능"}
                aria-pressed={Boolean(item.scrapedByMe)}
                onClick={handleToggleScrap}
              >
                {item.scrapedByMe ? (
                  <IoBookmark aria-hidden />
                ) : (
                  <IoBookmarkOutline aria-hidden />
                )}
              </button>
              <span className="recCard__statNum" aria-label="스크랩 수">
                {item.scrapCount ?? 0}
              </span>
            </div>
            <button
              type="button"
              className="recCard__iconBtn"
              title="공유"
              aria-label="공유"
              onClick={() => void handleShare()}
            >
              <IoShareSocialOutline aria-hidden />
            </button>
          </div>
          {hasVideoLink ? (
            <a
              href={item.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="recommendDetail__openBtn"
            >
              원본 열기
              <IoOpenOutline aria-hidden />
            </a>
          ) : null}
        </div>

        {tags.length > 0 ? (
          <div className="recCard__tags recommendDetail__tags" aria-label="태그 (누르면 같은 태그 추천 보기)">
            {tags.map((t) => {
              const label = String(t).replace(/^#+/, "").trim();
              if (!label) return null;
              return (
                <button
                  key={label}
                  type="button"
                  className="recCard__hashtag recCard__hashtag--clickable"
                  onClick={() => goTag(label)}
                >
                  #{label}
                </button>
              );
            })}
          </div>
        ) : null}

        {hasBody ? (
          <section className="recommendDetail__section" aria-label="추천하는 이유">
            <p className="recCard__body recCard__body--detail">{item.body}</p>
          </section>
        ) : null}
      </article>

      {/* 이전 · 다음 추천: 목록과 같은 순서로 이어 보기 (같은 크기 카드 두 개) */}
      {adjacentQuery.isLoading ? (
        <nav className="recommendDetail__nextNav" aria-hidden>
          <div className="recommendDetail__adj recommendDetail__adj--loading" />
          <div className="recommendDetail__adj recommendDetail__adj--loading" />
        </nav>
      ) : nextItem || prevItem ? (
        <nav className="recommendDetail__nextNav" aria-label="이전 · 다음 추천">
          {[
            { dir: "prev", it: prevItem, label: "이전 추천" },
            {
              dir: "next",
              it: nextItem,
              label: adjacentQuery.data?.wrapped ? "처음으로" : "다음 추천",
            },
          ].map(({ dir, it, label }) =>
            it ? (
              <button
                key={dir}
                type="button"
                className={`recommendDetail__adj recommendDetail__adj--${dir}`}
                onClick={() => goTo(it._id)}
              >
                <span className="recommendDetail__adjThumb">
                  <RecommendCardThumb videoUrl={it.videoUrl} thumbnailUrl={it.thumbnailUrl} itemId={it._id} />
                </span>
                <span className="recommendDetail__adjLabel">
                  {dir === "prev" ? <IoChevronBack aria-hidden /> : null}
                  {label}
                  {dir === "next" ? <IoChevronForward aria-hidden /> : null}
                </span>
                <strong className="recommendDetail__adjTitle">{it.title}</strong>
              </button>
            ) : (
              <span key={dir} className="recommendDetail__adj recommendDetail__adj--empty" aria-hidden />
            ),
          )}
        </nav>
      ) : null}
    </div>
  );
};

export default RecommendDetail;
