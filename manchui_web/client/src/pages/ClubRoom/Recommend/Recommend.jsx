import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  IoAdd,
  IoCloseCircle,
  IoGridOutline,
  IoListOutline,
  IoSearch,
  IoShuffle,
} from "react-icons/io5";
import apiClient from "../../../api/apiClient";
import { useAuth } from "../../../context/AuthContext";
import { clubKeys } from "../../../queries/clubQueryKeys";
import {
  patchRecommendationInLists,
  usePopularRecommendTagsQuery,
  useRecommendationsInfiniteQuery,
} from "../../../queries/useClubQueries";
import GumTabs from "../GumTabs";
import RecommendationCard from "./RecommendationCard";
import RecommendationCardSkeleton from "./RecommendationCardSkeleton";
import { useListMotion } from "./useListMotion";
import {
  joinSearchQuery,
  stripTrailingIncompleteHashtag,
} from "./hashtagUtils";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import {
  likePatchFromResponse,
  optimisticLikePatch,
  optimisticScrapPatch,
  reactionSnapshot,
  scrapPatchFromResponse,
} from "./recommendationReactions";
import "./Recommend.css";

const SKELETON_INITIAL = 6;
const SKELETON_MORE = 3;

const SORT_OPTIONS = [
  { value: "latest", label: "최신" },
  { value: "likes_desc", label: "인기" },
  { value: "title_asc", label: "가나다" },
];
const SORT_VALUES = new Set(SORT_OPTIONS.map((o) => o.value));

/** 보기 방식: 목록(한 줄씩) · 그리드(썸네일 크게). 기기에 기억 */
const VIEW_KEY = "manchui-recommend-view";
function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

