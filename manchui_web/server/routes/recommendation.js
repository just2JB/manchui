const express = require("express");
const { createKeyedQueue } = require("../utils/serialQueue");
const mongoose = require("mongoose");
const SongRecommendation = require("../models/SongRecommendation");
const User = require("../models/User");
const optionalAuth = require("../middleware/optionalAuth");
const requireAuth = require("../middleware/requireAuth");
const { linkPreviewLimiter } = require("../middleware/rateLimits");
const {
  parseHashtagString,
  normalizeTagArray,
} = require("../utils/parseHashtags");
const {
  fetchOpenGraphImage,
  fetchLinkPreview,
} = require("../utils/fetchOpenGraphImage");

const router = express.Router();

/** 목록에 글 전체가 실려 가서, 아주 긴 글 하나가 모두의 화면을 느리게 하지 않게 */
const MAX_LENGTH = { title: 200, videoUrl: 2000, body: 5000, tag: 50 };
const MAX_TAGS = 30;

/** 너무 길면 보여 줄 말, 괜찮으면 null */
function whyTooLong({ title, videoUrl, body, tags }) {
  if (title.length > MAX_LENGTH.title) return `제목은 ${MAX_LENGTH.title}자까지 쓸 수 있습니다.`;
  if (videoUrl.length > MAX_LENGTH.videoUrl) return "영상 링크가 너무 깁니다.";
  if (body.length > MAX_LENGTH.body) return `글은 ${MAX_LENGTH.body}자까지 쓸 수 있습니다.`;
  if (tags.length > MAX_TAGS || tags.some((tag) => tag.length > MAX_LENGTH.tag)) {
    return `태그는 ${MAX_LENGTH.tag}자 이내로 ${MAX_TAGS}개까지 달 수 있습니다.`;
  }
  return null;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mergedTagsFromDoc(o) {
  let list = Array.isArray(o.tags) ? normalizeTagArray(o.tags) : [];
  if (
    list.length === 0 &&
    (o.tagPerformance || o.tagClass || o.tagMood || o.tagGenre)
  ) {
    list = normalizeTagArray([
      o.tagPerformance,
      o.tagClass,
      o.tagMood,
      o.tagGenre,
    ]);
  }
  return list;
}

/** # 제거 후 남은 일반 검색어(공백 정리). */
function parseTagQueriesFromQ(q) {
  const s = q != null ? String(q).trim() : "";
  if (!s) return { tagTokens: [], rest: "" };
  const tagTokens = [];
  const re = /#([^\s#]+)/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    const t = m[1].trim();
    if (t) tagTokens.push(t);
  }
  const rest = s.replace(/#[^\s#]+/g, " ").replace(/\s+/g, " ").trim();
  return { tagTokens, rest };
}

/** 해시 없는 부분만 제목·본문·URL·태그 부분일치 검색 */
function buildTextSearchFilter(q) {
  if (!q || !String(q).trim()) return null;
  const rx = new RegExp(escapeRegex(String(q).trim()), "i");
  return {
    $or: [
      { title: rx },
      { body: rx },
      { videoUrl: rx },
      { tags: rx },
      { tagPerformance: rx },
      { tagClass: rx },
      { tagMood: rx },
      { tagGenre: rx },
    ],
  };
}

/**
 * q에 #태그 가 있으면 해당 태그(들)가 문서 tags 배열에 모두 있는 글만(정확 일치, 대소문자 무시),
 * # 구간을 뺀 나머지 문자열은 기존처럼 부분 검색.
 */
function buildCombinedSearchFilter(q) {
  const { tagTokens, rest } = parseTagQueriesFromQ(q);
  const parts = [];
  if (tagTokens.length) {
    const tagPart =
      tagTokens.length === 1
        ? { tags: new RegExp(`^${escapeRegex(tagTokens[0])}$`, "i") }
        : {
            $and: tagTokens.map((t) => ({
              tags: new RegExp(`^${escapeRegex(t)}$`, "i"),
            })),
          };
    parts.push(tagPart);
  }
  const textF = buildTextSearchFilter(rest);
  if (textF) parts.push(textF);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  return { $and: parts };
}

/** ?tag=락킹 또는 #락킹 — 해당 해시가 포함된 글만 */
function buildSingleTagFilter(query) {
  const raw = query.tag ?? query.tags;
  if (!raw || !String(raw).trim()) return null;
  const t = String(raw).replace(/^#+/, "").trim();
  if (!t) return null;
  return { tags: new RegExp(`^${escapeRegex(t)}$`, "i") };
}

function sortFromQuery(sortParam) {
  switch (sortParam) {
    case "oldest":
      return { createdAt: 1 };
    case "title_asc":
      return { title: 1 };
    case "title_desc":
      return { title: -1 };
    case "likes_asc":
      return { likeCount: 1, createdAt: -1 };
    case "likes_desc":
      return { likeCount: -1, createdAt: -1 };
    case "latest":
    default:
      return { createdAt: -1 };
  }
}

function idSetFromRefArray(arr) {
  return new Set(
    (arr || []).map((x) =>
      String(typeof x === "object" && x != null && x._id ? x._id : x),
    ),
  );
}

function serializeRec(doc, userId, likedSet, scrapedSet, isExecutive = false) {
  const o = doc.toObject ? doc.toObject() : { ...doc };
  let authorIdStr = null;
  let authorName = null;
  if (o.authorId) {
    if (
      typeof o.authorId === "object" &&
      o.authorId !== null &&
      o.authorId._id
    ) {
      authorIdStr = String(o.authorId._id);
      authorName = o.authorId.username ?? null;
    } else {
      authorIdStr = String(o.authorId);
    }
  }
  if (!authorName && o.authorLabel) {
    authorName = o.authorLabel;
  }
  const plain = { ...o };
  delete plain.authorId;
  const tags = mergedTagsFromDoc(plain);
  delete plain.tagPerformance;
  delete plain.tagClass;
  delete plain.tagMood;
  delete plain.tagGenre;
  plain.tags = tags;
  const id = String(plain._id);
  const canManageOwn = Boolean(
    userId && authorIdStr && authorIdStr === String(userId),
  );
  const canEdit = Boolean(userId && (isExecutive || canManageOwn));
  return {
    ...plain,
    authorId: authorIdStr,
    authorName,
    likedByMe: Boolean(userId && likedSet?.has(id)),
    scrapedByMe: Boolean(userId && scrapedSet?.has(id)),
    canEdit,
    canDelete: canEdit,
  };
}

async function userIsExecutive(userId) {
  if (!userId) return false;
  const u = await User.findById(userId).select("position").lean();
  return u?.position === "임원진";
}

router.get("/mine/likes", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate({
        path: "recommendationLikes",
        options: { sort: { createdAt: -1 } },
        populate: { path: "authorId", select: "username Identification" },
      })
      .lean();
    if (!user) {
      return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
    }
    const isExecutive = user.position === "임원진";
    const scraped = idSetFromRefArray(user.recommendationScraps);
    const likedSet = idSetFromRefArray(user.recommendationLikes);
    const raw = (user.recommendationLikes || []).filter(Boolean);
    const items = raw.map((doc) => {
      const base = serializeRec(
        doc,
        req.userId,
        likedSet,
        scraped,
        isExecutive,
      );
      return { ...base, likedByMe: true };
    });
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "목록을 불러오지 못했습니다." });
  }
});

