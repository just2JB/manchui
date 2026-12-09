import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  IoArrowBack,
  IoArrowRedo,
  IoArrowUndo,
  IoGridOutline,
  IoLayersOutline,
  IoCheckmarkDoneOutline,
  IoClose,
  IoPeopleOutline,
  IoResizeOutline,
  IoTrashOutline,
} from "react-icons/io5";
import { fetchChoreography, saveChoreography, deleteChoreography } from "../../../../api/choreographyApi";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useTeamQuery } from "../../../../queries/useClubQueries";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import useEditorHistory from "./useEditorHistory";
import useChoreoAudio from "./useChoreoAudio";
import FormationStage from "./FormationStage";
import FormationTimeline from "./FormationTimeline";
import AudioBar from "./AudioBar";
import DancerPanel from "./DancerPanel";
import DancerMenu from "./DancerMenu";
import {
  DANCER_COLORS,
  MAX_FORMATIONS,
  SNAP_STEP,
  STAGE_MAX,
  STAGE_MIN,
  TITLE_MAX,
  addDancers,
  clampToStage,
  duplicateFormation,
  formationLabel,
  formationTimes,
  interpolatePositions,
  moveFormation,
  pickDoc,
  removeDancers,
  removeFormation,
  renameFormation,
  resizeStage,
  setFormationTiming,
  setPositions,
  snapValue,
  stateAt,
  totalDurationMs,
  updateDancers,
} from "./formationModel";
import "./Formation.css";

const AUTOSAVE_DELAY_MS = 1000;
/** 대형 카드를 눌러 옮겨 갈 때 움직이는 시간 */
const JUMP_ANIM_MS = 350;
const FLIP_STORAGE_KEY = "manchui.formation.flipped";

function isTypingTarget(target) {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
}

