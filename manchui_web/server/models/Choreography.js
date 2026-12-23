const mongoose = require("mongoose");

/**
 * 안무(대형). 무대 위 댄서 배치를 대형(장면) 단위로 저장한다.
 * 주인은 팀(teamId) 이거나 개인(ownerId) 중 하나.
 * 개인 대형은 shareKey 가 있으면 그 키를 아는 동아리 계정이 볼 수 있다 (링크 공유).
 *
 * 좌표는 미터 단위, 관객이 보는 방향 기준:
 *   x: 무대 왼쪽 끝 0 → 오른쪽 끝 stage.width
 *   y: 무대 뒤(업스테이지) 0 → 앞(관객 쪽) stage.depth
 *
 * dancers/formations 는 라우트에서 모양을 검사·정리한 뒤 통째로 저장한다.
 *   dancer:    { id, name, color, memberId|null }
 *   formation: { id, name, holdMs, transitionMs, positions: { [dancerId]: { x, y } } }
 *              positions 값에 3D 보기용 facing(도) · level(0 서기 · 1 숙이기 · 2 앉기 · 3 눕기), note(대형 메모)
 *
 * version: 저장할 때마다 1 씩 올린다. 클라이언트가 가진 version 이 다르면
 * 다른 사람이 먼저 저장한 것이므로 덮어쓰지 않는다.
 */
const choreographySchema = new mongoose.Schema(
  {
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      default: null,
      index: true,
    },
    /** 개인 대형의 주인: 만취 계정 또는 대형 앱 계정(FormationAccount) (팀 대형이면 null) */
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    /** 개인 대형 보기 링크 키 (없으면 공유 안 함) */
    shareKey: { type: String, default: null },
    /** 휴지통: 지운 때 · 지운 사람 · 완전 삭제될 때 (null 이면 휴지통 아님) */
    deletedAt: { type: Date, default: null, index: true },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    purgeAt: { type: Date, default: null, index: true },
    title: { type: String, required: true, maxlength: 60 },
    stage: {
      width: { type: Number, default: 10 },
      depth: { type: Number, default: 8 },
      /** 무대 아래 공간: 무대 앞 바닥 깊이 (m, 0 이면 없음) */
      front: { type: Number, default: 0 },
      /** 무대 아래 공간: 뒤 · 왼쪽 · 오른쪽 (m) */
      back: { type: Number, default: 0 },
      left: { type: Number, default: 0 },
      right: { type: Number, default: 0 },
      /** 돌출 무대 { width, depth, offset } 또는 null */
      thrust: { type: mongoose.Schema.Types.Mixed, default: null },
      /** 격자 한 칸 (m) */
      grid: { type: Number, default: 1 },
      /** 바닥 마킹 [{ id, x, y, shape, color }] */
      marks: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    dancers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    formations: { type: [mongoose.Schema.Types.Mixed], default: [] },
    /** 2단계에서 연결할 팀 음원 (Asset) */
    audioAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Asset",
      default: null,
    },
    /** 음악 박자: 분당 박 수 (없으면 null) · 첫 박(1카운트의 1) 위치 ms */
    bpm: { type: Number, default: null },
    beatOffsetMs: { type: Number, default: 0 },
    /** 곡 중간 템포 바뀜: [{ atMs: 구간 시작, bpm, offsetMs: 그 구간 1박 }] 시각 순 */
    tempoChanges: { type: [mongoose.Schema.Types.Mixed], default: [] },
    version: { type: Number, default: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, minimize: false },
);

module.exports = mongoose.model("Choreography", choreographySchema);