router.get("/mine/scraps", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate({
        path: "recommendationScraps",
        options: { sort: { createdAt: -1 } },
        populate: { path: "authorId", select: "username Identification" },
      })
      .lean();
    if (!user) {
      return res.status(404).json({ message: "사용자를 찾을 수 없습니다." });
    }
    const isExecutive = user.position === "임원진";
    const liked = idSetFromRefArray(user.recommendationLikes);
    const scrapedSet = idSetFromRefArray(user.recommendationScraps);
    const raw = (user.recommendationScraps || []).filter(Boolean);
    const items = raw.map((doc) => {
      const base = serializeRec(
        doc,
        req.userId,
        liked,
        scrapedSet,
        isExecutive,
      );
      return { ...base, scrapedByMe: true };
    });
    res.json({ items });
  } catch (e) {
    res.status(500).json({ message: "목록을 불러오지 못했습니다." });
  }
});

router.get("/", optionalAuth, async (req, res) => {
  try {
    const searchF = buildCombinedSearchFilter(req.query.q);
    const tagF = buildSingleTagFilter(req.query);
    const match = {};
    if (searchF && tagF) {
      match.$and = [searchF, tagF];
    } else if (searchF) {
      Object.assign(match, searchF);
    } else if (tagF) {
      Object.assign(match, tagF);
    }

    const skip = Math.max(parseInt(req.query.skip, 10) || 0, 0);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    // 하나 더 읽어 다음 쪽이 있는지 본다
    const list = await SongRecommendation.find(match)
      .sort(sortFromQuery(req.query.sort))
      .populate({ path: "authorId", select: "username Identification" })
      .skip(skip)
      .limit(limit + 1)
      .lean();

    let likedSet = null;
    let scrapedSet = null;
    let isExecutive = false;
    if (req.userId) {
      const u = await User.findById(req.userId)
        .select("recommendationLikes recommendationScraps position")
        .lean();
      if (u) {
        likedSet = new Set(
          (u.recommendationLikes || []).map((id) => String(id)),
        );
        scrapedSet = new Set(
          (u.recommendationScraps || []).map((id) => String(id)),
        );
        isExecutive = u.position === "임원진";
      }
    }

    const items = list
      .slice(0, limit)
      .map((doc) => serializeRec(doc, req.userId, likedSet, scrapedSet, isExecutive));
    res.json({ items, hasMore: list.length > limit, skip, limit });
  } catch (e) {
    res.status(500).json({ message: "목록을 불러오지 못했습니다." });
  }
});