function readFlipped() {
  try {
    return window.localStorage.getItem(FLIP_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const SAVE_LABEL = {
  saved: "저장됨",
  dirty: "저장 대기",
  saving: "저장 중…",
  error: "저장 실패",
  conflict: "다른 사람이 수정함",
  readonly: "보기 전용",
};

const FormationEditor = () => {
  const { teamId, choreoId } = useParams();
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const teamQuery = useTeamQuery(teamId);
  const members = useMemo(
    () => (Array.isArray(teamQuery.data?.members) ? teamQuery.data.members : []),
    [teamQuery.data],
  );

  const history = useEditorHistory(null);
  const { doc } = history;

  const [loadState, setLoadState] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [snap, setSnap] = useState(true);
  const [showGhost, setShowGhost] = useState(true);
  const [flipped, setFlipped] = useState(readFlipped);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [saveState, setSaveState] = useState("saved");
  const [dragging, setDragging] = useState(false);
  const [sheet, setSheet] = useState(null); // "dancers" | "stage" | null
  const [dancerMenu, setDancerMenu] = useState(null); // { ids, x, y }
  const [jump, setJump] = useState(null); // { from: positions, t0 }
  const [jumpProgress, setJumpProgress] = useState(1);

  const versionRef = useRef(0);
  const savedDocRef = useRef(null);
  const savingRef = useRef(false);
  const failedDocRef = useRef(null);
  const dragRef = useRef(null);
  const holdBeforeRef = useRef(null);
  const clockRef = useRef({ base: 0, at: 0 });

  /* ───────── 불러오기 ───────── */
  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const data = await fetchChoreography(choreoId);
      const choreo = data.choreography;
      if (String(choreo.teamId) !== String(teamId)) throw new Error("wrong team");
      const loaded = pickDoc(choreo);
      versionRef.current = choreo.version;
      savedDocRef.current = loaded;
      history.reset(loaded);
      setCanEdit(Boolean(data.canEdit));
      setSaveState(data.canEdit ? "saved" : "readonly");
      setTimeMs((t) => Math.min(t, totalDurationMs(loaded)));
      setSelectedIds(new Set());
      setLoadState("ready");
    } catch (error) {
      setLoadError(error.response?.data?.message ?? "안무를 불러오지 못했어요.");
      setLoadState("error");
    }
    // history.reset 은 바뀌지 않는 함수
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choreoId, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  /* ───────── 저장 ───────── */
  const saveNow = useCallback(
    async (target) => {
      if (!canEdit || savingRef.current || !target || target === savedDocRef.current) return true;
      savingRef.current = true;
      setSaveState("saving");
      try {
        const result = await saveChoreography(choreoId, { ...target, version: versionRef.current });
        versionRef.current = result.version;
        savedDocRef.current = target;
        setSaveState("saved");
        void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
        return true;
      } catch (error) {
        if (error.response?.status === 409) {
          setSaveState("conflict");
        } else {
          failedDocRef.current = target;
          setSaveState("error");
        }
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    [canEdit, choreoId, queryClient, teamId],
  );

  const dirty = Boolean(doc) && doc !== savedDocRef.current;

  // 바뀐 뒤 잠깐 멈추면 저장. 끄는 중(드래그)·충돌·저장 중에는 기다린다
  useEffect(() => {
    if (!canEdit || !doc || loadState !== "ready") return undefined;
    if (doc === savedDocRef.current) {
      if (saveState === "dirty") setSaveState("saved");
      return undefined;
    }
    if (saveState === "conflict" || saveState === "saving") return undefined;
    // 실패한 그 내용은 자동으로 다시 보내지 않는다 ('다시 저장' 버튼 또는 다음 변경 때)
    if (saveState === "error" && doc === failedDocRef.current) return undefined;
    if (saveState !== "error") setSaveState("dirty");
    if (dragging) return undefined;
    const timer = window.setTimeout(() => void saveNow(doc), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [doc, canEdit, loadState, saveState, saveNow, dragging]);

  // 뒤로 가기 제스처 등으로 화면을 떠날 때 남은 변경을 마저 보낸다
  const latestRef = useRef({ doc: null, canEdit: false, saveState: "saved" });
  latestRef.current = { doc, canEdit, saveState };
  useEffect(
    () => () => {
      const { doc: last, canEdit: editable, saveState: state } = latestRef.current;
      if (!editable || !last || last === savedDocRef.current || state === "conflict") return;
      if (savingRef.current) return;
      void saveChoreography(choreoId, { ...last, version: versionRef.current })
        .then(() => queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) }))
        .catch(() => {});
    },
    [choreoId, queryClient, teamId],
  );

  // 저장 안 된 채로 창을 닫으려 하면 경고
  useEffect(() => {
    if (!dirty || !canEdit) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, canEdit]);

  // 다른 사람이 먼저 저장했을 때
  useEffect(() => {
    if (saveState !== "conflict") return;
    let cancelled = false;
    void (async () => {
      const reload = await modal(
        "다른 사람이 이 안무를 먼저 수정했어요.\n최신 내용을 불러올까요? (지금 바꾼 내용은 사라져요)",
        "confirm",
      );
      if (cancelled) return;
      if (reload) void load();
    })();
    return () => {
      cancelled = true;
    };
  }, [saveState, modal, load]);

  const goBack = useCallback(async () => {
    if (dirty && canEdit && saveState !== "conflict") {
      const ok = await saveNow(doc);
      if (!ok && !(await modal("저장하지 못한 변경이 있어요. 그래도 나갈까요?", "confirm"))) return;
      // 나가기로 했으면 떠날 때 다시 보내지 않게 한다
      if (!ok) savedDocRef.current = doc;
    }
    nav(`/club/team/${teamId}?tab=formation`, { replace: true });
  }, [dirty, canEdit, saveState, saveNow, doc, modal, nav, teamId]);

  /* ───────── 시간 · 재생 ───────── */
  const audioInfo = useChoreoAudio(doc?.audioAssetId ?? null);
  const { audio } = audioInfo;
  const audioReady = audioInfo.status === "ready";
  const times = useMemo(() => (doc ? formationTimes(doc) : []), [doc]);
  const formationsEnd = times.length ? times[times.length - 1].end : 0;
  const endMs = Math.max(formationsEnd, audioReady ? audioInfo.durationMs : 0);
  const clampedTime = Math.min(timeMs, endMs);
  const view = doc ? stateAt(doc, clampedTime, times) : { index: 0, moving: false };

  // 음원이 바뀌면 재생을 멈춘다
  const audioAssetId = doc?.audioAssetId ?? null;
  const [playingAsset, setPlayingAsset] = useState(audioAssetId);
  if (playingAsset !== audioAssetId) {
    setPlayingAsset(audioAssetId);
    setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    const tick = () => {
      let t;
      if (audioReady) {
        if (audio.ended) {
          setTimeMs(audio.currentTime * 1000);
          setPlaying(false);
          return;
        }
        t = audio.currentTime * 1000;
      } else {
        t = clockRef.current.base + (performance.now() - clockRef.current.at);
      }
      if (t >= endMs) {
        audio?.pause();
        setTimeMs(endMs);
        setPlaying(false);
        return;
      }
      setTimeMs(t);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, audioReady, audio, endMs]);

  const togglePlay = useCallback(async () => {
    if (playing) {
      audio?.pause();
      setPlaying(false);
      return;
    }
    const start = clampedTime >= endMs - 50 ? 0 : clampedTime;
    setTimeMs(start);
    setDragging(false);
    if (audioReady) {
      try {
        audio.currentTime = start / 1000;
        await audio.play();
        setPlaying(true);
      } catch {
        await modal("음원을 재생하지 못했어요.");
      }
      return;
    }
    clockRef.current = { base: start, at: performance.now() };
    setPlaying(true);
  }, [playing, audio, audioReady, clampedTime, endMs, modal]);

  const handleScrub = useCallback(
    (t) => {
      const next = Math.min(Math.max(0, t), endMs);
      setTimeMs(next);
      if (audioReady) audio.currentTime = next / 1000;
      if (playing && !audioReady) clockRef.current = { base: next, at: performance.now() };
    },
    [endMs, audioReady, audio, playing],
  );

  /** 대형 i 의 시작으로 이동 (nextDoc: 방금 바꾼 문서 기준으로 계산할 때) */
  const goToFormation = useCallback(
    (index, nextDoc = doc) => {
      const list = formationTimes(nextDoc);
      const target = list[Math.min(Math.max(0, index), list.length - 1)];
      // 다 도착한 순간으로 가야 그 대형 모습이 보인다
      if (target) handleScrub(target.arrive);
    },
    [doc, handleScrub],
  );

  /* ───────── 편집 동작 ───────── */
  const formationCount = doc?.formations.length ?? 0;
  const currentIndex = Math.min(view.index, Math.max(0, formationCount - 1));
  const currentFormation = doc?.formations[currentIndex];
  const currentTimes = times[currentIndex];
  const previousFormation = currentIndex > 0 ? doc?.formations[currentIndex - 1] : null;
  // 이동 중이거나 재생 중에는 무대를 고칠 수 없다 (대형에 멈췄을 때만)
  const stageEditable = canEdit && !view.moving && !playing && !jump;

  const timelinePositions = useMemo(() => {
    if (!doc || !currentFormation) return {};
    if (!view.moving) return currentFormation.positions;
    return interpolatePositions(
      doc.formations[view.fromIndex].positions,
      currentFormation.positions,
      view.progress,
    );
  }, [doc, currentFormation, view.moving, view.fromIndex, view.progress]);
  // 카드를 눌러 건너뛸 때는 지금 보이던 자리에서 새 대형까지 스윽 움직인다
  const stagePositions = useMemo(
    () => (jump ? interpolatePositions(jump.from, timelinePositions, jumpProgress) : timelinePositions),
    [jump, jumpProgress, timelinePositions],
  );

  useEffect(() => {
    if (!jump) return undefined;
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - jump.t0) / JUMP_ANIM_MS);
      setJumpProgress(p);
      if (p < 1) raf = window.requestAnimationFrame(tick);
      else setJump(null);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [jump]);

  /** 대형 고르기 (카드 누르기·화살표): 동선을 보여 주며 옮겨 간다 */
  const selectFormation = useCallback(
    (index) => {
      if (!doc) return;
      const target = Math.min(Math.max(0, index), doc.formations.length - 1);
      if (target === currentIndex && !view.moving && !jump) return;
      if (!playing) {
        setJump({ from: stagePositions, t0: performance.now() });
        setJumpProgress(0);
      }
      goToFormation(target);
    },
    [doc, currentIndex, view.moving, jump, playing, stagePositions, goToFormation],
  );

  /** 사용자가 타임라인을 밀 때: 건너뛰기 움직임은 멈춘다 */
  const scrubByUser = useCallback(
    (t) => {
      setJump(null);
      handleScrub(t);
    },
    [handleScrub],
  );

  // 되돌리기로 사라진 사람은 선택에서도 뺀다
  const visibleSelection = useMemo(() => {
    if (!doc) return new Set();
    const alive = new Set(doc.dancers.map((d) => d.id));
    const next = new Set([...selectedIds].filter((id) => alive.has(id)));
    return next.size === selectedIds.size ? selectedIds : next;
  }, [doc, selectedIds]);

  const commit = history.commit;

  const handleDragStart = useCallback(
    (ids) => {
      const positions = doc.formations[currentIndex].positions;
      dragRef.current = {
        before: doc,
        start: Object.fromEntries(ids.map((id) => [id, positions[id] ?? { x: 0, y: 0 }])),
      };
      setDragging(true);
    },
    [doc, currentIndex],
  );

  const handleDrag = useCallback(
    ({ dx, dy }, grabbedId, ids) => {
      const drag = dragRef.current;
      if (!drag) return;
      const { stage } = drag.before;
      const grabbed = drag.start[grabbedId];
      let moveX = dx;
      let moveY = dy;
      if (snap && grabbed) {
        moveX = snapValue(grabbed.x + dx) - grabbed.x;
        moveY = snapValue(grabbed.y + dy) - grabbed.y;
      }
      // 무리 전체가 무대 밖으로 나가지 않게 이동량을 줄인다
      const starts = ids.map((id) => drag.start[id]).filter(Boolean);
      const minX = Math.min(...starts.map((p) => p.x));
      const maxX = Math.max(...starts.map((p) => p.x));
      const minY = Math.min(...starts.map((p) => p.y));
      const maxY = Math.max(...starts.map((p) => p.y));
      moveX = Math.min(stage.width - maxX, Math.max(-minX, moveX));
      moveY = Math.min(stage.depth - maxY, Math.max(-minY, moveY));
      const moves = {};
      for (const id of ids) {
        const p = drag.start[id];
        if (p) moves[id] = { x: p.x + moveX, y: p.y + moveY };
      }
      history.preview(setPositions(drag.before, currentIndex, moves));
    },
    [snap, currentIndex, history],
  );

  const handleDragEnd = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (drag) history.finishPreview(drag.before);
  }, [history]);

  const nudgeSelection = useCallback(
    (dx, dy) => {
      if (!stageEditable || visibleSelection.size === 0) return;
      const positions = doc.formations[currentIndex].positions;
      const moves = {};
      for (const id of visibleSelection) {
        const p = positions[id];
        if (p) moves[id] = clampToStage({ x: p.x + dx, y: p.y + dy }, doc.stage);
      }
      commit(setPositions(doc, currentIndex, moves));
    },
    [stageEditable, visibleSelection, doc, currentIndex, commit],
  );

  const removeSelected = useCallback(
    async (ids) => {
      if (!canEdit || ids.length === 0) return;
      const names = doc.dancers.filter((d) => ids.includes(d.id)).map((d) => d.name);
      const label = names.length === 1 ? `${names[0]}님을` : `${names.length}명을`;
      const ok = await modal(`${label} 안무에서 뺄까요?\n모든 대형에서 빠져요. (되돌리기 가능)`, "confirm");
      if (!ok) return;
      commit(removeDancers(doc, ids));
      setSelectedIds(new Set());
    },
    [canEdit, doc, modal, commit],
  );

  const duplicateAt = useCallback(
    (index, renameTo) => {
      if (!canEdit || formationCount >= MAX_FORMATIONS) return;
      const base = renameTo != null ? renameFormation(doc, index, renameTo) : doc;
      const next = duplicateFormation(base, index);
      commit(next);
      goToFormation(index + 1, next);
    },
    [canEdit, formationCount, doc, commit, goToFormation],
  );

  const deleteAt = useCallback(
    async (index) => {
      if (!canEdit || formationCount <= 1) return;
      const ok = await modal(`${formationLabel(doc.formations[index], index)}을(를) 지울까요?`, "confirm");
      if (!ok) return;
      const next = removeFormation(doc, index);
      commit(next);
      goToFormation(Math.max(0, index - 1), next);
    },
    [canEdit, formationCount, modal, doc, commit, goToFormation],
  );

  const reorder = useCallback(
    (from, to) => {
      if (!canEdit || to < 0 || to >= formationCount || from === to) return;
      const next = moveFormation(doc, from, to);
      commit(next);
      goToFormation(to, next);
    },
    [canEdit, formationCount, doc, commit, goToFormation],
  );

  const handleHoldPreviewStart = useCallback(() => {
    holdBeforeRef.current = doc;
    setDragging(true);
  }, [doc]);
  const handleHoldPreview = useCallback(
    (index, holdMs) => {
      const before = holdBeforeRef.current;
      if (before) history.preview(setFormationTiming(before, index, { holdMs }));
    },
    [history],
  );
  const handleHoldPreviewEnd = useCallback(() => {
    const before = holdBeforeRef.current;
    holdBeforeRef.current = null;
    setDragging(false);
    if (before) history.finishPreview(before);
  }, [history]);

  const handleAddMembers = useCallback(
    (list) => {
      const result = addDancers(
        doc,
        list.map((m) => ({ name: getMemberDisplayName(m), memberId: String(m._id) })),
      );
      if (result.addedIds.length === 0) return;
      commit(result.doc);
      setSelectedIds(new Set(result.addedIds));
    },
    [doc, commit],
  );

  const handleAddGuest = useCallback(() => {
    const extra = doc.dancers.filter((d) => !d.memberId).length;
    const result = addDancers(doc, [{ name: `댄서 ${extra + 1}`, memberId: null }]);
    if (result.addedIds.length === 0) return;
    commit(result.doc);
    setSelectedIds(new Set(result.addedIds));
  }, [doc, commit]);

  const handleSelectDancer = useCallback(
    (id, additive) => {
      setSelectedIds((prev) => {
        if (!additive && !multiSelectMode) return new Set([id]);
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [multiSelectMode],
  );

  const closeDancerMenu = useCallback(() => setDancerMenu(null), []);

  const toggleFlipped = () => {
    setFlipped((v) => {
      try {
        window.localStorage.setItem(FLIP_STORAGE_KEY, v ? "0" : "1");
      } catch {
        /* 저장 못 해도 화면에는 반영 */
      }
      return !v;
    });
  };

  /* ───────── 단축키 ───────── */
  useEffect(() => {
    if (!doc) return undefined;
    const onKeyDown = (event) => {
      if (isTypingTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (key === " " && !mod) {
        if (event.target?.closest?.("button")) return; // 버튼 누르기와 겹치지 않게
        event.preventDefault();
        void togglePlay();
      } else if (mod && key === "z" && !event.shiftKey) {
        event.preventDefault();
        if (canEdit) history.undo();
      } else if (mod && (key === "y" || (key === "z" && event.shiftKey))) {
        event.preventDefault();
        if (canEdit) history.redo();
      } else if (mod && key === "a") {
        event.preventDefault();
        setSelectedIds(new Set(doc.dancers.map((d) => d.id)));
      } else if (key === "escape") {
        setSelectedIds(new Set());
      } else if ((key === "delete" || key === "backspace") && visibleSelection.size > 0) {
        event.preventDefault();
        void removeSelected([...visibleSelection]);
      } else if (key.startsWith("arrow")) {
        if (visibleSelection.size > 0 && stageEditable) {
          event.preventDefault();
          const step = event.shiftKey ? SNAP_STEP : 0.1;
          // 관객 방향을 뒤집어 보고 있으면 화살표도 화면 방향에 맞춘다
          const sign = flipped ? -1 : 1;
          const dx = (key === "arrowleft" ? -step : key === "arrowright" ? step : 0) * sign;
          const dy = (key === "arrowup" ? -step : key === "arrowdown" ? step : 0) * sign;
          nudgeSelection(dx, dy);
        } else if (key === "arrowleft" || key === "arrowright") {
          // 아무도 안 골랐으면 좌우 화살표로 대형 넘기기 (이동 중이면 앞뒤 대형으로)
          event.preventDefault();
          if (key === "arrowleft") selectFormation(currentIndex - 1);
          else selectFormation(view.moving ? currentIndex : currentIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    doc,
    canEdit,
    history,
    visibleSelection,
    removeSelected,
    nudgeSelection,
    stageEditable,
    flipped,
    currentIndex,
    view.moving,
    selectFormation,
    togglePlay,
  ]);

  /* ───────── 화면 ───────── */
  if (loadState === "error") {
    return (
      <div className="fmEditor fmEditor--message">
        <p>{loadError}</p>
        <button type="button" className="fmBtn" onClick={() => nav(`/club/team/${teamId}?tab=formation`)}>
          돌아가기
        </button>
      </div>
    );
  }

  if (loadState === "loading" || !doc) {
    return (
      <div className="fmEditor fmEditor--message" aria-busy="true">
        <p>안무를 불러오는 중…</p>
      </div>
    );
  }


  return (
    <div className="fmEditor">
      <header className="fmBar">
        <button type="button" className="fmIconBtn" onClick={() => void goBack()} aria-label="대형 목록으로">
          <IoArrowBack aria-hidden />
        </button>
        {canEdit ? (
          <input
            key={doc.title}
            className="fmBar__title"
            defaultValue={doc.title}
            maxLength={TITLE_MAX}
            aria-label="안무 이름"
            onBlur={(e) => {
              const value = e.target.value.trim();
              if (!value) e.target.value = doc.title;
              else if (value !== doc.title) commit({ ...doc, title: value });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        ) : (
          <h1 className="fmBar__title fmBar__title--static">{doc.title}</h1>
        )}
        <span className={`fmBar__status fmBar__status--${saveState}`} aria-live="polite">
          {SAVE_LABEL[saveState]}
        </span>
        {saveState === "error" ? (
          <button type="button" className="fmBtn fmBtn--small" onClick={() => void saveNow(doc)}>
            다시 저장
          </button>
        ) : null}
        {saveState === "conflict" ? (
          <button type="button" className="fmBtn fmBtn--small" onClick={() => void load()}>
            최신본 불러오기
          </button>
        ) : null}
        {canEdit ? (
          <div className="fmBar__group">
            <button
              type="button"
              className="fmIconBtn"
              onClick={history.undo}
              disabled={!history.canUndo}
              aria-label="되돌리기"
              title="되돌리기 (Ctrl+Z)"
            >
              <IoArrowUndo aria-hidden />
            </button>
            <button
              type="button"
              className="fmIconBtn"
              onClick={history.redo}
              disabled={!history.canRedo}
              aria-label="다시 하기"
              title="다시 하기 (Ctrl+Shift+Z)"
            >
              <IoArrowRedo aria-hidden />
            </button>
          </div>
        ) : null}
      </header>

      <div className="fmBody">
        <main className="fmMain">
          <div className="fmTools" role="toolbar" aria-label="무대 도구">
            <span className="fmTools__label">
              <strong>{currentIndex + 1}</strong> / {formationCount}
              {view.moving ? " 이동 중" : ` · ${formationLabel(currentFormation, currentIndex)}`}
            </span>
            <button
              type="button"
              className={`fmToggle${showGhost ? " fmToggle--on" : ""}`}
              aria-pressed={showGhost}
              onClick={() => setShowGhost((v) => !v)}
              title="모든 인원의 이전 대형 위치와 이동 경로 보기 (고른 사람은 항상 보여요)"
            >
              <IoLayersOutline aria-hidden /> 이전 대형
            </button>
            {canEdit ? (
              <>
                <button
                  type="button"
                  className={`fmToggle${snap ? " fmToggle--on" : ""}`}
                  aria-pressed={snap}
                  onClick={() => setSnap((v) => !v)}
                  title={`${SNAP_STEP}m 간격에 맞추기`}
                >
                  <IoGridOutline aria-hidden /> 칸에 맞추기
                </button>
                <button
                  type="button"
                  className={`fmToggle${multiSelectMode ? " fmToggle--on" : ""}`}
                  aria-pressed={multiSelectMode}
                  onClick={() => setMultiSelectMode((v) => !v)}
                  title="누를 때마다 선택에 더하거나 빼기 (Shift 클릭과 같음)"
                >
                  <IoCheckmarkDoneOutline aria-hidden /> 다중 선택
                </button>
              </>
            ) : null}
          </div>

          <div className="fmStageWrap">
            <FormationStage
              stage={doc.stage}
              dancers={doc.dancers}
              positions={stagePositions}
              previousPositions={
                jump ? jump.from : !view.moving && previousFormation ? previousFormation.positions : null
              }
              showGhost={showGhost}
              flipped={flipped}
              selectedIds={visibleSelection}
              canEdit={stageEditable}
              multiSelectMode={multiSelectMode}
              onSelectionChange={setSelectedIds}
              onDragStart={handleDragStart}
              onDrag={handleDrag}
              onDragEnd={handleDragEnd}
              onDancerMenu={canEdit ? (ids, x, y) => setDancerMenu({ ids, x, y }) : undefined}
            />
          </div>

          <div className="fmActions">
            <button
              type="button"
              className="fmActions__btn"
              onClick={() => setSheet("dancers")}
              title={canEdit ? "인원 추가 · 이름 · 색" : "인원 보기"}
            >
              <IoPeopleOutline aria-hidden /> 인원 {doc.dancers.length}
              {canEdit ? <span className="fmActions__plus">+ 추가</span> : null}
            </button>
            <button type="button" className="fmActions__btn" onClick={() => setSheet("stage")}>
              <IoResizeOutline aria-hidden /> 무대 설정
            </button>
          </div>

          <AudioBar
            teamId={teamId}
            canEdit={canEdit}
            assetId={doc.audioAssetId}
            audioStatus={audioInfo.status}
            playing={playing}
            onTogglePlay={() => void togglePlay()}
            timeMs={clampedTime}
            durationMs={endMs}
            onChangeAsset={(id) => commit({ ...doc, audioAssetId: id })}
          />

          <FormationTimeline
            doc={doc}
            timeMs={clampedTime}
            durationMs={endMs}
            activeIndex={currentIndex}
            canEdit={canEdit && !playing}
            maxReached={formationCount >= MAX_FORMATIONS}
            onScrub={scrubByUser}
            onSelect={selectFormation}
            onReorder={reorder}
            onDuplicate={duplicateAt}
            onDelete={(index) => void deleteAt(index)}
            onRename={(index, name) => commit(renameFormation(doc, index, name))}
            onAdd={() => duplicateAt(formationCount - 1)}
            onHoldPreviewStart={handleHoldPreviewStart}
            onHoldPreview={handleHoldPreview}
            onHoldPreviewEnd={handleHoldPreviewEnd}
          />
        </main>
      </div>

      {dancerMenu ? (
        <DancerMenu
          dancers={doc.dancers.filter((d) => dancerMenu.ids.includes(d.id))}
          x={dancerMenu.x}
          y={dancerMenu.y}
          onClose={closeDancerMenu}
          onColor={(color) => commit(updateDancers(doc, dancerMenu.ids, { color }))}
          onRename={(id, name) => commit(updateDancers(doc, [id], { name }))}
          onRemove={() => void removeSelected(dancerMenu.ids)}
        />
      ) : null}

      {sheet ? (
        <EditorSheet
          title={sheet === "dancers" ? "인원" : "무대"}
          onClose={() => setSheet(null)}
        >
          {sheet === "dancers" ? (
            <DancerPanel
              doc={doc}
              members={members}
              selectedIds={visibleSelection}
              canEdit={canEdit}
              onSelectDancer={handleSelectDancer}
              onRename={(id, name) => commit(updateDancers(doc, [id], { name }))}
              onColor={(ids, color) => commit(updateDancers(doc, ids, { color }))}
              onRemove={(ids) => void removeSelected(ids)}
              onAddMembers={handleAddMembers}
              onAddGuest={handleAddGuest}
            />
          ) : (
            <>
              <StageSettings
                doc={doc}
                canEdit={canEdit}
                flipped={flipped}
                onToggleFlipped={toggleFlipped}
                onResize={(stage) => commit(resizeStage(doc, stage))}
                onDelete={async () => {
                  const ok = await modal(`'${doc.title}' 안무를 지울까요?\n지우면 되돌릴 수 없어요.`, "confirm");
                  if (!ok) return;
                  try {
                    await deleteChoreography(choreoId);
                    savedDocRef.current = doc;
                    void queryClient.invalidateQueries({ queryKey: clubKeys.teamChoreographies(teamId) });
                    nav(`/club/team/${teamId}?tab=formation`, { replace: true });
                  } catch (error) {
                    await modal(error.response?.data?.message ?? "삭제하지 못했어요.");
                  }
                }}
              />
              <p className="fmSide__tips">
                타임라인을 옆으로 밀면 대형이 시간에 따라 움직여요. 카드를 꾹 눌러 끌면 순서가 바뀌고, 꾹
                눌렀다 떼거나 우클릭하면 복사·삭제 메뉴가 나와요. 카드 오른쪽 끝을 끌면 음원에 맞춰 길이를
                바꿀 수 있어요. 빈 곳을 끌면 여러 명을 고르고, 두 손가락이나 휠 버튼으로 화면을 옮겨요.
                Space로 재생해요.
              </p>
            </>
          )}
        </EditorSheet>
      ) : null}
    </div>
  );
};

/** 인원·무대 설정 시트: 모바일은 아래에서, 넓은 화면은 오른쪽에서 열린다 */
const EditorSheet = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !isTypingTarget(e.target)) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fmSheet" role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fmSheet__panel" role="dialog" aria-label={title}>
        <div className="fmSheet__head">
          <h2 className="fmSheet__title">{title}</h2>
          <button type="button" className="fmIconBtn" onClick={onClose} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </div>
        <div className="fmSheet__body">{children}</div>
      </div>
    </div>
  );
};

/** 무대 크기 · 안무 삭제 */
const StageSettings = ({ doc, canEdit, flipped, onToggleFlipped, onResize, onDelete }) => {
  const apply = (field, raw) => {
    const value = Math.round(Number(raw) * 2) / 2;
    if (!Number.isFinite(value) || value === doc.stage[field]) return;
    onResize({ ...doc.stage, [field]: value });
  };
  return (
    <section className="fmPanel" aria-labelledby="fm-panel-stage">
      <h2 id="fm-panel-stage" className="fmPanel__title">
        무대
      </h2>
      {canEdit ? (
      <div className="fmStageSize" key={`${doc.stage.width}x${doc.stage.depth}`}>
        <label className="fmStageSize__field">
          <span>가로(m)</span>
          <input
            type="number"
            min={STAGE_MIN}
            max={STAGE_MAX}
            step={0.5}
            defaultValue={doc.stage.width}
            onBlur={(e) => apply("width", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
        <label className="fmStageSize__field">
          <span>세로(m)</span>
          <input
            type="number"
            min={STAGE_MIN}
            max={STAGE_MAX}
            step={0.5}
            defaultValue={doc.stage.depth}
            onBlur={(e) => apply("depth", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
      </div>
      ) : (
        <p className="fmPanel__hint">
          무대 {doc.stage.width}m × {doc.stage.depth}m
        </p>
      )}
      <div className="fmStageFacing" role="radiogroup" aria-label="관객 방향">
        <span className="fmStageFacing__label">관객 방향</span>
        {[
          { value: false, label: "아래 (객석에서 보기)" },
          { value: true, label: "위 (무대에서 보기)" },
        ].map((option) => (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={flipped === option.value}
            className={`fmStageFacing__option${flipped === option.value ? " fmStageFacing__option--on" : ""}`}
            onClick={() => flipped !== option.value && onToggleFlipped()}
          >
            {option.label}
          </button>
        ))}
      </div>
      {canEdit ? (
        <button type="button" className="fmPanel__danger" onClick={() => void onDelete()}>
          <IoTrashOutline aria-hidden /> 안무 삭제
        </button>
      ) : null}
    </section>
  );
};

export default FormationEditor;