/** 주소 ?tag=a,b → ["a","b"] */
function tagsFromParam(raw) {
  return String(raw ?? "")
    .split(",")
    .map((t) => t.replace(/^#+/, "").trim())
    .filter(Boolean);
}

const Recommend = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();

  /** 검색 조건은 주소에 둔다: 상세에 갔다 돌아와도, 상세의 태그를 눌러 와도 그대로 */
  const [searchParams, setSearchParams] = useSearchParams();
  const [sort, setSort] = useState(() => {
    const v = searchParams.get("sort");
    return SORT_VALUES.has(v) ? v : "latest";
  });
  const [committedTags, setCommittedTags] = useState(() => tagsFromParam(searchParams.get("tag")));
  const [queryRest, setQueryRest] = useState(() => searchParams.get("q") ?? "");
  const [debouncedQ, setDebouncedQ] = useState(() =>
    joinSearchQuery(tagsFromParam(searchParams.get("tag")), searchParams.get("q") ?? "").trim(),
  );
  const [view, setView] = useState(readView);
  const changeView = (next) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* 저장 못 해도 이번엔 적용 */
    }
  };
  const composingRef = useRef(false);
  const [composeTick, setComposeTick] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const loadMoreRef = useRef(null);
  const popularTagsQuery = usePopularRecommendTagsQuery();

  /** 상세 화면 태그를 눌러 ?tag= 로 다시 들어오면 그 태그로 바꾼다 */
  const tagParam = searchParams.get("tag") ?? "";
  const lastWrittenTagRef = useRef(tagParam);
  useEffect(() => {
    if (tagParam === lastWrittenTagRef.current) return;
    lastWrittenTagRef.current = tagParam;
    setCommittedTags(tagsFromParam(tagParam));
    setQueryRest(searchParams.get("q") ?? "");
    const nextSort = searchParams.get("sort");
    setSort(SORT_VALUES.has(nextSort) ? nextSort : "latest");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagParam]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (committedTags.length) next.set("tag", committedTags.join(","));
    const q = stripTrailingIncompleteHashtag(queryRest).trim();
    if (q) next.set("q", q);
    if (sort !== "latest") next.set("sort", sort);
    lastWrittenTagRef.current = next.get("tag") ?? "";
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
    // 글자마다 주소를 바꾸지 않고, 검색이 실제로 걸릴 때(디바운스 후)만 쓴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, sort]);

  const hasFilter = committedTags.length > 0 || queryRest.trim().length > 0;
  const clearFilters = () => {
    setCommittedTags([]);
    setQueryRest("");
  };
  const toggleTagFilter = (tag) => {
    setCommittedTags((prev) =>
      prev.some((t) => t.toLowerCase() === tag.toLowerCase())
        ? prev.filter((t) => t.toLowerCase() !== tag.toLowerCase())
        : [...prev, tag],
    );
  };
  const popularTags = useMemo(() => {
    const list = (popularTagsQuery.data ?? []).map((x) => x.tag);
    // 지금 걸려 있는 태그가 목록에 없으면 앞에 붙여서 끌 수 있게
    const extra = committedTags.filter(
      (t) => !list.some((x) => x.toLowerCase() === t.toLowerCase()),
    );
    return [...extra, ...list];
  }, [popularTagsQuery.data, committedTags]);

  const listQueryKey = clubKeys.recommendations(sort, debouncedQ);
  const {
    data,
    isLoading,
    isError,
    isPlaceholderData,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useRecommendationsInfiniteQuery(sort, debouncedQ);

  const items = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );
  const loading = isLoading;
  const loadingMore = isFetchingNextPage;
  const hasMore = Boolean(hasNextPage);
  /** 보여 줄 목록이 하나도 없을 때만. 뒤에서 새로 받다 실패한 것이면 있던 목록을 그대로 둔다 */
  const loadFailed = isError && !data;

  const searchInputForApi = useMemo(
    () =>
      joinSearchQuery(committedTags, stripTrailingIncompleteHashtag(queryRest)),
    [committedTags, queryRest],
  );

  useEffect(() => {
    // 입력을 멈추고 0.4초 지나야 검색한다 (한글 조합 중에는 기다림). 같은 검색어면 다시 받지 않는다
    if (composingRef.current) return undefined;
    const next = searchInputForApi.trim();
    const t = setTimeout(() => setDebouncedQ((prev) => (prev === next ? prev : next)), 400);
    return () => clearTimeout(t);
  }, [searchInputForApi, composeTick]);

  useEffect(() => {
    const el = loadMoreRef.current;
    // 다음 장이 실패했으면 저절로 다시 받지 않는다 (끝없이 되풀이된다). '다시 시도'를 누르면 이어진다
    if (!el || !hasMore || loading || loadingMore || isFetchNextPageError) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (loadingMore) return;
        void fetchNextPage();
      },
      { rootMargin: "160px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, isFetchNextPageError, fetchNextPage, items.length]);

  /** 지금 목록뿐 아니라 다른 정렬 · 검색 목록 캐시에도 같이 반영 (최신순에서 누르고 인기순으로 가도 그대로) */
  const patchItem = (id, patch) => patchRecommendationInLists(queryClient, id, patch);

  const handleToggleLike = async (item) => {
    if (!user?._id) {
      await modal("로그인 후 이용할 수 있습니다.");
      return;
    }
    const id = item._id;
    const snapshot = reactionSnapshot(item);
    const optimistic = optimisticLikePatch(item);
    patchItem(id, optimistic);
    setBusyId(id);
    setBusyAction("like");
    try {
      const res = await apiClient.post(
        `/api/recommendations/${id}/like`,
        {},
        { withCredentials: true },
      );
      patchItem(
        id,
        likePatchFromResponse(res, { ...item, ...optimistic }),
      );
    } catch (e) {
      patchItem(id, {
        likedByMe: snapshot.likedByMe,
        likeCount: snapshot.likeCount,
      });
      await modal(e?.response?.data?.message || "좋아요 처리에 실패했습니다.");
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const handleToggleScrap = async (item) => {
    if (!user?._id) {
      await modal("로그인 후 이용할 수 있습니다.");
      return;
    }
    const id = item._id;
    const snapshot = reactionSnapshot(item);
    const optimistic = optimisticScrapPatch(item);
    patchItem(id, optimistic);
    setBusyId(id);
    setBusyAction("scrap");
    try {
      const res = await apiClient.post(
        `/api/recommendations/${id}/scrap`,
        {},
        { withCredentials: true },
      );
      patchItem(
        id,
        scrapPatchFromResponse(res, { ...item, ...optimistic }),
      );
    } catch (e) {
      patchItem(id, {
        scrapedByMe: snapshot.scrapedByMe,
        scrapCount: snapshot.scrapCount,
      });
      await modal(e?.response?.data?.message || "스크랩 처리에 실패했습니다.");
    } finally {
      setBusyId(null);
      setBusyAction(null);
    }
  };

  const removeSearchTag = useCallback((label) => {
    setCommittedTags((prev) =>
      prev.filter((t) => t.toLowerCase() !== label.toLowerCase()),
    );
  }, []);

  const appendTagToSearch = useCallback((rawLabel) => {
    const normalized = String(rawLabel ?? "")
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

  const handleSearchTextChange = useCallback((e) => {
    const next = e.target.value;
    const m = next.match(/#([^\s#]+)\s$/);
    if (m) {
      const tag = m[1].trim();
      if (tag) {
        const before = next.slice(0, next.lastIndexOf("#")).trimEnd();
        setCommittedTags((prev) => {
          if (prev.some((t) => t.toLowerCase() === tag.toLowerCase())) {
            return prev;
          }
          return [...prev, tag];
        });
        setQueryRest(before);
        return;
      }
    }
    setQueryRest(next);
  }, []);

  const handleSearchKeyDown = useCallback((e) => {
    if (e.key === "Backspace") {
      if (e.nativeEvent?.isComposing) return;
      const el = e.currentTarget;
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (start === 0 && end === 0 && committedTags.length > 0) {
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
    const m = draft.match(/#([^\s#]+)$/);
    if (!m) return;
    const tag = m[1].trim();
    if (!tag) return;
    e.preventDefault();
    const before = draft.slice(0, draft.lastIndexOf("#")).trimEnd();
    setCommittedTags((prev) => {
      if (prev.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        return prev;
      }
      return [...prev, tag];
    });
    setQueryRest(before);
  }, [committedTags.length]);

  const handleSearchKeyUp = useCallback((e) => {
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
    const m = before.match(/#([^\s#]+)\s$/);
    if (!m) return;
    const tag = m[1].trim();
    if (!tag) return;
    const prefix = before.slice(0, before.lastIndexOf("#")).trimEnd();
    const suffix = v.slice(sel);
    setCommittedTags((prev) => {
      if (prev.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        return prev;
      }
      return [...prev, tag];
    });
    setQueryRest([prefix, suffix].filter(Boolean).join(" "));
  }, []);

  const [randomBusy, setRandomBusy] = useState(false);
  const goRandom = async () => {
    if (randomBusy) return;
    setRandomBusy(true);
    try {
      const res = await apiClient.get("/api/recommendations/random");
      if (res.data?.id) nav(`/club/recommend/${res.data.id}`, { state: { listCtx: { sort, q: debouncedQ } } });
    } catch (e) {
      await modal(
        e?.response?.status === 404
          ? "아직 추천이 없어요."
          : "추천을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setRandomBusy(false);
    }
  };
  /** 상세에서 '다음 추천'을 같은 정렬 · 검색 순서로 이어 가도록 넘긴다 */
  const linkState = useMemo(() => ({ listCtx: { sort, q: debouncedQ } }), [sort, debouncedQ]);
  /** 새로 나타난 카드만 들어오고, 남은 카드는 새 자리로 미끄러진다 */
  const itemIds = useMemo(() => items.map((it) => String(it._id)), [items]);
  const { containerRef: listRef, entering } = useListMotion(itemIds, isPlaceholderData, view);
  const enterOrder = useMemo(() => {
    const m = new Map();
    let n = 0;
    for (const id of itemIds) if (entering.has(id)) m.set(id, Math.min(n++, 10));
    return m;
  }, [itemIds, entering]);
  const sortIndex = Math.max(0, SORT_OPTIONS.findIndex((o) => o.value === sort));

  const goNew = async () => {
    if (!user?._id) {
      await modal("로그인 후 등록할 수 있습니다.");
      return;
    }
    nav("/club/recommend/new");
  };

  return (
    <div className="recommend">
      <div className="recommend__top">
        <h1 className="recommend__title">곡 추천</h1>
      </div>

      <div className="recommend__toolbar" role="search">
        <div className="recommend__searchWrap" data-spot="recommend-search">
          <IoSearch className="recommend__searchIcon" aria-hidden />
          <div className="recommend__searchFlow">
            {committedTags.length > 0 ? (
              <div className="recommend__searchChips" aria-label="태그 필터">
                {committedTags.map((t) => (
                  <button
                    key={`${t.toLowerCase()}`}
                    type="button"
                    className="recommend__searchChip"
                    onClick={() => removeSearchTag(t)}
                    aria-label={`태그 ${t} 검색에서 제거`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            ) : null}
            <input
              id="recommend-search"
              type="search"
              className="recommend__search recommend__search--plain"
              placeholder="검색"
              value={queryRest}
              onChange={handleSearchTextChange}
              onKeyDown={handleSearchKeyDown}
              onKeyUp={handleSearchKeyUp}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={() => {
                composingRef.current = false;
                setComposeTick((n) => n + 1);
              }}
              enterKeyHint="search"
              aria-label="검색어"
            />
          </div>
          {hasFilter ? (
            <button
              type="button"
              className="recommend__searchClear"
              onClick={clearFilters}
              aria-label="검색 지우기"
            >
              <IoCloseCircle aria-hidden />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          className="recommend__randomBtn"
          data-spot="recommend-random"
          onClick={() => void goRandom()}
          disabled={randomBusy}
          title="아무 추천이나 보기"
        >
          <IoShuffle aria-hidden />
          <span>랜덤</span>
        </button>
      </div>

      {/* 많이 쓴 태그 · 정렬: 한 줄 */}
      <div className="recommend__filterRow">
        <GumTabs
          className="recommend__sortSeg"
          role="radiogroup"
          aria-label="정렬"
          active={sortIndex}
          style={{ "--seg-n": SORT_OPTIONS.length }}
        >
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={sort === o.value}
              className={`recommend__sortSegBtn${sort === o.value ? " recommend__sortSegBtn--on" : ""}`}
              onClick={() => setSort(o.value)}
            >
              {o.label}
            </button>
          ))}
        </GumTabs>
        {popularTags.length > 0 ? (
          <div className="recommend__tagRail" role="group" aria-label="많이 쓴 태그">
            {popularTags.map((tag) => {
              const on = committedTags.some((t) => t.toLowerCase() === tag.toLowerCase());
              return (
                <button
                  key={tag.toLowerCase()}
                  type="button"
                  aria-pressed={on}
                  className={`recommend__tagRailChip${on ? " recommend__tagRailChip--on" : ""}`}
                  onClick={() => toggleTagFilter(tag)}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        ) : null}
        <GumTabs className="recommend__viewToggle" role="radiogroup" aria-label="보기 방식" active={view === "list" ? 0 : 1}>
          <button
            type="button"
            role="radio"
            aria-checked={view === "list"}
            aria-label="목록으로 보기"
            title="목록"
            className={`recommend__viewBtn${view === "list" ? " recommend__viewBtn--on" : ""}`}
            onClick={() => changeView("list")}
          >
            <IoListOutline aria-hidden />
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={view === "grid"}
            aria-label="그리드로 보기"
            title="그리드"
            className={`recommend__viewBtn${view === "grid" ? " recommend__viewBtn--on" : ""}`}
            onClick={() => changeView("grid")}
          >
            <IoGridOutline aria-hidden />
          </button>
        </GumTabs>
      </div>

      <button
        type="button"
        className="recommend__fab"
        data-spot="recommend-new"
        disabled={!user?._id}
        title={user?._id ? "새 추천" : "로그인 후 등록할 수 있습니다"}
        aria-label="새 추천"
        onClick={() => void goNew()}
      >
        <IoAdd aria-hidden />
        새 추천
      </button>

      {loading ? (
        <div
          className={`recommend__list${view === "grid" ? " recommend__list--grid" : ""}`}
          aria-busy="true"
          aria-label="불러오는 중"
        >
          {Array.from({ length: SKELETON_INITIAL }, (_, i) => (
            <RecommendationCardSkeleton key={`sk-init-${i}`} />
          ))}
        </div>
      ) : loadFailed ? (
        <div className="recommend__empty" role="alert">
          <p className="recommend__emptyTitle">추천을 불러오지 못했어요</p>
          <button type="button" className="recommend__emptyBtn" onClick={() => void refetch()}>
            다시 시도
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="recommend__empty">
          {hasFilter ? (
            <>
              <p className="recommend__emptyTitle">찾는 추천이 없어요</p>
              <button type="button" className="recommend__emptyBtn" onClick={clearFilters}>
                검색 초기화
              </button>
            </>
          ) : (
            <>
              <p className="recommend__emptyTitle">아직 추천이 없어요</p>
              {user?._id ? (
                <button type="button" className="recommend__emptyBtn" onClick={() => void goNew()}>
                  첫 추천 올리기
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div
          ref={listRef}
          key={view}
          className={`recommend__list recommend__list--swap${view === "grid" ? " recommend__list--grid" : ""}${isPlaceholderData ? " recommend__list--leaving" : ""}`}
          aria-busy={isPlaceholderData || undefined}
        >
          {items.map((item) => (
            <RecommendationCard
              key={item._id}
              flipId={String(item._id)}
              className={enterOrder.has(String(item._id)) ? "recCard--enter" : ""}
              style={enterOrder.has(String(item._id)) ? { "--enter-i": enterOrder.get(String(item._id)) } : undefined}
              linkState={linkState}
              item={item}
              user={user}
              busyLike={busyId === item._id && busyAction === "like"}
              busyScrap={busyId === item._id && busyAction === "scrap"}
              onToggleLike={handleToggleLike}
              onToggleScrap={handleToggleScrap}
              onTagClick={appendTagToSearch}
            />
          ))}
          {loadingMore
            ? Array.from({ length: SKELETON_MORE }, (_, i) => (
                <RecommendationCardSkeleton key={`sk-more-${i}`} />
              ))
            : null}
          {hasMore ? (
            <div
              ref={loadMoreRef}
              className="recommend__loadMoreSentinel"
              aria-hidden
            />
          ) : null}
        </div>
      )}
      {hasMore && isFetchNextPageError && !loadingMore ? (
        <div className="recommend__moreFailed" role="alert">
          <p className="recommend__emptyText">추천을 더 불러오지 못했어요</p>
          <button type="button" className="recommend__emptyBtn" onClick={() => void fetchNextPage()}>
            다시 시도
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default Recommend;