/** 등록 화면: 링크를 붙이면 제목 · 썸네일을 미리 가져온다 (+ 같은 링크가 이미 올라왔는지) */
router.get("/preview", requireAuth, linkPreviewLimiter, async (req, res) => {
  try {
    const url = String(req.query.url || "").trim();
    if (!isHttpUrl(url) || url.length > MAX_LENGTH.videoUrl) {
      return res.status(400).json({ message: "http(s) 링크가 아닙니다." });
    }
    const [preview, duplicate] = await Promise.all([
      fetchLinkPreview(url).catch(() => null),
      SongRecommendation.findOne({ videoUrl: url }).select("_id title").lean(),
    ]);
    res.json({
      title: preview?.title ?? null,
      author: preview?.author ?? null,
      thumbnailUrl: preview?.thumbnailUrl ?? null,
      siteName: preview?.siteName ?? null,
      duplicate: duplicate
        ? { _id: String(duplicate._id), title: duplicate.title }
        : null,
    });
  } catch (e) {
    res.status(500).json({ message: "미리보기를 가져오지 못했습니다." });
  }
});

/** 목록 · 등록 화면의 태그 칩: 많이 쓴 태그 순 */
router.get("/tags/popular", optionalAuth, async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 30);
    const rows = await SongRecommendation.aggregate([
      { $unwind: "$tags" },
      { $group: { _id: { $toLower: "$tags" }, tag: { $first: "$tags" }, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: limit },
    ]);
    res.json({ tags: rows.map((r) => ({ tag: r.tag, count: r.count })) });
  } catch (e) {
    res.status(500).json({ message: "태그를 불러오지 못했습니다." });
  }
});

/** 목록 · 상세의 '랜덤으로 보기': 아무 글 하나 (exclude 는 빼고) */
router.get("/random", optionalAuth, async (req, res) => {
  try {
    const match = {};
    const exclude = String(req.query.exclude || "");
    if (mongoose.Types.ObjectId.isValid(exclude)) {
      match._id = { $ne: new mongoose.Types.ObjectId(exclude) };
    }
    const [doc] = await SongRecommendation.aggregate([
      { $match: match },
      { $sample: { size: 1 } },
      { $project: { _id: 1 } },
    ]);
    if (!doc) return res.status(404).json({ message: "추천이 없습니다." });
    res.json({ id: String(doc._id) });
  } catch (e) {
    res.status(500).json({ message: "불러오지 못했습니다." });
  }
});

/** 상세 아래 '다음 추천': 목록과 같은 정렬 · 검색 조건에서 앞뒤 글 (끝이면 처음으로 돈다) */
router.get("/:id/adjacent", optionalAuth, async (req, res) => {
  try {
    const recId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(recId)) {
      return res.status(400).json({ message: "잘못된 ID입니다." });
    }
    const searchF = buildCombinedSearchFilter(req.query.q);
    const ids = await SongRecommendation.find(searchF || {})
      .sort({ ...sortFromQuery(req.query.sort), _id: -1 })
      .select("_id")
      .limit(3000)
      .lean();
    let idx = ids.findIndex((d) => String(d._id) === recId);
    // 지금 글이 조건 밖이면(검색 후 다른 글로 넘어온 경우 등) 전체 최신순에서 찾는다
    let list = ids;
    if (idx < 0) {
      list = await SongRecommendation.find({}).sort({ createdAt: -1, _id: -1 }).select("_id").limit(3000).lean();
      idx = list.findIndex((d) => String(d._id) === recId);
    }
    if (idx < 0 || list.length < 2) return res.json({ next: null, prev: null, index: idx, total: list.length });
    const pick = async (i) => {
      const d = await SongRecommendation.findById(list[(i + list.length) % list.length]._id)
        .select("_id title videoUrl thumbnailUrl tags likeCount")
        .lean();
      return d ? { ...d, _id: String(d._id) } : null;
    };
    const [next, prev] = await Promise.all([pick(idx + 1), pick(idx - 1)]);
    res.json({ next, prev, index: idx, total: list.length, wrapped: idx === list.length - 1 });
  } catch (e) {
    res.status(500).json({ message: "불러오지 못했습니다." });
  }
});

