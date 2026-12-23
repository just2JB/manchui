const mongoose = require("mongoose");

/**
 * 임원진 아카이브: 행사 하나에 그 행사 때 쓴 공지글을 묶어서 보관.
 * 다음 임원진이 "작년 MT 공지 어떻게 했지?" 할 때 검색·참고용.
 */
/** 공지(올린 글, 공지 태그) · 일정(태그 없는 일반 항목) */
const NOTICE_KINDS = ["공지", "일정"];

/** 행사 카테고리 */
// 이전 분류도 허용하여 기존 기록의 공지 수정·저장이 계속 가능하게 한다.
const EVENT_CATEGORIES = ["공연", "활동", "운영", "기타", "자료", "동아리 활동", "동아리 운영"];

const noticeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    /** 타임라인 위치: 공지를 올린 날 YYYY-MM-DD (없으면 작성일) */
    date: { type: String, default: "", trim: true, maxlength: 10 },
    /** 기간이 있는 항목의 끝 날짜 (하루짜리는 빈 문자열) */
    endDate: { type: String, default: "", trim: true, maxlength: 10 },
    /** 타임라인 항목 종류 */
    kind: { type: String, enum: NOTICE_KINDS, default: "공지" },
    tags: { type: [{ type: String, enum: ["행사", "공연", "공지"] }], default: undefined },
    /** 갈래: 같은 기록 안에서 누구에게·어디서 낸 공지인지 (예: 공연진, 곡장). 비우면 제목으로 추론 */
    branch: { type: String, default: "", trim: true, maxlength: 30 },
    /** 단계: 기수끼리 같은 일을 한 줄에 놓는 이름 (예: 곡장 모집). 비우면 제목으로 맞춘다 */
    step: { type: String, default: "", trim: true, maxlength: 40 },
    body: { type: String, default: "", maxlength: 20000 },
    authorName: { type: String, default: "", trim: true, maxlength: 40 },
  },
  { timestamps: true },
);

/** 내년 참고: 다음 임원진이 같은 행사를 준비할 때 보는 요약 */
const guideSchema = new mongoose.Schema(
  {
    /** 한눈에 보기: 장소 · 규모 · 시간 */
    facts: { type: [{ _id: false, label: String, value: String }], default: [] },
    /** 준비 체크리스트: 행사 첫날 기준 일수 (D-21 은 -21) */
    todos: { type: [{ _id: false, offset: Number, text: String, who: String }], default: [] },
    budget: { type: [{ _id: false, item: String, amount: String, note: String }], default: [] },
    /** 아쉬웠던 점과 다음에 바꿀 것 */
    lessons: { type: [{ _id: false, issue: String, next: String }], default: [] },
  },
  { _id: false },
);

const archiveEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    /** 행사 기간 YYYY-MM-DD (없으면 빈 문자열). 하루짜리면 endDate = startDate */
    startDate: { type: String, default: "", trim: true, maxlength: 10 },
    endDate: { type: String, default: "", trim: true, maxlength: 10 },
    /** (예전 단일 날짜, 읽기 호환용) */
    eventDate: { type: String, default: "", trim: true, maxlength: 10 },
    category: { type: String, enum: EVENT_CATEGORIES, default: "기타" },
    /** 동일 행사·자료를 기수에 걸쳐 묶는 이름 */
    eventGroup: { type: String, default: "", trim: true, maxlength: 80 },
    /** 진행 기수 (예: 31). 없으면 null */
    generation: { type: Number, default: null },
    tags: { type: [String], default: [] },
    summary: { type: String, default: "", maxlength: 2000 },
    guide: { type: guideSchema, default: undefined },
    notices: { type: [noticeSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

archiveEventSchema.index({ startDate: -1, createdAt: -1 });

module.exports = mongoose.model("ArchiveEvent", archiveEventSchema);
module.exports.NOTICE_KINDS = NOTICE_KINDS;
module.exports.EVENT_CATEGORIES = EVENT_CATEGORIES;