router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const recId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(recId)) {
      return res.status(400).json({ message: "잘못된 ID입니다." });
    }
    const doc = await SongRecommendation.findById(recId)
      .populate({ path: "authorId", select: "username Identification" })
      .lean();
    if (!doc) {
      return res.status(404).json({ message: "추천을 찾을 수 없습니다." });
    }
    let likedSet = null;
    let scrapedSet = null;
    let isExecutive = false;
    if (req.userId) {
      const u = await User.findById(req.userId)
        .select("recommendationLikes recommendationScraps position")
        .lean();
      if (u) {
        likedSet = new Set(
          (u.recommendationLikes || []).map((id) => String(id)),
        );
        scrapedSet = new Set(
          (u.recommendationScraps || []).map((id) => String(id)),
        );
        isExecutive = u.position === "임원진";
      }
    }
    const item = serializeRec(doc, req.userId, likedSet, scrapedSet, isExecutive);
    res.json({ item });
  } catch (e) {
    res.status(500).json({ message: "불러오지 못했습니다." });
  }
});

/**
 * 좋아요 · 스크랩 켜고 끄기. listField: 사용자 문서의 목록, countField: 글의 숫자.
 * 읽어서 고친 값을 통째로 저장하면 동시에 누를 때 하나가 사라지므로 DB 안에서 바로 바꾸고,
 * 사용자 목록이 정말 바뀌었을 때만 글의 숫자를 바꾼다.
 */
/**
 * 같은 사람의 좋아요 · 스크랩은 한 번에 하나씩 (서버 1대 전제).
 * 누르기와 취소가 겹치면 회원 목록과 글의 숫자를 고치는 순서가 엇갈려 숫자가 어긋날 수 있다
 */
const oneAtATime = createKeyedQueue();

const toggleReaction = (listField, countField, toBody) => async (req, res) => {
  try {
    const recId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(recId)) {
      return res.status(400).json({ message: "잘못된 ID입니다." });
    }
    const result = await oneAtATime(String(req.userId), async () => {
      const rec = await SongRecommendation.findById(recId).select(countField).lean();
      if (!rec) return { status: 404, message: "추천을 찾을 수 없습니다." };
      const user = await User.findById(req.userId).select(listField).lean();
      if (!user) return { status: 404, message: "사용자를 찾을 수 없습니다." };
      const has = (user[listField] || []).some((id) => String(id) === String(rec._id));
      const { modifiedCount } = has
        ? await User.updateOne(
            { _id: user._id, [listField]: rec._id },
            { $pull: { [listField]: rec._id } },
          )
        : await User.updateOne(
            { _id: user._id, [listField]: { $ne: rec._id } },
            { $addToSet: { [listField]: rec._id } },
          );
      if (modifiedCount > 0) {
        await SongRecommendation.updateOne(
          has ? { _id: rec._id, [countField]: { $gt: 0 } } : { _id: rec._id },
          { $inc: { [countField]: has ? -1 : 1 } },
        );
      }
      const latest = await SongRecommendation.findById(rec._id).select(countField).lean();
      return { body: toBody(!has, latest?.[countField] ?? 0) };
    });
    if (result.status) return res.status(result.status).json({ message: result.message });
    res.json(result.body);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "처리에 실패했습니다." });
  }
};

router.post(
  "/:id/like",
  requireAuth,
  toggleReaction("recommendationLikes", "likeCount", (liked, likeCount) => ({ liked, likeCount })),
);

router.post(
  "/:id/scrap",
  requireAuth,
  toggleReaction("recommendationScraps", "scrapCount", (scraped, scrapCount) => ({ scraped, scrapCount })),
);

function isHttpUrl(value) {
  try {
    const u = new URL(String(value));
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

router.post("/", requireAuth, linkPreviewLimiter, async (req, res) => {
  try {
    const { title, videoUrl, body = "", tagLine, tags: tagsBody } = req.body;
    if (
      !title ||
      !String(title).trim() ||
      !videoUrl ||
      !String(videoUrl).trim()
    ) {
      return res
        .status(400)
        .json({ message: "제목과 영상 링크는 필수입니다." });
    }
    let tags = [];
    if (Array.isArray(tagsBody) && tagsBody.length) {
      tags = normalizeTagArray(tagsBody);
    } else {
      tags = parseHashtagString(tagLine ?? "");
    }
    const url = String(videoUrl).trim();
    if (!isHttpUrl(url)) {
      return res.status(400).json({ message: "영상 링크는 http(s) 주소여야 합니다." });
    }
    const draft = { title: String(title).trim(), videoUrl: url, body: String(body || ""), tags };
    const tooLong = whyTooLong(draft);
    if (tooLong) return res.status(400).json({ message: tooLong });
    let thumbnailUrl = null;
    try {
      thumbnailUrl = await fetchOpenGraphImage(url);
    } catch {
      thumbnailUrl = null;
    }
    const doc = await SongRecommendation.create({
      ...draft,
      authorId: req.userId,
      thumbnailUrl: thumbnailUrl || undefined,
    });
    res.status(201).json({ recommendation: doc });
  } catch (e) {
    res.status(500).json({ message: "등록에 실패했습니다." });
  }
});

/** 링크가 그대로인 글: 응답을 기다리게 하지 않고 뒤에서 썸네일을 새로 받고, 받았을 때만 바꾼다 */
async function refreshThumbnail(recId, videoUrl) {
  try {
    const thumbnailUrl = await fetchOpenGraphImage(videoUrl);
    if (thumbnailUrl) {
      await SongRecommendation.updateOne({ _id: recId, videoUrl }, { $set: { thumbnailUrl } });
    }
  } catch {
    /* 못 받으면 있던 썸네일 그대로 */
  }
}

router.patch("/:id", requireAuth, linkPreviewLimiter, async (req, res) => {
  try {
    const recId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(recId)) {
      return res.status(400).json({ message: "잘못된 ID입니다." });
    }
    const rec = await SongRecommendation.findById(recId);
    if (!rec) {
      return res.status(404).json({ message: "추천을 찾을 수 없습니다." });
    }
    const isExecutive = await userIsExecutive(req.userId);
    const authorId = rec.authorId ? String(rec.authorId) : null;
    const isAuthor = authorId && authorId === String(req.userId);
    if (!isExecutive && !isAuthor) {
      return res.status(403).json({ message: "수정 권한이 없습니다." });
    }
    const { title, videoUrl, body, tagLine, tags: tagsBody } = req.body;
    if (title !== undefined) rec.title = String(title).trim();
    if (videoUrl !== undefined) {
      const v = String(videoUrl).trim();
      if (!isHttpUrl(v)) {
        return res.status(400).json({ message: "영상 링크는 http(s) 주소여야 합니다." });
      }
      rec.videoUrl = v;
    }
    if (body !== undefined) rec.body = String(body ?? "");
    if (tagsBody !== undefined || tagLine !== undefined) {
      if (Array.isArray(tagsBody)) {
        rec.tags = normalizeTagArray(tagsBody);
      } else if (tagLine !== undefined) {
        rec.tags = parseHashtagString(tagLine);
      }
    }
    if (!rec.title || !rec.videoUrl) {
      return res
        .status(400)
        .json({ message: "제목과 영상 링크는 비울 수 없습니다." });
    }
    const tooLong = whyTooLong(rec);
    if (tooLong) return res.status(400).json({ message: tooLong });
    // 수정 화면은 링크를 안 바꿔도 늘 보낸다: 태그만 고쳤는데 썸네일이 지워지지 않게
    const newLink = rec.isModified("videoUrl");
    if (newLink) {
      rec.thumbnailUrl = await fetchOpenGraphImage(rec.videoUrl).catch(() => null);
    }
    await rec.save();
    res.json({ recommendation: rec });
    if (videoUrl !== undefined && !newLink) void refreshThumbnail(rec._id, rec.videoUrl);
  } catch (e) {
    res.status(500).json({ message: "수정에 실패했습니다." });
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const recId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(recId)) {
      return res.status(400).json({ message: "잘못된 ID입니다." });
    }
    const existing = await SongRecommendation.findById(recId);
    if (!existing) {
      return res.status(404).json({ message: "추천을 찾을 수 없습니다." });
    }
    const isExecutive = await userIsExecutive(req.userId);
    const authorId = existing.authorId ? String(existing.authorId) : null;
    const isAuthor = authorId && authorId === String(req.userId);
    if (!isExecutive && !isAuthor) {
      return res.status(403).json({ message: "삭제 권한이 없습니다." });
    }
    await existing.deleteOne();
    await User.updateMany(
      {},
      {
        $pull: {
          recommendationLikes: recId,
          recommendationScraps: recId,
        },
      },
    );
    res.json({ message: "삭제되었습니다." });
  } catch (e) {
    res.status(500).json({ message: "삭제에 실패했습니다." });
  }
});

module.exports = router;
