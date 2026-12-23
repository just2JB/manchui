import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  IoArrowBack,
  IoArrowRedo,
  IoArrowUndo,
  IoGridOutline,
  IoLayersOutline,
  IoSwapHorizontalOutline,
  IoCreateOutline,
  IoBrushOutline,
  IoClipboardOutline,
  IoTimeOutline,
  IoPause,
  IoPlay,
  IoPlaySkipBack,
  IoOptionsOutline,
  IoPlayCircleOutline,
  IoArrowForwardCircleOutline,
  IoCheckmarkDoneOutline,
  IoPeopleOutline,
  IoResizeOutline,
  IoDownloadOutline,
  IoEyeOutline,
  IoAnalyticsOutline,
  IoSyncOutline,
  IoShareOutline,
  IoChatbubbleOutline,
  IoCubeOutline,
  IoChevronDown,
  IoChevronUp,
  IoRepeat,
  IoStopwatchOutline,
  IoClose,
  IoTrashOutline,
} from "react-icons/io5";
import { fetchChoreography, saveChoreography, deleteChoreography } from "../../../../api/choreographyApi";
import { downloadAudio } from "../../../../api/assetsApi";
import { setFormationShareKey } from "../../../../api/apiClient";
import { detectBeat } from "./beatDetect";
import BeatModal from "./BeatModal";
import VolumeControl from "./VolumeControl";
import { OptionCard, OptionSheet, OptionTile, OptionTiles } from "./OptionTiles";
import { clubKeys } from "../../../../queries/clubQueryKeys";
import { useFormationTeam } from "./useFormationTeam";
import { useFormationComments } from "./useFormationComments";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { getMemberDisplayName } from "../teamUtils";
import useEditorHistory from "./useEditorHistory";
import useChoreoAudio from "./useChoreoAudio";
import { getAudioContext } from "./syncPlayer";
import FormationStage from "./FormationStage";
import FormationLoading from "./FormationLoading";
import FormationTimeline from "./FormationTimeline";
import FormationNote from "./FormationNote";
import PoseControls from "./PoseControls";

const Formation3D = React.lazy(() => import("./Formation3D"));
import ExportSheet from "./ExportSheet";
import AudioBar from "./AudioBar";
import PlaybackSettings from "./PlaybackSettings";
import { LoopQuick, RateQuick } from "./QuickControls";
import DancerPanel from "./DancerPanel";
import DancerMenu from "./DancerMenu";
import SelectionBar from "./SelectionBar";
import SelDock from "./SelDock";
import { useMediaQuery } from "./useMediaQuery";
import { useDismissOutside } from "./useDismissOutside";
import StageSettings from "./StageSettings";
import BackupPanel from "./BackupPanel";
import MarkBar from "./MarkBar";
import StageMenu, { MarkIcon } from "./StageMenu";
import AddFormationMenu from "./AddFormationMenu";
import PresetModal from "./PresetModal";
import Formation3DBoundary from "./Formation3DBoundary";
import {
  COUNTDOWN_OPTIONS,
  COUNT_5678,
  countInLabel,
  countInLength,
  countInNumber,
  cleanBpm,
  earliestBarOffset,
  gridCount,
  gridIndexAt,
  gridSectionAt,
  gridTime,
  tempoGrid,
  TEMPO_GAP_MS,
  sectionBarOffset,
  MAX_FORMATIONS,
  gridOf,
  TITLE_MAX,
  addDancers,
  clampRate,
  clampToStage,
  duplicateFormation,
  formationLabel,
  formationTimes,
  formatTime,
  insertFormation,
  easeInOut,
  interpolatePositions,
  moveFormation,
  pickDoc,
  removeDancers,
  removeFormation,
  renameFormation,
  resizeStage,
  setFormationCenter,
  addMark,
  updateMark,
  removeMark,
  setMarks,
  MARK_COLORS,
  MARK_MAX,
  scaleSpacing,
  setCurve,
  splitCurve,
  setFormationTiming,
  setPositions,
  setNote,
  setPose,
  markObject,
  sharedPose,
  snapPoint,
  stageShape,
  stateAt,
  totalDurationMs,
  updateDancers,
} from "./formationModel";
import {
  FLIP_STORAGE_KEY,
  RATE_STORAGE_KEY,
  COUNTDOWN_STORAGE_KEY,
  METRONOME_STORAGE_KEY,
  MUSIC_OFF_STORAGE_KEY,
  BEAT_STORAGE_KEY,
  VOLUME_STORAGE_KEY,
  COUNT_IN_BEATS_STORAGE_KEY,
  CLICK_VOLUME_STORAGE_KEY,
  readChoice,
  readFlipped,
  MIRROR_STORAGE_KEY,
  readRate,
  readUnit,
  writeChoice,
  BEAT_DISPLAY_STORAGE_KEY,
  FLASH_ONE_STORAGE_KEY,
  readBeatDisplay,
} from "./editorStorage";
import EditorSheet from "./EditorSheet";
import FocusOverlay from "./FocusOverlay";
import BeatDock from "./BeatDock";
import useEditorShortcuts from "./useEditorShortcuts";
import { flushSaves, hasUnsaved } from "./saveFlow";
import { forgetRecentPlay, recordRecentPlay } from "./recentPlays";
import { useAuth } from "../../../../context/AuthContext";
import "./Formation.css";

const AUTOSAVE_DELAY_MS = 1000;
/** 대형 카드를 눌러 옮겨 갈 때 움직이는 시간 */
const JUMP_ANIM_MS = 350;
/** 메트로놈 소리를 이만큼 앞까지 미리 예약한다 (ms, 음원 시간) */
// 화면이 잠깐 멈칫해도(무대·파형 그리기) 박을 놓치지 않게 넉넉히 미리 예약한다
const METRONOME_LOOKAHEAD_MS = 250;
// 그래도 늦게 알아챈 박은 늦게 치지 않고 건너뛴다 (어긋난 소리보다 한 박 쉬는 게 낫다)
const METRONOME_LATE_MS = 30;
/** 반복 구간의 최소 길이 */
const MIN_LOOP_MS = 500;
const EMPTY_LOOP = { start: null, end: null, on: false };

function isLoopActive(loop, endMs) {
  return loop.on && loop.start != null && loop.end != null && loop.start < endMs;
}

const SAVE_LABEL = {
  saved: "저장됨",
  dirty: "저장 대기",
  saving: "저장 중…",
  error: "저장 실패",
  conflict: "다른 사람이 수정함",
  readonly: "보기 전용",
};

/** 다시 보내도 같은 결과인 저장 실패: 이유를 보여 준다 (그 밖의 실패는 null → '저장 실패') */
function saveErrorOf(error) {
  const status = error?.response?.status;
  if (status === 413) {
    return {
      short: "너무 커서 저장 실패",
      long: "대형이 너무 커서 저장하지 못했어요. 대형 수나 메모를 줄인 뒤 다시 저장해 주세요.",
    };
  }
  const message = error?.response?.data?.message;
  if (status === 400 && typeof message === "string" && message) {
    return { short: "저장 실패", long: message };
  }
  return null;
}

const LAND_QUERY = "(orientation: landscape) and (max-height: 500px)";
const SELECTION_KEEP = '.fmStageWrap, .fmSelDock, .fmBar, [role="dialog"], [role="menu"]';
const NARROW_QUERY = `(max-width: 899px), ${LAND_QUERY}`;

const FormationEditor = () => {
  const { teamId, choreoId } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  // 팀 없이 열린 대형 = 개인 대형 (/formation/me/:choreoId, 공유 링크면 ?key=)
  const personal = !teamId;
  const shareKey = personal ? new URLSearchParams(location.search).get("key") : null;
  // 불러오기 effect 보다 먼저 (같은 컴포넌트 effect 는 적은 순서대로 돈다)
  useEffect(() => {
    setFormationShareKey(shareKey);
    return () => setFormationShareKey(null);
  }, [shareKey]);
  const listKey = useMemo(
    () => (personal ? ["choreography", "personal"] : clubKeys.teamChoreographies(teamId)),
    [personal, teamId],
  );
  // 뒤로 가면 돌아갈 곳: 열어 준 화면(동아리방 팀 화면 · 대형 서비스 팀 화면), 없으면 대형 서비스 팀 화면
  const stateBack = location.state?.back;
  const backTo =
    typeof stateBack === "string" && stateBack.startsWith("/") && !stateBack.startsWith("//")
      ? stateBack
      : personal
        ? "/formation"
        : `/formation/team/${teamId}`;
  // 방금 만든 안무면 이름 칸을 골라 둬서 바로 이름을 쓸 수 있게
  const focusTitleRef = useRef(Boolean(location.state?.isNew));
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const teamQuery = useFormationTeam(teamId);
  const { user } = useAuth();
  const userId = user?._id ? String(user._id) : null;
  const members = useMemo(
    () => (Array.isArray(teamQuery.data?.members) ? teamQuery.data.members : []),
    [teamQuery.data],
  );

  const history = useEditorHistory(null);
  const { doc } = history;

  const [loadState, setLoadState] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  // 재생 모드(기본) · 편집 모드(?mode=edit). 편집 권한이 없으면 늘 재생 모드
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "edit" ? "edit" : "play";
  const editMode = canEdit && mode === "edit";
  const [playerMenuOpen, setPlayerMenuOpen] = useState(false);
  const closePlayerMenu = useCallback(() => setPlayerMenuOpen(false), []);
  const [timeMs, setTimeMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [snap, setSnap] = useState(true);
  // 이전 대형(이동 경로): 기본 끔 (고른 사람은 늘 보임)
  const [showGhost, setShowGhost] = useState(false);
  const [view3d, setView3d] = useState(false); // 3D 보기
  // 다음 대형 미리보기: 재생 모드에선 기본으로 켬, 편집 모드에선 기본 끔
  const [showNext, setShowNext] = useState(() => searchParams.get("mode") !== "edit");
  const [flipped, setFlipped] = useState(readFlipped);
  // 좌우 반전(재생 모드): 연습실 거울 앞에서 보듯 좌우를 바꿔 보여준다. 저장 좌표는 그대로
  const [mirrored, setMirrored] = useState(() => readChoice(MIRROR_STORAGE_KEY, [0, 1], 0) === 1);
  const toggleMirrored = () =>
    setMirrored((v) => {
      writeChoice(MIRROR_STORAGE_KEY, v ? 0 : 1);
      return !v;
    });
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [saveState, setSaveState] = useState("saved");
  /** 저장 실패 이유 (다시 눌러도 안 되는 실패만): { short, long } */
  const [saveError, setSaveError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [sheet, setSheet] = useState(null); // "dancers" | "stage" | null
  const [dancerMenu, setDancerMenu] = useState(null); // { ids, x, y }
  const [exportOpen, setExportOpen] = useState(false);
  const [commentFor, setCommentFor] = useState(null); // 메모 창: { id: 대형 id, anchor: PC 에서 띄울 버튼 위치, drop }
  const [zoomSlot, setZoomSlot] = useState(null); // 모바일: 확대·축소를 인원 · 무대 설정 줄로
  const [audioSlot, setAudioSlot] = useState(null); // 모바일: 재생바를 맨 아래에
  // 좁은 화면 + 폰 가로 화면: 재생바는 맨 아래, 확대·축소는 설정 줄로
  const narrow = useMediaQuery(NARROW_QUERY);
  const [stageMenu, setStageMenu] = useState(null); // { point, x, y } 빈 무대 꾹 누르기
  // 무대 마킹 편집: 빈 곳 누르면 추가, 끌어서 옮기기, 눌러서 고르기
  const [markMode, setMarkMode] = useState(false);
  const [markTool, setMarkTool] = useState({ shape: "t", color: MARK_COLORS[0] });
  const [selectedMarkId, setSelectedMarkId] = useState(null);
  const markDragRef = useRef(null);
  // 폰 가로 화면: 타임라인을 무대 위 아래쪽에 띄우고 손잡이로 내렸다 올렸다
  const [tlDown, setTlDown] = useState(false);
  const tlHandle = (
    <button
      type="button"
      className="fmTlDock__handle"
      onClick={() => setTlDown((v) => !v)}
      aria-label={tlDown ? "타임라인 올리기" : "타임라인 내리기"}
      aria-expanded={!tlDown}
    >
      {tlDown ? <IoChevronUp aria-hidden /> : <IoChevronDown aria-hidden />}
    </button>
  );
  // 폰 가로 화면: 타임라인 · 재생 줄을 화면 맨 아래 칸(fmAudioDock)으로 옮겨 그린다
  const landscape = useMediaQuery(LAND_QUERY);
  const toDock = (el) => (landscape && audioSlot ? createPortal(el, audioSlot) : el);
  const [quickSheet, setQuickSheet] = useState(null); // 재생 줄에서 연 설정 창 { kind, anchor }
  const [stageFocus, setStageFocus] = useState(false); // 무대만 크게 (아래 재생 바 · 옵션 숨김)
  const toggleStageFocus = useCallback(() => setStageFocus((v) => !v), []);
  // 폰: 고른 사람 메뉴는 무대 위가 아니라 아래 재생바 · 타임라인 자리에 따로 (무대를 가리지 않게).
  // 세로는 넉넉한 칸, 가로는 재생 줄 자리에 한 줄로.
  const selDocked = narrow && !stageFocus;
  const [posClipboard, setPosClipboard] = useState(null); // { dancerId: { x, y } }
  // 뒤집기 · 회전 · 붙여넣기처럼 한 번에 자리가 바뀔 때 잠깐 부드럽게 옮겨 보인다
  const [tween, setTween] = useState(0);
  useEffect(() => {
    if (!tween) return undefined;
    const timer = setTimeout(() => setTween(0), 420);
    return () => clearTimeout(timer);
  }, [tween]);
  const animateNext = useCallback(() => setTween((n) => n + 1), []);
  const [addMenu, setAddMenu] = useState(null); // + 버튼 위치 (DOMRect)
  const [presetOpen, setPresetOpen] = useState(false);
  const [templateIds, setTemplateIds] = useState(null); // 고른 사람만 템플릿으로 배치
  const [jump, setJump] = useState(null); // { from: positions, t0 }
  const [jumpProgress, setJumpProgress] = useState(1);
  const [rate, setRate] = useState(() => readRate());
  const [countdownSec, setCountdownSec] = useState(() => readChoice(COUNTDOWN_STORAGE_KEY, COUNTDOWN_OPTIONS, 0));
  const [loop, setLoop] = useState(EMPTY_LOOP);
  const [countdown, setCountdown] = useState(null); // 남은 카운트, 안 세는 중이면 null
  const [metronome, setMetronome] = useState(() => readChoice(METRONOME_STORAGE_KEY, [0, 1], 0) === 1);
  const [beatTask, setBeatTask] = useState({ analyzing: false, message: "" });
  // 메트로놈만: 음악 소리를 끄고 박만 들려준다 (박자가 있을 때만)
  const [musicOff, setMusicOff] = useState(() => readChoice(MUSIC_OFF_STORAGE_KEY, [0, 1], 0) === 1);
  const [beatDisplayMode, setBeatDisplayMode] = useState(readBeatDisplay);
  const [flashOne, setFlashOne] = useState(() => readChoice(FLASH_ONE_STORAGE_KEY, [0, 1], 0) === 1);
  // 박자 카운트는 부가기능: 켜 둘 때만 무대 카운트 · 박 소리 · 박자로 세기가 동작
  const [beatEnabled, setBeatEnabled] = useState(() => readChoice(BEAT_STORAGE_KEY, [0, 1], 0) === 1);
  const [beatModalOpen, setBeatModalOpen] = useState(false);
  // 재생 전 카운트를 박자로 셀지 (박자 기능을 켰을 때만). 기본은 초
  const [countInBeats, setCountInBeats] = useState(() => readChoice(COUNT_IN_BEATS_STORAGE_KEY, [0, 1], 0) === 1);
  const closeBeatModal = useCallback(() => setBeatModalOpen(false), []);
  const handleDownloadAudio = useCallback(
    async (assetId) => {
      if (!assetId) return;
      try {
        await downloadAudio(assetId);
      } catch (error) {
        await modal(error.response?.data?.message ?? "음원을 내려받지 못했어요.");
      }
    },
    [modal],
  );
  const [volume, setVolume] = useState(() => readUnit(VOLUME_STORAGE_KEY, 1));
  const [clickVolume, setClickVolume] = useState(() => readUnit(CLICK_VOLUME_STORAGE_KEY, 0.7));

  const versionRef = useRef(0);
  const savedDocRef = useRef(null);
  const savePromiseRef = useRef(null); // 가는 중인 저장 (끝나면 성공 여부)
  const leavingRef = useRef(false); // 나가려고 저장을 기다리는 중
  const leftRef = useRef(false); // 이미 화면을 떠났다
  const failedDocRef = useRef(null);
  const dragRef = useRef(null);
  const holdBeforeRef = useRef(null);
  // 음원이 없을 때 재생 시계: t = base + (지금 - at) × rate
  const clockRef = useRef({ base: 0, at: 0, rate: 1 });
  const loopRef = useRef(EMPTY_LOOP);
  const countdownTimerRef = useRef(null);
  const beepCtxRef = useRef(null);
  /** 미리 예약해 둔 메트로놈 소리 (멈추거나 위치를 옮기면 끊는다) */
  const pendingClicksRef = useRef([]);
  // 재생 중 메트로놈: rAF 안에서 읽는 박자 값과 마지막으로 친 박
  const beatRef = useRef({ grid: null, on: false, musicOff: false });
  // 탭으로 첫 박 맞추기: 이번에 두드린 시각들, 이번 묶음의 첫 기록 여부
  const clickVolumeRef = useRef(clickVolume);
  // 박자 카운트: 재생 위치를 카운트만큼 앞당겨 음악을 먼저 틀고, 실제 음원 시각으로 센다
  // { until: 진짜 시작 ms, first: 첫 카운트 박 번호, go: 마지막 카운트 박 번호, last }
  const countInRef = useRef(null);
  clickVolumeRef.current = clickVolume;
  const lastBeatRef = useRef(null);
  // 재생 중 끌어서 위치 옮기는 동안: 음원·박 소리를 잠깐 끈다 (끌기를 멈추면 다시)
  const scrubRef = useRef({ active: false, timer: null });
  // 다시 맞추기 신호: 바뀌면 재생 루프가 시계 보정·박 위치를 새로 잡는다
  const resyncRef = useRef(0);

  /* ───────── 불러오기 ───────── */
  const MIN_LOADING_MS = 1000;
  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      // 여는 중 화면은 최소 1초 (깜빡 지나가지 않고 애니메이션이 한 번은 보이게)
      const [data] = await Promise.all([
        fetchChoreography(choreoId),
        new Promise((resolve) => window.setTimeout(resolve, MIN_LOADING_MS)),
      ]);
      const choreo = data.choreography;
      if (personal ? choreo.teamId : String(choreo.teamId) !== String(teamId)) throw new Error("wrong team");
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
      setLoadError(error.response?.data?.message ?? "대형을 불러오지 못했어요.");
      setLoadState("error");
      // 지워졌거나 볼 수 없게 된 안무는 홈 '최근 재생'에서도 뺀다
      const status = error.response?.status;
      if (status === 404 || status === 403 || error.message === "wrong team") forgetRecentPlay(userId, choreoId);
    }
    // history.reset 은 바뀌지 않는 함수
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choreoId, teamId, personal]);

  useEffect(() => {
    void load();
  }, [load]);

  // 재생을 시작하면 홈 '최근 재생한 안무'에 올린다
  const recentTitle = history.doc?.title ?? "";
  const teamName = teamQuery.data?.name ?? "";
  const teamColor = teamQuery.data?.teamColor ?? null;
  useEffect(() => {
    if (!playing || !recentTitle || personal) return;
    recordRecentPlay(userId, { id: choreoId, teamId, title: recentTitle, teamName, teamColor });
  }, [playing, userId, choreoId, teamId, recentTitle, teamName, teamColor, personal]);

  /* ───────── 저장 ───────── */
  const saveNow = useCallback(
    (target) => {
      // 겹쳐 보내지 않는다. 그사이 고친 것은 자동 저장이나 flushSave 가 이어서 보낸다
      if (savePromiseRef.current) return savePromiseRef.current;
      if (!canEdit || !target || target === savedDocRef.current) return Promise.resolve(true);
      const send = async () => {
        setSaveState("saving");
        try {
          const result = await saveChoreography(choreoId, { ...target, version: versionRef.current });
          versionRef.current = result.version;
          savedDocRef.current = target;
          setSaveError(null);
          setSaveState("saved");
          void queryClient.invalidateQueries({ queryKey: listKey });
          return true;
        } catch (error) {
          if (error.response?.status === 409) {
            setSaveState("conflict");
          } else {
            failedDocRef.current = target;
            setSaveError(saveErrorOf(error));
            setSaveState("error");
          }
          return false;
        } finally {
          savePromiseRef.current = null;
        }
      };
      savePromiseRef.current = send();
      return savePromiseRef.current;
    },
    [canEdit, choreoId, queryClient, listKey],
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

  const latestRef = useRef({ doc: null, canEdit: false, saveState: "saved" });
  latestRef.current = { doc, canEdit, saveState };
  /** 가는 중인 저장까지 기다려 남은 변경을 모두 저장한다 (last 를 안 주면 그때의 최신 문서) */
  const flushSave = useCallback(
    (last) => flushSaves(() => savePromiseRef.current, () => saveNow(last ?? latestRef.current.doc)),
    [saveNow],
  );
  const comments = useFormationComments(choreoId, { enabled: loadState === "ready", flushSave });
  const needsFlush = useCallback(
    () => hasUnsaved({ ...latestRef.current, savedDoc: savedDocRef.current, saving: Boolean(savePromiseRef.current) }),
    [],
  );
  // 뒤로 가기 제스처 등으로 화면을 떠날 때 남은 변경을 마저 보낸다
  useEffect(() => {
    leftRef.current = false;
    return () => {
      leftRef.current = true;
      if (needsFlush()) void flushSave(latestRef.current.doc);
    };
  }, [flushSave, needsFlush]);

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
        "다른 사람이 이 대형을 먼저 수정했어요.\n최신 내용을 불러올까요? (지금 바꾼 내용은 사라져요)",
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
    // 저장을 기다리는 동안 또 눌러도 한 번만 나간다
    if (leavingRef.current) return;
    if (needsFlush()) {
      leavingRef.current = true;
      const ok = await flushSave();
      leavingRef.current = false;
      // 기다리는 사이 브라우저 뒤로 가기로 먼저 떠났으면 그 화면을 그대로 둔다
      if (leftRef.current) return;
      if (!ok && !(await modal("저장하지 못한 변경이 있어요. 그래도 나갈까요?", "confirm"))) return;
      // 나가기로 했으면 떠날 때 다시 보내지 않게 한다
      if (!ok) savedDocRef.current = latestRef.current.doc;
    }
    nav(backTo, { replace: true });
  }, [needsFlush, flushSave, modal, nav, backTo]);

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
    loopRef.current = loop;
  }, [loop]);

  // 배속: 음원은 playbackRate(음높이 유지), 음원이 없으면 시계를 지금 위치에서 다시 맞춘다
  useEffect(() => {
    if (audio) {
      audio.defaultPlaybackRate = rate;
      audio.playbackRate = rate;
      if ("preservesPitch" in audio) audio.preservesPitch = true;
    }
    const c = clockRef.current;
    const now = performance.now();
    clockRef.current = { base: c.base + (now - c.at) * c.rate, at: now, rate };
  }, [audio, audioReady, rate]);

  /** 짧은 소리: count 카운트 · go 마지막 카운트 · tick 박 · accent 8카운트의 1박 */
  /** 박 소리 장치: 없으면 만들고, 잠들어 있으면 깨운다 (누르는 순간에 부르면 iOS 에서도 열린다) */
  const ensureBeepCtx = useCallback(() => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!beepCtxRef.current) beepCtxRef.current = getAudioContext();
      const ctx = beepCtxRef.current;
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  }, []);

  /** 소리 한 번. at: 소리 장치 시각(초)에 맞춰 미리 예약 (없으면 지금). 예약한 소리는 멈출 때 끊는다 */
  const beep = useCallback((kind = "count", at = null) => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const level = clickVolumeRef.current;
      if (!Ctx || level <= 0) return;
      if (!beepCtxRef.current) beepCtxRef.current = getAudioContext();
      const ctx = beepCtxRef.current;
      if (ctx.state !== "running") {
        // 다시 켠 뒤·백그라운드에서 돌아온 뒤 잠든 장치: 깨우기만 하고 이번 소리는 건너뛴다 (늦게 몰아서 나지 않게)
        void ctx.resume().catch(() => {});
        return;
      }
      const click = kind === "tick" || kind === "accent";
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = click ? "triangle" : "sine";
      osc.frequency.value = { count: 880, go: 1320, tick: 1000, accent: 1700 }[kind] ?? 880;
      const t0 = Math.max(ctx.currentTime, at ?? 0);
      const length = click ? 0.06 : 0.16;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, (kind === "tick" ? 0.32 : 0.45) * level), t0 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length + 0.02);
      if (at != null) {
        const pending = pendingClicksRef.current;
        pending.push(osc);
        osc.onended = () => {
          const i = pending.indexOf(osc);
          if (i >= 0) pending.splice(i, 1);
        };
      }
    } catch {
      // 소리를 못 내도 숫자는 보인다
    }
  }, []);

  // 박 계산표 (템포 구간 포함)
  const beatGrid = useMemo(
    () => tempoGrid(doc?.bpm ?? null, doc?.beatOffsetMs ?? 0, doc?.tempoChanges),
    [doc?.bpm, doc?.beatOffsetMs, doc?.tempoChanges],
  );
  useEffect(() => {
    const grid = beatEnabled ? beatGrid : null;
    // 박 계산표가 바뀌면(재생 중 템포·1박·구간 편집) 예약해 둔 박을 버리고 새 표로 다시 잡는다
    if (beatRef.current.grid !== grid) resyncRef.current += 1;
    const off = Boolean(grid) && musicOff;
    beatRef.current = { grid, on: metronome || off, musicOff: off };
    if (audio) {
      audio.muted = off;
      audio.volume = volume;
    }
  }, [volume, beatGrid, metronome, musicOff, beatEnabled, audio, audioReady]);

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    // 예약해 둔 소리 끊기 + 박 위치 다시 맞추기 (위치 이동 · 반복 · 멈춤)
    const dropClicks = () => {
      for (const osc of pendingClicksRef.current.splice(0)) {
        try {
          osc.stop();
        } catch {
          // 이미 끝남
        }
      }
      lastBeatRef.current = null;
      // 끊은 카운트 소리는 다시 예약한다 (이미 지난 박은 건너뜀)
      if (countInRef.current) countInRef.current.scheduled = false;
    };
    // 모바일은 audio.currentTime 이 듬성듬성 바뀌어서, 바뀐 순간부터 흐른 시간으로 메운다 (최대 250ms)
    // started: 재생(또는 위치 이동) 뒤 음원 시각이 실제로 움직이기 시작했나.
    // 시작 직후엔 소리가 나기까지 잠깐 멈춰 있어서, 그동안 시간을 앞으로 메우면 첫 박들이 일찍 울린다
    const smooth = { raw: null, at: 0, gen: resyncRef.current, first: null, started: false };
    const resetSmooth = () => {
      smooth.raw = null;
      smooth.first = null;
      smooth.started = false;
    };
    const musicTime = () => {
      if (smooth.gen !== resyncRef.current) {
        smooth.gen = resyncRef.current;
        resetSmooth();
        dropClicks();
      }
      if (!audioReady) {
        return clockRef.current.base + (performance.now() - clockRef.current.at) * clockRef.current.rate;
      }
      const now = performance.now();
      const rawMs = audio.currentTime * 1000;
      if (smooth.first == null) smooth.first = rawMs;
      if (!smooth.started && !audio.paused && rawMs !== smooth.first) smooth.started = true;
      if (rawMs !== smooth.raw || audio.paused || !smooth.started) {
        smooth.raw = rawMs;
        smooth.at = now;
        return rawMs;
      }
      return rawMs + Math.min(250, (now - smooth.at) * (audio.playbackRate || 1));
    };
    const seek = (t) => {
      dropClicks();
      resetSmooth();
      if (audioReady) {
        audio.currentTime = t / 1000;
        if (audio.paused) audio.play().catch(() => setPlaying(false));
      } else {
        clockRef.current = { ...clockRef.current, base: t, at: performance.now() };
      }
    };
    // 백그라운드에서 돌아오면: 잠든 소리 장치 깨우고, 밀린 박을 몰아서 치지 않게 박 위치를 다시 잡는다
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const ctx = beepCtxRef.current;
      if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
      dropClicks();
      resetSmooth();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    const tick = () => {
      const t = musicTime();
      // 박자 카운트 중: 실제 재생 시각으로 박을 센다
      const b = beatRef.current;
      const ci = countInRef.current;
      if (ci) {
        if (t >= ci.until - 15 || !b.grid) {
          countInRef.current = null;
          setCountdown(null);
        } else {
          const index = gridIndexAt(t, b.grid);
          if (index !== ci.last && index > ci.go) {
            ci.last = index;
            setCountdown(null);
          } else if (index !== ci.last && index >= ci.first) {
            ci.last = index;
            // 5·6·7·8 이면 박 위치와 상관없이 5부터, 아니면 8카운트 안의 박 번호
            setCountdown(ci.fixed ? countInNumber(ci.option, index - ci.first + ci.skip) : gridCount(index, b.grid).beat);
          }
        }
      }
      // 메트로놈: 곧 올 박(LOOKAHEAD 안)을 소리 장치 시계에 미리 예약한다 → 화면 갱신 간격과 상관없이 박에 딱 맞게.
      // 위치를 건너뛰면(앞뒤로 1박 넘게) 소리 없이 따라간다.
      // 들어보기처럼 재생 버튼을 거치지 않고 시작해도 소리 장치를 연다
      const ctx = b.on ? ensureBeepCtx() : beepCtxRef.current;
      // 음원이 아직 소리 내기 전이면 박 예약을 미룬다 (움직이기 시작한 뒤 실제 시각으로)
      if (b.grid && (!audioReady || smooth.started)) {
        const now = gridIndexAt(t, b.grid);
        let last = lastBeatRef.current;
        if (last == null || now > last + 1 || now < last - 1) last = now;
        const rate = audioReady ? audio.playbackRate || 1 : clockRef.current.rate;
        // 박자 카운트 소리는 음원이 움직이기 시작하면 한꺼번에 미리 예약 (화면이 잠깐 멈춰도 빠지지 않게)
        const cnt = countInRef.current;
        if (cnt && !cnt.scheduled) {
          const sound = ctx ?? ensureBeepCtx();
          if (sound?.state === "running") {
            cnt.scheduled = true;
            for (let k = cnt.first; k <= cnt.go; k += 1) {
              const ahead = (gridTime(k, b.grid) - t) / rate / 1000;
              if (gridTime(k, b.grid) >= 0 && ahead * 1000 >= -METRONOME_LATE_MS) {
                beep(k >= cnt.go ? "go" : "count", sound.currentTime + Math.max(0, ahead));
              }
            }
          }
        }
        while (gridTime(last + 1, b.grid) <= t + METRONOME_LOOKAHEAD_MS * rate) {
          last += 1;
          // 카운트 박(위에서 예약)과 그 앞은 건너뛰고, 진짜 시작 쪽 박부터 메트로놈
          const cin = countInRef.current;
          const quiet = cin && last <= cin.go;
          if (b.on && !quiet && !scrubRef.current.active && gridTime(last, b.grid) >= 0 && ctx?.state === "running") {
            const ahead = (gridTime(last, b.grid) - t) / rate / 1000;
            if (ahead * 1000 >= -METRONOME_LATE_MS) {
              beep(gridCount(last, b.grid).beat === 1 ? "accent" : "tick", ctx.currentTime + Math.max(0, ahead));
            }
          }
        }
        lastBeatRef.current = last;
      }
      const lp = loopRef.current;
      if (isLoopActive(lp, endMs) && (t >= lp.end || t >= endMs || (audioReady && audio.ended))) {
        // 시작 카운트를 켜 뒀으면 되돌 때도 센다
        const cnt = countRef.current;
        if (cnt && cnt.sec > 0) {
          const plan = cnt.plan(lp.start);
          if (plan) {
            countInRef.current = plan.countIn;
            seek(plan.from);
            setTimeMs(plan.from);
            raf = window.requestAnimationFrame(tick);
            return;
          }
          audio?.pause();
          setPlaying(false);
          cnt.bySeconds(lp.start);
          return;
        }
        seek(lp.start);
        setTimeMs(lp.start);
        raf = window.requestAnimationFrame(tick);
        return;
      }
      if (audioReady && audio.ended) {
        setTimeMs(t);
        setPlaying(false);
        return;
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
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      dropClicks();
    };
  }, [playing, audioReady, audio, endMs, beep, ensureBeepCtx]);

  /* 카운트다운 */
  const stopCountdown = useCallback(() => {
    window.clearInterval(countdownTimerRef.current);
    window.clearTimeout(countdownTimerRef.current);
    countdownTimerRef.current = null;
    setCountdown(null);
  }, []);
  /** 재생 위치를 옮긴 뒤 다시 틀려고 예약해 둔 것을 취소한다 */
  const cancelScrub = useCallback(() => {
    window.clearTimeout(scrubRef.current.timer);
    scrubRef.current.active = false;
  }, []);
  // 음원을 바꾸거나 화면을 떠나면 세던 카운트와 다시 틀기 예약도 멈춘다
  useEffect(
    () => () => {
      stopCountdown();
      cancelScrub();
    },
    [audioAssetId, stopCountdown, cancelScrub],
  );

  useEffect(
    () => () => {
      window.clearInterval(countdownTimerRef.current);
    },
    [],
  );


  const [waiting, setWaitingState] = useState(false); // 재생 준비 중 (음원 불러오기 · 시작 대기)
  const waitingRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const setWaiting = useCallback((v) => {
    waitingRef.current = v;
    setWaitingState(v);
  }, []);
  const startPlayback = useCallback(
    async (start) => {
      setTimeMs(start);
      setDragging(false);
      const b = beatRef.current;
      lastBeatRef.current = b.grid ? gridIndexAt(start - 1, b.grid) : null;
      if (audioReady) {
        // 음원이 실제로 나오기 시작할 때까지 재생 버튼에 준비 중 표시
        setWaiting(true);
        try {
          audio.currentTime = start / 1000;
          audio.playbackRate = rate;
          await audio.play();
          setPlaying(true);
        } catch {
          await modal("음원을 재생하지 못했어요.");
        } finally {
          setWaiting(false);
        }
        return;
      }
      clockRef.current = { base: start, at: performance.now(), rate };
      setPlaying(true);
    },
    [audio, audioReady, rate, modal, setWaiting],
  );

  /**
   * 박자로 세는 시작 카운트 계획. 박자로 안 세면 null.
   * from: 음악을 틀 위치(카운트 박 앞) · countIn: countInRef 에 넣을 값 (셀 박이 없으면 null → 그냥 start 부터)
   */
  const planCountIn = useCallback(
    (startAt) => {
      const grid = beatEnabled && countInBeats ? beatGrid : null;
      if (!grid || countdownSec <= 0) return null;
      let start = startAt;
      let index = gridIndexAt(start, grid);
      if (gridTime(index + 1, grid) - start < start - gridTime(index, grid)) index += 1;
      while (gridTime(index, grid) < 0) index += 1;
      const snapped = gridTime(index, grid);
      if (snapped < endMs) start = snapped;
      else index = gridIndexAt(start, grid);
      let first = index - countInLength(countdownSec);
      // 5·6·7·8: 시작 위치 앞의 5박부터 8까지 센다
      let fromFive = false;
      if (countdownSec === COUNT_5678) {
        // 5~8 네 박을 다 셀 수 있게 시작보다 4박 이상 앞의 5박 (6·7·8박에서 시작하면 한 마디 앞)
        let five = index - 4;
        while (five >= index - 11 && gridCount(five, grid).beat !== 5) five -= 1;
        if (five >= index - 11 && gridTime(five, grid) >= 0 && gridCount(five + 3, grid).beat === 8) {
          first = five;
          fromFive = true;
        }
      }
      while (first < index && gridTime(first, grid) < 0) first += 1;
      // 앞에 셀 박이 없다 (곡 맨 앞): 그냥 시작
      if (first >= index) return { from: start, countIn: null };
      // 5·6·7·8: 곡 맨 앞이라 박이 모자라면 뒤쪽 숫자(7·8 등)만 센다
      const fixed = countdownSec === COUNT_5678 && !fromFive;
      const skip = 4 - (index - first);
      return {
        // 첫 카운트 박을 넘어가는 순간을 잡도록 살짝 앞에서 출발
        from: Math.max(0, gridTime(first, grid) - 150),
        countIn: {
          until: start,
          first,
          // 5부터 셀 때는 8까지만 (그 뒤 시작 전 박은 메트로놈만)
          go: fromFive ? Math.min(index - 1, first + 3) : index - 1,
          last: null,
          option: countdownSec,
          fixed,
          skip,
        },
      };
    },
    [beatEnabled, countInBeats, beatGrid, countdownSec, endMs],
  );

  /** 초로 세는 시작 카운트: 멈춘 채 세고 끝나면 start 부터 재생 */
  const countBySeconds = useCallback(
    (start) => {
      // 카운트 뒤의 play()는 터치 직후가 아니라 iOS가 막을 수 있어, 지금 한 번 열어 둔다
      if (audioReady) {
        audio.muted = true;
        audio
          .play()
          .then(() => audio.pause())
          .catch(() => {})
          .finally(() => {
            audio.muted = beatRef.current.musicOff;
          });
      }
      setTimeMs(start);
      // 초로 셀 때는 5·6·7·8 이 없다: 4초로 센다
      const secOption = countdownSec === COUNT_5678 ? 4 : countdownSec;
      const total = countInLength(secOption);
      let k = 0;
      setCountdown(countInNumber(secOption, k));
      beep(total - k === 1 ? "go" : "count");
      countdownTimerRef.current = window.setInterval(() => {
        k += 1;
        if (k >= total) {
          stopCountdown();
          void startPlayback(start);
          return;
        }
        setCountdown(countInNumber(secOption, k));
        beep(total - k === 1 ? "go" : "count");
      }, 1000);
    },
    [audio, audioReady, countdownSec, beep, startPlayback, stopCountdown],
  );
  // 재생 중(반복 구간 되돌기)에 쓰려고 최신 값을 둔다
  const countRef = useRef(null);
  countRef.current = { sec: countdownSec, plan: planCountIn, bySeconds: countBySeconds };

  const togglePlay = useCallback(async () => {
    // 준비 중에 다시 누르면 취소
    if (waitingRef.current) {
      pendingPlayRef.current = false;
      setWaiting(false);
      return;
    }
    // 음원을 아직 불러오는 중이면 기다렸다가 준비되면 바로 재생 (음원 없이 먼저 달리다 끊기지 않게)
    if (!playing && audioInfo.status === "loading") {
      pendingPlayRef.current = true;
      setWaiting(true);
      return;
    }
    if (playing) {
      cancelScrub();
      audio?.pause();
      setPlaying(false);
      if (countInRef.current) {
        countInRef.current = null;
        setCountdown(null);
      }
      return;
    }
    if (countdownTimerRef.current) {
      stopCountdown();
      return;
    }
    let start = clampedTime >= endMs - 50 ? 0 : clampedTime;
    if (isLoopActive(loop, endMs) && (start < loop.start || start >= loop.end)) start = loop.start;
    // 박 소리는 재생 중(터치 밖)에 나므로, 누른 지금 소리 장치를 깨워 둔다 (iOS)
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && !beepCtxRef.current) beepCtxRef.current = getAudioContext();
      const ctx = beepCtxRef.current;
      // 다시 켠 뒤 첫 재생: 장치가 깨어난 다음 시작해야 첫 박부터 맞는다 (오래 걸리면 기다리지 않음)
      if (ctx && ctx.state !== "running") {
        await Promise.race([ctx.resume(), new Promise((r) => window.setTimeout(r, 300))]);
      }
    } catch {
      // 소리 없이도 재생은 된다
    }
    if (countdownSec <= 0) {
      await startPlayback(start);
      return;
    }

    const plan = planCountIn(start);
    if (plan) {
      if (plan.countIn) countInRef.current = plan.countIn;
      await startPlayback(plan.from);
      return;
    }
    countBySeconds(start);
  }, [playing, audio, audioInfo.status, clampedTime, endMs, loop, countdownSec, startPlayback, stopCountdown, cancelScrub, planCountIn, countBySeconds, setWaiting]);
  // 기다리던 음원이 준비되면(또는 못 불러오면) 그때 재생
  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;
  useEffect(() => {
    if (!pendingPlayRef.current || audioInfo.status === "loading") return;
    pendingPlayRef.current = false;
    setWaiting(false);
    waitingRef.current = false;
    void togglePlayRef.current();
  }, [audioInfo.status, setWaiting]);

  const handleScrub = useCallback(
    (t) => {
      // 카운트 중에 위치를 바꾸면 카운트는 취소한다
      if (countdownTimerRef.current) stopCountdown();
      if (countInRef.current) {
        countInRef.current = null;
        setCountdown(null);
      }
      const next = Math.min(Math.max(0, t), endMs);
      if (playing) {
        const scrub = scrubRef.current;
        scrub.active = true;
        // 옮기는 동안은 음원을 멈춰 둔다 (소리도 안 나고, 시계도 새 위치에서 다시 잡는다)
        if (audioReady) audio.pause();
        for (const node of pendingClicksRef.current.splice(0)) {
          try {
            node.stop();
          } catch {
            // 이미 끝남
          }
        }
        window.clearTimeout(scrub.timer);
        scrub.timer = window.setTimeout(() => {
          // 손을 멈추면: 멈춤 → 재생과 똑같이 새 위치의 구간 템포·박을 찾아 메트로놈과 같이 다시 튼다
          scrub.active = false;
          setPlaying(false);
          void startPlayback(next);
        }, 180);
      }
      setTimeMs(next);
      if (audioReady) audio.currentTime = next / 1000;
      if (playing && !audioReady) clockRef.current = { ...clockRef.current, base: next, at: performance.now() };
    },
    [endMs, audioReady, audio, playing, stopCountdown, startPlayback],
  );

  const rewind = useCallback(() => handleScrub(0), [handleScrub]);

  /* 반복 구간: 지금 위치를 시작·끝으로 찍는다 */
  const setLoopPoint = useCallback(
    (which) => {
      const t = Math.round(clampedTime);
      setLoop((prev) => {
        let { start, end } = prev;
        if (which === "start") {
          start = t;
          if (end != null && end < t + MIN_LOOP_MS) end = null;
        } else {
          end = t;
          if (start != null && start > t - MIN_LOOP_MS) start = null;
          if (end < MIN_LOOP_MS) end = null;
        }
        const ready = start != null && end != null;
        const wasReady = prev.start != null && prev.end != null;
        // 두 점이 처음 다 찍히면 바로 반복을 켠다
        return { start, end, on: ready && (prev.on || !wasReady) };
      });
    },
    [clampedTime],
  );

  const changeRate = (value) => {
    const next = clampRate(value);
    setRate(next);
    writeChoice(RATE_STORAGE_KEY, next);
  };
  const changeCountdownSec = (value) => {
    setCountdownSec(value);
    writeChoice(COUNTDOWN_STORAGE_KEY, value);
  };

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
  const switchMode = (next) => {
    setSelectedIds(new Set());
    setSheet(null);
    setDancerMenu(null);
    setAddMenu(null);
    setPlayerMenuOpen(false);
    setShowNext(next !== "edit");
    setShowGhost(false);
    // 돌아갈 곳(back)은 주소를 바꿔도 이어 준다
    setSearchParams(next === "edit" ? { mode: "edit" } : {}, {
      replace: true,
      state: stateBack ? { back: stateBack } : null,
    });
  };

  const formationCount = doc?.formations.length ?? 0;
  const currentIndex = Math.min(view.index, Math.max(0, formationCount - 1));
  const currentFormation = doc?.formations[currentIndex];
  // 대형 메모: 대형마다 하나, 편집 권한자가 쓴다. 댓글: 볼 수 있는 사람은 누구나 (타임라인 점 표시용 개수)
  const commentCounts = useMemo(() => {
    const map = new Map();
    for (const f of doc?.formations ?? []) {
      const n = (f.note?.trim() ? 1 : 0) + (comments.byFormation.get(f.id)?.length ?? 0);
      if (n) map.set(f.id, n);
    }
    return map;
  }, [doc?.formations, comments.byFormation]);
  const currentNote = doc?.formations[currentIndex]?.note?.trim() ?? "";
  const hasMemo = commentCounts.has(currentFormation?.id);
  const commentIndex = commentFor ? (doc?.formations.findIndex((f) => f.id === commentFor.id) ?? -1) : -1;
  const openMemo = (e, drop = false) => {
    if (!currentFormation) return;
    const anchor = window.innerWidth >= 900 && window.innerHeight > 500 ? e.currentTarget.getBoundingClientRect() : null;
    setCommentFor({ id: currentFormation.id, anchor, drop });
  };
  const commentFormation = commentIndex >= 0 ? doc.formations[commentIndex] : null;
  const currentTimes = times[currentIndex];
  const previousFormation = currentIndex > 0 ? doc?.formations[currentIndex - 1] : null;
  const nextFormation = doc?.formations[currentIndex + 1] ?? null;
  // 이동 중이거나 재생 중에는 무대를 고칠 수 없다 (대형에 멈췄을 때만)
  // 앞으로 갈 동선: 대형에 멈춰 있으면 지금 → 다음 대형, 이동 중이면 출발 대형 → 도착 대형 (그 선을 따라 움직인다)
  const movingFrom = view.moving && !jump ? doc?.formations[view.fromIndex]?.positions ?? null : null;
  const nextPath = !showNext || jump
    ? { positions: null, from: null, curves: null }
    : movingFrom
      ? {
          positions: currentFormation?.positions ?? null,
          from: movingFrom,
          curves: currentFormation?.curves,
          // 지나간 앞부분은 지운다 (댄서가 있는 곳부터 도착 자리까지만)
          start: easeInOut(view.progress ?? 0),
        }
      : { positions: nextFormation?.positions ?? null, from: null, curves: nextFormation?.curves };
  const stageEditable = editMode && !view.moving && !playing && countdown == null && !jump;

  const timelinePositions = useMemo(() => {
    if (!doc || !currentFormation) return {};
    if (!view.moving) return currentFormation.positions;
    return interpolatePositions(
      doc.formations[view.fromIndex].positions,
      currentFormation.positions,
      view.progress,
      currentFormation.curves,
    );
  }, [doc, currentFormation, view.moving, view.fromIndex, view.progress]);
  // 카드를 눌러 건너뛸 때는 지금 보이던 자리에서 새 대형까지 스윽 움직인다
  const stagePositions = useMemo(
    () =>
      jump ? interpolatePositions(jump.from, timelinePositions, jumpProgress, jump.curves) : timelinePositions,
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
        // 바로 옆 대형으로 넘어갈 때는 휜 동선을 그대로 따라간다
        // (앞으로: 다음 대형의 곡선, 뒤로: 지금 대형의 곡선을 거꾸로 — 가운데 점이 같아 그대로 쓴다)
        const settled = !view.moving && !jump;
        const curves =
          settled && target === currentIndex + 1
            ? doc.formations[target].curves
            : settled && target === currentIndex - 1
              ? doc.formations[currentIndex].curves
              : null;
        setJump({ from: stagePositions, t0: performance.now(), curves });
        setJumpProgress(0);
      }
      goToFormation(target);
    },
    [doc, currentIndex, view.moving, jump, playing, stagePositions, goToFormation],
  );

  /**
   * 무대에서 사람을 고를 때. 멈춘 자리가 대형 사이(이동 중)면 고칠 수 없어 메뉴가 안 뜨므로
   * 도착 대형으로 옮겨 가서 바로 고칠 수 있게 한다.
   */
  /** 3D 보기에서 누른 사람 고르기 */
  const pick3d = (id, additive) => {
    // 여러 명 고르기를 켰거나 Shift · Ctrl 이면 더하기/빼기 (빈 곳을 눌러도 고른 건 그대로)
    const multi = additive || multiSelectMode;
    if (!id) {
      if (!multi) setSelectedIds(new Set());
      return;
    }
    setSelectedIds((prev) => {
      if (!multi) return new Set([id]);
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const handleStageSelection = (next) => {
    setSelectedIds(next);
    if (editMode && !playing && view.moving && next.size > 0) selectFormation(currentIndex);
  };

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

  /* 3D 설정: 고른 사람들 가운데에 원을 띄워 돌려서 방향(45° 단위), 작은 창에서 몸 높이.
   * 3D 보기에선 고르기만 하면 뜨고, 평면 무대에선 댄서 메뉴의 "3D 설정"으로 연다 (고른 사람이 바뀌면 닫힘) */
  const [poseKey, setPoseKey] = useState(null);
  const poseIds = [...visibleSelection];
  const selKey = [...poseIds].sort().join(",");
  const poseActive =
    editMode && canEdit && poseIds.length > 0 && !view.moving && !playing && !markMode && (view3d || poseKey === selKey);
  const poseDragRef = useRef(null);
  const openPose = (ids) => {
    setSelectedIds(new Set(ids));
    setPoseKey([...ids].sort().join(","));
  };
  const closePose = () => {
    setPoseKey(null);
    if (view3d) setSelectedIds(new Set());
  };
  const rotateFacing = (deg, phase) => {
    if (phase === "start") {
      poseDragRef.current = { before: doc };
      return;
    }
    const drag = poseDragRef.current;
    if (!drag) return;
    if (phase === "end") {
      poseDragRef.current = null;
      history.finishPreview(drag.before);
      return;
    }
    history.preview(setPose(drag.before, currentIndex, poseIds, { facing: deg }));
  };
  // 몸 높이 창: 고른 사람들 둘레 원 바로 아래에 뜬다 (무대 컴포넌트가 자리 잡음). 폰은 아래 메뉴에
  const facingPanel = poseActive ? (
    <div className="fm3dPose" role="dialog" aria-label="3D 설정">
      <div className="fm3dPose__head">
        <span className="fm3dPose__title">
          {poseIds.length === 1 ? doc.dancers.find((d) => d.id === poseIds[0])?.name : `${poseIds.length}명`}
        </span>
        <button type="button" className="fm3dPose__close" onClick={closePose} aria-label="3D 설정 닫기">
          <IoClose aria-hidden />
        </button>
      </div>
      <PoseControls
        level={sharedPose(currentFormation?.positions, poseIds).level}
        onLevel={(level) => commit(setPose(doc, currentIndex, poseIds, { level }))}
      />
      <p className="fm3dPose__hint">원을 돌려 방향 (8방향)</p>
    </div>
  ) : null;
  const facingRing = poseActive
    ? { ids: poseIds, facing: sharedPose(currentFormation?.positions, poseIds).facing, onRotate: rotateFacing }
    : null;

  // 고른 사람 메뉴를 보일 때
  const editSelShown = stageEditable && !markMode && visibleSelection.size >= 1 && !playing;
  // 고른 사람이 있을 때 무대 밖(재생 바 · 타임라인 · 아래 옵션 등)을 누르면 고르기를 푼다.
  // 무대 안은 무대가 직접 처리하고, 위쪽 막대 · 고른 사람 칸 · 떠 있는 창 · 메뉴는 그대로 둔다.
  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);
  useDismissOutside(selectedIds.size > 0, {
    root: ".fmEditor",
    keep: SELECTION_KEEP,
    onDismiss: clearSelection,
  });

  const commit = history.commit;

  /** 음원 연결 바꾸기. 올리기가 끝난 뒤에 불리기도 해서, 그사이 고친 최신 문서에 넣는다 */
  const changeAsset = (id) => {
    const latest = latestRef.current.doc;
    if (latest) commit({ ...latest, audioAssetId: id });
  };

  /* ───────── 박자 (BPM · 첫 박 · 메트로놈) ───────── */
  const changeMetronome = (on) => {
    setMetronome(on);
    writeChoice(METRONOME_STORAGE_KEY, on ? 1 : 0);
  };
  const changeBeatEnabled = (on) => {
    setBeatEnabled(on);
    writeChoice(BEAT_STORAGE_KEY, on ? 1 : 0);
    // 처음 켰는데 템포가 없으면 설정 창을 연다
    if (on && !doc?.bpm) setBeatModalOpen(true);
  };
  const changeVolume = (value) => {
    const next = Math.min(1, Math.max(0, Number(value) || 0));
    setVolume(next);
    writeChoice(VOLUME_STORAGE_KEY, next);
  };
  const changeClickVolume = (value) => {
    const next = Math.min(1, Math.max(0, Number(value) || 0));
    setClickVolume(next);
    writeChoice(CLICK_VOLUME_STORAGE_KEY, next);
  };
  const changeMusicOff = (on) => {
    setMusicOff(on);
    writeChoice(MUSIC_OFF_STORAGE_KEY, on ? 1 : 0);
  };
  /** 첫 박 맞추기: 지금 위치부터 바로 음악을 튼다 (카운트 없이) */
  const startTapPlayback = () => {
    if (playing) return;
    if (countdownTimerRef.current) stopCountdown();
    void startPlayback(clampedTime >= endMs - 50 ? 0 : clampedTime);
  };
  /** 첫 박 맞추기 '들어보기': 박자 카운트 · 메트로놈을 켜고 지금 위치부터 튼다 */
  const listenBeat = () => {
    ensureBeepCtx();
    if (!beatEnabled) {
      setBeatEnabled(true);
      writeChoice(BEAT_STORAGE_KEY, 1);
    }
    if (!metronome) changeMetronome(true);
    startTapPlayback();
  };
  const stopTapPlayback = () => {
    if (!playing) return;
    cancelScrub();
    audio?.pause();
    setPlaying(false);
  };
  // 재생이 끝나거나 멈추면 박자 카운트도 끝
  useEffect(() => {
    if (playing || !countInRef.current) return;
    countInRef.current = null;
    setCountdown(null);
  }, [playing]);
  /* 템포 구간 편집. i: 구간 번호 (0 = 곡 처음 doc.bpm · beatOffsetMs, 1~ = tempoChanges[i-1])
   * 구간마다 BPM · 1박(곡 전체 기준 ms)이 따로 있다. 한 구간을 고쳐도 다른 구간 박은 그대로 */
  const tempoChanges = doc?.tempoChanges ?? [];
  const beatMessage = (message) => setBeatTask((task) => ({ ...task, message }));
  /** 구간 i 경계를 atMs 에 둘 수 있나 (곡 처음·앞뒤 경계와 TEMPO_GAP_MS 이상) */
  const sectionFits = (i, atMs) => {
    const prev = i === 1 ? 0 : tempoChanges[i - 2]?.atMs;
    const next = tempoChanges[i]?.atMs ?? Infinity;
    return atMs - prev >= TEMPO_GAP_MS && next - atMs >= TEMPO_GAP_MS && atMs < endMs;
  };
  const setSection = (i, patch) =>
    commit({ ...doc, tempoChanges: tempoChanges.map((c, k) => (k === i - 1 ? { ...c, ...patch } : c)) });
  const changeBpm = (value, i = 0) => {
    if (!canEdit || !doc) return;
    const bpm = cleanBpm(value);
    if (value !== "" && value != null && bpm == null) {
      beatMessage("BPM은 30~300 사이로 넣어 주세요.");
      return;
    }
    beatMessage("");
    if (i === 0) {
      // 처음 템포를 지우면 구간도 의미가 없다
      if (bpm !== doc.bpm) commit({ ...doc, bpm, ...(bpm ? {} : { tempoChanges: [] }) });
      return;
    }
    const c = tempoChanges[i - 1];
    if (!bpm) removeSection(i);
    else if (c && bpm !== c.bpm) setSection(i, { bpm, offsetMs: sectionBarOffset(c.offsetMs ?? c.atMs, c.atMs, bpm) });
  };
  /** 구간 i 의 1박 자리 (그 구간만. 구간 시작 뒤 첫 8카운트 안으로 정리) */
  const setSectionOne = (i, offsetMs) => {
    const c = tempoChanges[i - 1];
    if (c) setSection(i, { offsetMs: sectionBarOffset(offsetMs, c.atMs, c.bpm) });
  };
  /** 지금 재생 위치를 구간 i 의 1박으로 (다른 구간은 그대로) */
  const markBeatOne = (i = 0) => {
    if (!canEdit || !doc?.bpm) return;
    beatMessage("");
    // 처음 구간: 그 앞 박들도 살리도록 맨 앞 8카운트로 당겨 둔다
    if (i === 0) commit({ ...doc, beatOffsetMs: earliestBarOffset(clampedTime, doc.bpm) });
    else setSectionOne(i, clampedTime);
  };
  /** 구간 i 의 박만 deltaMs 만큼 */
  const nudgeBeat = (deltaMs, i = 0) => {
    if (!canEdit || !doc?.bpm) return;
    if (i === 0) {
      commit({ ...doc, beatOffsetMs: earliestBarOffset((doc.beatOffsetMs ?? 0) + deltaMs, doc.bpm) });
      return;
    }
    const c = tempoChanges[i - 1];
    if (c) setSectionOne(i, (c.offsetMs ?? c.atMs) + deltaMs);
  };
  /** 구간 i(1~) 시작(경계)을 atMs 로. 그 구간 1박은 곡 위 같은 자리에 둔다 */
  const moveSection = (i, atMs) => {
    if (!canEdit || !doc || i < 1) return;
    const at = Math.round(atMs);
    if (!sectionFits(i, at)) {
      beatMessage("곡 처음·앞뒤 구간과 0.5초 넘게 떨어진 시각으로 넣어 주세요.");
      return;
    }
    beatMessage("");
    const c = tempoChanges[i - 1];
    setSection(i, { atMs: at, offsetMs: sectionBarOffset(c.offsetMs ?? c.atMs, at, c.bpm) });
  };
  /** 재생바 위치에서 구간을 나눈다. 처음엔 앞 구간 박을 이어받고(나누기만 해서는 안 틀어짐), 그 뒤로는 따로 고친다 */
  const addSection = () => {
    if (!canEdit || !doc?.bpm || !beatGrid) return null;
    const atMs = Math.round(clampedTime);
    const bounds = [0, ...tempoChanges.map((c) => c.atMs)];
    if (atMs >= endMs || bounds.some((b) => Math.abs(b - atMs) < TEMPO_GAP_MS)) {
      beatMessage("곡 처음·다른 구간과 0.5초 넘게 떨어진 곳에서 나눌 수 있어요. 재생 위치를 옮겨 주세요.");
      return null;
    }
    const sec = beatGrid[gridSectionAt(atMs, beatGrid)];
    const next = [...tempoChanges, { atMs, bpm: sec.bpm, offsetMs: sectionBarOffset(sec.offset, atMs, sec.bpm) }].sort(
      (a, b) => a.atMs - b.atMs,
    );
    beatMessage("");
    commit({ ...doc, tempoChanges: next });
    return next.findIndex((c) => c.atMs === atMs) + 1;
  };
  function removeSection(i) {
    if (!canEdit || !doc || i < 1) return;
    commit({ ...doc, tempoChanges: tempoChanges.filter((_, k) => k !== i - 1) });
  }
  /** 구간 i 의 템포 분석. 0 은 BPM · 첫 박, 1~ 은 BPM 만 (구간 1박은 사용자가 정한 자리) */
  const analyzeBeat = async (i = 0) => {
    const assetId = doc?.audioAssetId;
    if (!canEdit || !assetId || beatTask.analyzing) return;
    const changes = doc.tempoChanges ?? [];
    const fromMs = i === 0 ? 0 : (changes[i - 1]?.atMs ?? 0);
    const toMs = changes[i]?.atMs ?? Infinity;
    setBeatTask({ analyzing: true, message: "" });
    try {
      const result = await detectBeat(await audioInfo.getSource(), { fromMs, toMs });
      if (!result) throw new Error("no beat");
      // 분석하는 몇 초 사이 문서가 바뀌었을 수 있어 최신 문서에 넣는다
      const latest = latestRef.current.doc;
      if (!latest || latest.audioAssetId !== assetId) {
        setBeatTask({ analyzing: false, message: "" });
        return;
      }
      if (i > 0) {
        const list = latest.tempoChanges ?? [];
        if (!list[i - 1] || list[i - 1].atMs !== fromMs) {
          setBeatTask({ analyzing: false, message: "" });
          return;
        }
        const offsetMs = sectionBarOffset(result.offsetMs, fromMs, result.bpm);
        commit({ ...latest, tempoChanges: list.map((c, k) => (k === i - 1 ? { ...c, bpm: result.bpm, offsetMs } : c)) });
        setBeatTask({
          analyzing: false,
          message: `이 구간을 ${result.bpm} BPM으로 잡았어요. 2배·절반으로 느껴지면 ×2 · ÷2, 1박은 − + 로 맞춰 주세요.`,
        });
        return;
      }
      commit({ ...latest, bpm: result.bpm, beatOffsetMs: earliestBarOffset(result.offsetMs, result.bpm) });
      setBeatTask({
        analyzing: false,
        message: `${result.bpm} BPM으로 잡았어요. 박이 2배·절반으로 느껴지면 ×2 · ÷2, 첫 박은 − + 로 맞춰 주세요.`,
      });
    } catch {
      // 기다리는 사이 음원이 바뀌었으면 알릴 것이 없다
      const changed = latestRef.current.doc?.audioAssetId !== assetId;
      setBeatTask({ analyzing: false, message: changed ? "" : "음원을 분석하지 못했어요. BPM을 직접 넣어 주세요." });
    }
  };
  // 무대 위 카운트 표시: 첫 박 이후에만
  // 곡 시작 뒤면 첫 8카운트 앞 박도 센다 (그때는 몇 번째 8인지 없이 박 번호만)
  // 재생바 위 템포 구간 마커 (구간이 2개 이상일 때)
  const tempoMarks = beatEnabled && doc?.bpm && tempoChanges.length ? tempoChanges : null;
  // 재생 위치 구간의 템포 (화면 표시용)
  const bpmNow = beatGrid ? beatGrid[gridSectionAt(clampedTime, beatGrid)].bpm : (doc?.bpm ?? null);
  const beatIndexNow = beatEnabled && beatGrid ? gridIndexAt(clampedTime, beatGrid) : null;
  const beatNowRaw = beatIndexNow != null && gridTime(beatIndexNow, beatGrid) >= 0 ? gridCount(beatIndexNow, beatGrid) : null;
  const beatNow = beatNowRaw && beatNowRaw.eight < 1 ? { ...beatNowRaw, eight: null } : beatNowRaw;
  // 1박 깜빡임: 재생 중 1박 동안만
  const beatFlash = flashOne && playing && beatNow?.beat === 1;
  const beatProps = doc
    ? {
        enabled: beatEnabled,
        onEnabled: changeBeatEnabled,
        countInBeats,
        onCountInBeats: (on) => {
          setCountInBeats(on);
          writeChoice(COUNT_IN_BEATS_STORAGE_KEY, on ? 1 : 0);
        },
        onOpen: () => setBeatModalOpen(true),
        clickVolume,
        onClickVolume: changeClickVolume,
        bpm: doc.bpm ?? null,
        offsetMs: doc.beatOffsetMs ?? 0,
        canEdit,
        metronome,
        onMetronome: changeMetronome,
        onBpm: changeBpm,
        onMarkOne: markBeatOne,
        onNudge: nudgeBeat,
        grid: beatGrid,
        bpmNow,
        // 음원이 메트로놈과 같은 시계로 나오는 중인가 (1배속 + 다 풀었을 때)
        synced: audioReady && audioInfo.synced && rate === 1,
        rateOff: rate !== 1,
        durationMs: endMs,
        sections: doc.bpm
          ? [
              { startMs: 0, bpm: doc.bpm, offsetMs: doc.beatOffsetMs ?? 0 },
              ...tempoChanges.map((c) => ({ startMs: c.atMs, bpm: c.bpm, offsetMs: c.offsetMs ?? c.atMs })),
            ]
          : [],
        onAddSection: addSection,
        onMoveSection: moveSection,
        onRemoveSection: removeSection,
        onTapStop: stopTapPlayback,
        assetId: doc.audioAssetId ?? null,
        getSource: audioInfo.getSource,
        timeMs: clampedTime,
        onSeek: handleScrub,
        onListen: listenBeat,
        display: beatDisplayMode,
        onDisplay: (value) => {
          setBeatDisplayMode(value);
          try {
            window.localStorage.setItem(BEAT_DISPLAY_STORAGE_KEY, value);
          } catch {
            // 이번 화면에서만
          }
        },
        flashOne,
        onFlashOne: (on) => {
          setFlashOne(on);
          writeChoice(FLASH_ONE_STORAGE_KEY, on ? 1 : 0);
        },
        playing,
        musicOff,
        onMusicOff: changeMusicOff,
        onAnalyze: (i) => void analyzeBeat(i),
        analyzing: beatTask.analyzing,
        canAnalyze: Boolean(doc.audioAssetId) && audioInfo.status !== "error",
        message: beatTask.message,
        now: beatNow,
      }
    : null;
  // 무대 오른쪽 위: 박자 카운트 버튼(켜짐 상태 표시) + 켜져 있으면 지금 카운트
  const beatDisplay = doc ? (
    <BeatDock
      variant={beatDisplayMode}
      now={beatNow}
      enabled={beatEnabled}
      bpm={bpmNow}
      marked={beatEnabled && (metronome || musicOff)}
      onOpen={() => setBeatModalOpen(true)}
    />
  ) : null;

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
        const s = snapPoint({ x: grabbed.x + dx, y: grabbed.y + dy }, stage);
        moveX = s.x - grabbed.x;
        moveY = s.y - grabbed.y;
      }
      // 무리 전체가 무대 밖으로 나가지 않게 이동량을 줄인다
      const starts = ids.map((id) => drag.start[id]).filter(Boolean);
      const minX = Math.min(...starts.map((p) => p.x));
      const maxX = Math.max(...starts.map((p) => p.x));
      const minY = Math.min(...starts.map((p) => p.y));
      const maxY = Math.max(...starts.map((p) => p.y));
      const b = stageShape(stage).bounds;
      moveX = Math.min(b.x1 - maxX, Math.max(b.x0 - minX, moveX));
      moveY = Math.min(b.y1 - maxY, Math.max(b.y0 - minY, moveY));
      const moves = {};
      for (const id of ids) {
        const p = drag.start[id];
        // 무대 아래·돌출 무대처럼 네모가 아닌 곳은 각자 가장 가까운 바닥으로
        if (p) moves[id] = clampToStage({ x: p.x + moveX, y: p.y + moveY }, stage);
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
  // 3D 보기에서 사람 끌기 (2D 와 같은 처리)
  const dancerDrag3d = useMemo(
    () => ({ onStart: handleDragStart, onMove: handleDrag, onEnd: handleDragEnd }),
    [handleDragStart, handleDrag, handleDragEnd],
  );

  /* 동선 휘기: which "prev" = 앞 대형 → 지금, "next" = 지금 → 다음 대형 */
  const curveDragRef = useRef(null);
  const curveIndexOf = useCallback(
    (which) => (which === "next" ? currentIndex + 1 : currentIndex),
    [currentIndex],
  );
  const handleCurveStart = useCallback(() => {
    curveDragRef.current = { before: doc };
    setDragging(true);
  }, [doc]);
  const handleCurve = useCallback(
    (which, dancerId, bend) => {
      const drag = curveDragRef.current;
      if (!drag) return;
      history.preview(setCurve(drag.before, curveIndexOf(which), dancerId, bend));
    },
    [history, curveIndexOf],
  );
  const handleCurveEnd = useCallback(() => {
    const drag = curveDragRef.current;
    curveDragRef.current = null;
    setDragging(false);
    if (drag) history.finishPreview(drag.before);
  }, [history]);
  const handleCurveReset = useCallback(
    (which, dancerId) => commit(setCurve(doc, curveIndexOf(which), dancerId, null)),
    [commit, doc, curveIndexOf],
  );
  const handleCurveSplit = useCallback(
    (which, dancerId) => commit(splitCurve(doc, curveIndexOf(which), dancerId)),
    [commit, doc, curveIndexOf],
  );
  const curve3d = useMemo(
    () => ({ onStart: handleCurveStart, onMove: handleCurve, onEnd: handleCurveEnd, onReset: handleCurveReset, onSplit: handleCurveSplit }),
    [handleCurveStart, handleCurve, handleCurveEnd, handleCurveReset, handleCurveSplit],
  );

  /** 고른 사람들 간격 좁히기·넓히기 */
  const changeSpacing = useCallback(
    (factor) => {
      if (!stageEditable || visibleSelection.size < 2) return;
      const next = scaleSpacing(doc, currentIndex, [...visibleSelection], factor);
      if (next !== doc) commit(next);
    },
    [stageEditable, visibleSelection, doc, currentIndex, commit],
  );

  /** 고른 사람들 위치 복사 → 다른 대형에서 같은 사람들에게 붙여넣기 */
  const copyPositions = useCallback(() => {
    if (visibleSelection.size === 0) return;
    const positions = doc.formations[currentIndex].positions;
    const copied = Object.fromEntries(
      [...visibleSelection].filter((id) => positions[id]).map((id) => [id, { ...positions[id] }]),
    );
    if (Object.keys(copied).length > 0) setPosClipboard(copied);
  }, [doc, currentIndex, visibleSelection]);
  const pastePositions = useCallback(() => {
    if (!stageEditable || !posClipboard) return;
    const alive = new Set(doc.dancers.map((d) => d.id));
    const moves = Object.fromEntries(Object.entries(posClipboard).filter(([id]) => alive.has(id)));
    if (Object.keys(moves).length === 0) return;
    animateNext();
    commit(setPositions(doc, currentIndex, moves));
    setSelectedIds(new Set(Object.keys(moves)));
  }, [stageEditable, posClipboard, doc, currentIndex, commit, animateNext]);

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
      if (!editMode || ids.length === 0) return;
      const names = doc.dancers.filter((d) => ids.includes(d.id)).map((d) => d.name);
      const label = names.length === 1 ? `${names[0]}님을` : `${names.length}명을`;
      const ok = await modal(`${label} 인원에서 뺄까요?\n모든 대형에서 빠져요. (되돌리기 가능)`, "confirm");
      if (!ok) return;
      commit(removeDancers(doc, ids));
      setSelectedIds(new Set());
    },
    [editMode, doc, modal, commit],
  );

  const duplicateAt = useCallback(
    (index, renameTo) => {
      if (!editMode || formationCount >= MAX_FORMATIONS) return;
      const base = renameTo != null ? renameFormation(doc, index, renameTo) : doc;
      const next = duplicateFormation(base, index);
      commit(next);
      goToFormation(index + 1, next);
    },
    [editMode, formationCount, doc, commit, goToFormation],
  );

  const marks = doc?.stage?.marks ?? [];
  const selectedMark = markMode ? marks.find((m) => m.id === selectedMarkId) ?? null : null;
  const handleMarkAdd = useCallback(
    (point) => {
      if (!editMode) return;
      if (selectedMarkId) {
        setSelectedMarkId(null);
        return;
      }
      const p = snap ? snapPoint(point, doc.stage) : point;
      const { doc: next } = addMark(doc, p, markTool.shape, markTool.color);
      if (next !== doc) commit(next);
    },
    [editMode, selectedMarkId, snap, doc, markTool, commit],
  );
  const handleMarkMove = useCallback(
    (id, point, phase) => {
      if (phase === "start") {
        markDragRef.current = { before: doc };
        return;
      }
      const drag = markDragRef.current;
      if (!drag) return;
      if (phase === "end") {
        markDragRef.current = null;
        history.finishPreview(drag.before);
        return;
      }
      const p = snap ? snapPoint(point, drag.before.stage) : point;
      history.preview(updateMark(drag.before, id, { x: p.x, y: p.y }));
    },
    [doc, snap, history],
  );
  const changeMarkTool = useCallback(
    (patch) => {
      setMarkTool((t) => ({ ...t, ...patch }));
      if (selectedMarkId) commit(updateMark(doc, selectedMarkId, patch));
    },
    [selectedMarkId, doc, commit],
  );
  const startMarking = useCallback(() => {
    setSheet(null);
    setSelectedIds(new Set());
    setSelectedMarkId(null);
    setMarkMode(true);
    setView3d(false); // 마킹은 평면 무대에서
  }, []);
  const stopMarking = useCallback(() => {
    setMarkMode(false);
    setSelectedMarkId(null);
  }, []);

  /** 프리셋 창에서 고른 자리로 새 대형을 맨 뒤에 넣는다 */
  const addPreset = useCallback(
    (positions) => {
      if (!editMode || formationCount >= MAX_FORMATIONS || doc.dancers.length === 0) return;
      const last = doc.formations[formationCount - 1];
      const next = insertFormation(doc, formationCount - 1, positions, last.holdMs);
      commit(next);
      goToFormation(formationCount, next);
    },
    [editMode, formationCount, doc, commit, goToFormation],
  );

  const deleteAt = useCallback(
    async (index) => {
      if (!editMode || formationCount <= 1) return;
      const ok = await modal(`${formationLabel(doc.formations[index], index)}을(를) 지울까요?`, "confirm");
      if (!ok) return;
      const next = removeFormation(doc, index);
      commit(next);
      goToFormation(Math.max(0, index - 1), next);
    },
    [editMode, formationCount, modal, doc, commit, goToFormation],
  );

  const reorder = useCallback(
    (from, to) => {
      if (!editMode || to < 0 || to >= formationCount || from === to) return;
      const next = moveFormation(doc, from, to);
      commit(next);
      goToFormation(to, next);
    },
    [editMode, formationCount, doc, commit, goToFormation],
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
  useEditorShortcuts({
    doc,
    editMode,
    history,
    commit,
    selection: visibleSelection,
    stageEditable,
    hasClipboard: Boolean(posClipboard),
    flipped,
    markMode,
    selectedMarkId,
    stageFocus,
    currentIndex,
    moving: view.moving,
    setSelectedIds,
    setSelectedMarkId,
    setMarkMode,
    setStageFocus,
    togglePlay,
    changeSpacing,
    rewind,
    copyPositions,
    pastePositions,
    removeSelected,
    nudgeSelection,
    selectFormation,
  });

  /* ───────── 화면 ───────── */
  if (loadState === "error") {
    return (
      <div className="fmEditor fmEditor--message">
        <p>{loadError}</p>
        <button type="button" className="fmBtn" onClick={() => nav(backTo)}>
          돌아가기
        </button>
      </div>
    );
  }

  if (loadState === "loading" || !doc) {
    return (
      <FormationLoading edit={mode === "edit"} />
    );
  }


  /* 무대 전체 보기: 대형 이름(위) · 재생 조절(아래)을 무대 위에 띄운다 */
  // 다음 대형으로 움직이기 시작할 때까지 남은 시간 (초, 올림). 이동 중이거나 마지막 대형이면 없음
  const secondsToNext =
    stageFocus && !view.moving && currentIndex < formationCount - 1 && times[currentIndex]
      ? Math.max(0, Math.ceil((times[currentIndex].end - clampedTime) / 1000))
      : null;
  const focusOverlay = stageFocus ? (
    <FocusOverlay
      index={currentIndex}
      count={formationCount}
      label={formationLabel(currentFormation, currentIndex)}
      note={currentNote}
      moving={view.moving}
      secondsToNext={secondsToNext}
      playing={playing}
      counting={countdown != null}
      waiting={waiting}
      timeMs={clampedTime}
      endMs={endMs}
      onPrev={() => selectFormation(currentIndex - 1)}
      onNext={() => selectFormation(view.moving ? currentIndex : currentIndex + 1)}
      onTogglePlay={() => void togglePlay()}
      onScrub={handleScrub}
    />
  ) : null;

  /* ───────── 재생 모드: 무대를 크게, 재생 설정은 펼쳐 두고 ───────── */
  if (!editMode) {
    // 재생 줄 빠른 버튼: 구간 반복 · 시작 카운트 설정 창을 바로 연다
    const loopReady = loop.start != null && loop.end != null;
    const loopOn = loop.on && loopReady;
    const countUnit = beatProps?.enabled && beatProps?.bpm && beatProps?.countInBeats ? "박" : "초";
    const countShown = countUnit === "초" && countdownSec === COUNT_5678 ? 4 : countdownSec;
    const openQuick = (e, kind) => {
      const anchor = window.innerWidth >= 900 && window.innerHeight > 500 ? e.currentTarget.getBoundingClientRect() : null;
      setQuickSheet({ kind, anchor });
    };
    const quickSheetEl = quickSheet ? (
      <OptionSheet
        title="시작 카운트"
        anchor={quickSheet.anchor}
        onClose={() => setQuickSheet(null)}
      >
        <PlaybackSettings
          only={quickSheet.kind}
          rate={rate}
          onRate={changeRate}
          loop={loop}
          onLoopPoint={setLoopPoint}
          onLoopToggle={(on) => setLoop((prev) => ({ ...prev, on }))}
          onLoopClear={() => setLoop(EMPTY_LOOP)}
          countdownSec={countdownSec}
          onCountdownSec={changeCountdownSec}
          beat={beatProps}
        />
      </OptionSheet>
    ) : null;
    // 이동 중에도 도착할 대형 이름을 바로 보여주고, 이동 중인 건 옆에 작은 표시로
    const nowLabel = formationLabel(currentFormation, currentIndex);
    // 설정 카드: 모바일은 아래에서 올라오는 시트, PC 는 오른쪽 패널에 펼쳐 둔다
    const playerCards = (
      <>
        <OptionCard title="보기 옵션">
          <OptionTiles>
            <OptionTile
              icon={IoLayersOutline}
              label="이전 대형"
              active={showGhost}
              pressed={showGhost}
              onClick={() => setShowGhost((v) => !v)}
            />
            <OptionTile
              icon={IoArrowForwardCircleOutline}
              label="다음 대형"
              active={showNext}
              pressed={showNext}
              onClick={() => setShowNext((v) => !v)}
            />
            <OptionTile
              icon={IoSyncOutline}
              label="앞뒤 회전"
              active={flipped}
              pressed={flipped}
              onClick={toggleFlipped}
            />
            <OptionTile
              icon={IoSwapHorizontalOutline}
              label="좌우 반전"
              active={mirrored}
              pressed={mirrored}
              onClick={toggleMirrored}
            />
            <OptionTile
              icon={IoCubeOutline}
              label="3D 보기"
              active={view3d}
              pressed={view3d}
              onClick={() => setView3d((v) => !v)}
            />
          </OptionTiles>
        </OptionCard>
        <PlaybackSettings
          rate={rate}
          onRate={changeRate}
          loop={loop}
          onLoopPoint={setLoopPoint}
          onLoopToggle={(on) => setLoop((prev) => ({ ...prev, on }))}
          onLoopClear={() => setLoop(EMPTY_LOOP)}
          countdownSec={countdownSec}
          onCountdownSec={changeCountdownSec}
          beat={beatProps}
        />
        <OptionCard title="더 보기">
            <OptionTiles>
              <OptionTile
                icon={IoShareOutline}
                label="내보내기"
                onClick={() => {
                  setPlayerMenuOpen(false);
                  setExportOpen(true);
                }}
              />
              {doc.audioAssetId ? (
                <OptionTile
                  icon={IoDownloadOutline}
                  label="음원 받기"
                  onClick={() => void handleDownloadAudio(doc.audioAssetId)}
                />
              ) : null}
            </OptionTiles>
          </OptionCard>
        {canEdit ? (
          <button type="button" className="fmOptEdit" onClick={() => switchMode("edit")}>
            <IoCreateOutline aria-hidden /> 편집 모드로
          </button>
        ) : null}
      </>
    );
    return (
      <div className={`fmEditor fmPlayer${stageFocus ? " fmEditor--focus" : ""}`}>
        {quickSheetEl}
        {beatModalOpen && beatProps ? <BeatModal beat={beatProps} onClose={closeBeatModal} /> : null}
        {commentFormation ? (
          <FormationNote
            key={commentFormation.id}
            formation={commentFormation}
            index={commentIndex}
            canEdit={canEdit}
            comments={comments}
            onSave={(text) => commit(setNote(doc, commentIndex, text))}
            anchor={commentFor?.anchor ?? null}
            drop={Boolean(commentFor?.drop)}
            onClose={() => setCommentFor(null)}
          />
        ) : null}
        {exportOpen ? <ExportSheet
          doc={doc}
          modal={modal}
          anchor={exportOpen === true ? null : exportOpen}
          flipped={flipped}
          onClose={() => setExportOpen(false)}
        /> : null}
        <header className="fmBar">
          <button type="button" className="fmIconBtn" onClick={() => void goBack()} aria-label="대형 목록으로">
            <IoArrowBack aria-hidden />
          </button>
          <h1 className="fmBar__title fmBar__title--static">{doc.title}</h1>
          <span className="fmPlayer__badge">
            <IoPlay aria-hidden />
            재생 모드
          </span>
          <div className="fmPlayer__menuWrap">
            <button
              type="button"
              className="fmIconBtn"
              onClick={() => setPlayerMenuOpen((v) => !v)}
              aria-expanded={playerMenuOpen}
              aria-label="설정"
              title="설정"
            >
              <IoOptionsOutline aria-hidden />
            </button>
            {playerMenuOpen ? (
              <OptionSheet title="설정" onClose={closePlayerMenu}>
                {playerCards}
              </OptionSheet>
            ) : null}
          </div>
        </header>

        <main className="fmPlayer__main">
          <div className={`fmStageWrap fmPlayer__stage${beatFlash ? " fmStageWrap--one" : ""}`}>
            {view3d ? (
              <Formation3DBoundary>
                <Formation3D
                  stage={doc.stage}
                  dancers={doc.dancers}
                  positions={stagePositions}
                  selectedIds={visibleSelection}
                  onSelect={pick3d}
                  previousPositions={
                    showGhost ? (jump ? jump.from : !view.moving && previousFormation ? previousFormation.positions : null) : null
                  }
                  prevCurves={jump ? null : currentFormation?.curves}
                  nextPositions={nextPath.positions}
                  nextFrom={nextPath.from}
                  nextCurves={nextPath.curves}
                  facingRing={facingRing}
                  facingPanel={selDocked ? null : facingPanel}
                />
              </Formation3DBoundary>
            ) : (
              <FormationStage
                focused={stageFocus}
                onToggleFocus={toggleStageFocus}
                marks={marks}
                stage={doc.stage}
                dancers={doc.dancers}
                positions={stagePositions}
                previousPositions={
                  jump ? jump.from : !view.moving && previousFormation ? previousFormation.positions : null
                }
                showGhost={showGhost}
                prevCurves={jump ? null : currentFormation?.curves}
                nextCurves={nextPath.curves}
                nextPositions={nextPath.positions}
                nextFrom={nextPath.from}
                nextStart={nextPath.start}
                flipped={flipped}
                mirrored={mirrored}
                selectedIds={visibleSelection}
                canEdit={false}
                multiSelectMode={false}
                onSelectionChange={setSelectedIds}
                onDragStart={() => {}}
                onDrag={() => {}}
                onDragEnd={() => {}}
              />
            )}
            {/* 지금 대형 이름: 무대 왼쪽 아래에 겹쳐서 (칸을 따로 차지하지 않게) */}
            {!stageFocus ? (
              <div className={`fmPlayer__name${view.moving ? " fmPlayer__name--moving" : ""}`} aria-live="polite">
                <span className="fmPlayer__nameIdx">
                  {currentIndex + 1}
                  <small> / {formationCount}</small>
                </span>
                <strong key={nowLabel} className="fmPlayer__nameText">{nowLabel}</strong>
                {view.moving ? <span className="fmMovingTag">이동 중</span> : null}
                <button
                  type="button"
                  className="fmPlayer__memo fmCmtBtn"
                  onClick={(e) => openMemo(e)}
                  aria-label={hasMemo ? "메모 · 댓글 있음" : "메모 · 댓글"}
                  title="메모 · 댓글"
                >
                  <IoChatbubbleOutline aria-hidden />
                  {hasMemo ? <span className="fmCmtBtn__dot" aria-hidden="true" /> : null}
                </button>
              </div>
            ) : null}
            {/* 지금 대형 메모: 재생 중에도 무대 위에 띄워 둔다 */}
            {currentNote && !stageFocus ? (
              <p key={currentFormation?.id} className="fmStageNote" aria-live="polite">
                {currentNote}
              </p>
            ) : null}
            {focusOverlay}
            {beatDisplay}
            {countdown != null ? (
              <div className="fmCountdown" role="status" aria-live="assertive">
                <span key={countdown} className="fmCountdown__num">
                  {countdown}
                </span>
              </div>
            ) : null}
          </div>

          {toDock(
            <div className={`fmTlDock${tlDown ? " fmTlDock--down" : ""}`}>
              {tlHandle}
              <FormationTimeline
                doc={doc}
                timeMs={clampedTime}
                durationMs={endMs}
                loop={loop}
                activeIndex={currentIndex}
                canEdit={false}
                maxReached
                onScrub={scrubByUser}
                onSelect={selectFormation}
                onReorder={() => {}}
                onDuplicate={() => {}}
                onDelete={() => {}}
                onRename={() => {}}
                onAdd={() => {}}
                onHoldPreviewStart={() => {}}
                onHoldPreview={() => {}}
                onHoldPreviewEnd={() => {}}
                tempoMarks={tempoMarks}
                beatGrid={beatGrid}
                commentCounts={commentCounts}
              />
            </div>,
          )}

          {toDock(
            <div className="fmPlayer__transport">
              <span className="fmPlayer__time">{formatTime(clampedTime)}</span>
              <div className="fmPlayer__buttons">
                <RateQuick rate={rate} onRate={changeRate} />
                <LoopQuick
                  loop={loop}
                  onLoopPoint={setLoopPoint}
                  onLoopToggle={(on) => setLoop((prev) => ({ ...prev, on }))}
                  onLoopClear={() => setLoop(EMPTY_LOOP)}
                />
                <button
                  type="button"
                  className="fmPlayer__side"
                  onClick={rewind}
                  disabled={clampedTime <= 0 && !playing && countdown == null}
                  aria-label="처음으로"
                  title="처음으로 (Home)"
                >
                  <IoPlaySkipBack aria-hidden />
                </button>
                <button
                  type="button"
                  className={`fmPlayer__play${countdown != null ? " fmPlayer__play--counting" : ""}${waiting ? " fmPlay--waiting" : ""}`}
                  onClick={() => void togglePlay()}
                  aria-label={playing ? "일시정지" : countdown != null ? "카운트 취소" : "재생"}
                  title="재생 · 일시정지 (Space)"
                >
                  {playing || countdown != null ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
                </button>
                <VolumeControl volume={volume} onVolume={changeVolume} className="fmPlayer__side" />
                <button
                  type="button"
                  className={`fmPlayer__quick${countShown > 0 ? " fmPlayer__quick--on" : ""}`}
                  onClick={(e) => openQuick(e, "count")}
                  aria-label={`시작 카운트 설정 (${countInLabel(countShown, countUnit)})`}
                  title="시작 카운트"
                >
                  <IoStopwatchOutline aria-hidden />
                  {countShown > 0 ? <span className="fmPlayer__quickText">{countInLabel(countShown, countUnit)}</span> : null}
                </button>
              </div>
              <span className="fmPlayer__time fmPlayer__time--end">{formatTime(endMs)}</span>
            </div>,
          )}
          {audioInfo.status === "error" ? (
            <p className="fmPlayer__audioNote">음원을 불러오지 못해 대형만 재생해요.</p>
          ) : !doc.audioAssetId ? (
            <p className="fmPlayer__audioNote">연결된 음원이 없어 대형만 재생해요.</p>
          ) : null}

          <section className="fmPlayer__settings" aria-label="설정">
            {playerCards}
          </section>
        </main>
        <div className="fmAudioDock" ref={setAudioSlot} />
      </div>
    );
  }

  // 재생바: 모바일은 화면 맨 아래에 붙인다
  const audioBar = (
        <AudioBar
          quick={!narrow}
          choreoId={choreoId}
          canEdit={editMode}
          assetId={doc.audioAssetId}
          audioStatus={audioInfo.status}
          playing={playing}
          counting={countdown != null}
          waiting={waiting}
          onTogglePlay={() => void togglePlay()}
          onRewind={rewind}
          timeMs={clampedTime}
          durationMs={endMs}
          onChangeAsset={changeAsset}
          onAssetDeleted={(id) => {
            if (latestRef.current.doc?.audioAssetId === id) changeAsset(null);
          }}
          rate={rate}
          onRate={changeRate}
          loop={loop}
          onLoopPoint={setLoopPoint}
          onLoopToggle={(on) => setLoop((prev) => ({ ...prev, on }))}
          onLoopClear={() => setLoop(EMPTY_LOOP)}
          countdownSec={countdownSec}
          onCountdownSec={changeCountdownSec}
          beat={beatProps}
          volume={volume}
          onVolume={changeVolume}
          onDownload={(id) => void handleDownloadAudio(id)}
        />
  );
  const selectionBar = editSelShown ? (
    <SelectionBar
      doc={doc}
      index={currentIndex}
      ids={[...visibleSelection]}
      canPaste={Boolean(posClipboard)}
      onCopy={copyPositions}
      onPaste={pastePositions}
      onOpenDancer={(rect) =>
        setDancerMenu({ ids: [...visibleSelection], x: rect.left + rect.width / 2, y: rect.top })
      }
      onPreview={history.preview}
      onFinish={history.finishPreview}
      onCommit={commit}
      onAnimate={animateNext}
      onTemplate={() => setTemplateIds([...visibleSelection])}
    />
  ) : null;

  return (
    <div className={`fmEditor${stageFocus ? " fmEditor--focus" : ""}${selDocked && editSelShown ? " fmEditor--selDocked" : ""}`}>
      {beatModalOpen && beatProps ? <BeatModal beat={beatProps} onClose={closeBeatModal} /> : null}
      <header className="fmBar">
        <button type="button" className="fmIconBtn" onClick={() => void goBack()} aria-label="대형 목록으로">
          <IoArrowBack aria-hidden />
        </button>
        {editMode ? (
          <input
            key={doc.title}
            className="fmBar__title"
            ref={(el) => {
              if (el && focusTitleRef.current) {
                focusTitleRef.current = false;
                el.focus();
                el.select();
              }
            }}
            defaultValue={doc.title}
            maxLength={TITLE_MAX}
            aria-label="대형 이름"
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
        <button
          type="button"
          className="fmBtn fmBtn--small fmBar__mode"
          onClick={() => switchMode("play")}
          title="재생 모드로"
        >
          <IoPlayCircleOutline aria-hidden /> 재생
        </button>
        <span
          className={`fmBar__status fmBar__status--${saveState}`}
          aria-live="polite"
          title={saveState === "error" && saveError ? saveError.long : undefined}
        >
          {saveState === "error" && saveError ? saveError.short : SAVE_LABEL[saveState]}
        </span>
        {saveState === "error" ? (
          <button type="button" className="fmBtn fmBtn--small fmBar__saveAct" onClick={() => void saveNow(doc)}>
            다시 저장
          </button>
        ) : null}
        {saveState === "conflict" ? (
          <button type="button" className="fmBtn fmBtn--small fmBar__saveAct" onClick={() => void load()}>
            최신본 불러오기
          </button>
        ) : null}
        {editMode ? (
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
        <button
          type="button"
          className="fmIconBtn"
          onClick={(e) => setExportOpen(window.innerWidth >= 900 && window.innerHeight > 500 ? e.currentTarget.getBoundingClientRect() : true)}
          aria-label="내보내기"
          title="내보내기"
        >
          <IoShareOutline aria-hidden />
        </button>
        {canEdit ? (
          <button
            type="button"
            className="fmIconBtn fmCmtBtn"
            onClick={() => setSheet("backups")}
            aria-label={
              saveState === "error" || saveState === "conflict"
                ? `백업 · 되돌리기 (${saveState === "error" && saveError ? saveError.short : SAVE_LABEL[saveState]})`
                : "백업 · 되돌리기"
            }
            title="백업 · 되돌리기"
          >
            <IoTimeOutline aria-hidden />
            {saveState === "error" || saveState === "conflict" ? <span className="fmCmtBtn__dot fmBar__saveDot" aria-hidden="true" /> : null}
          </button>
        ) : null}
      </header>

      <div className="fmBody">
        <main className="fmMain">
          <div className="fmTools" role="toolbar" aria-label="무대 도구">
            <button
              type="button"
              className={`fmToggle${view3d ? " fmToggle--on" : ""}`}
              aria-pressed={view3d}
              onClick={() => {
                setView3d((v) => !v);
                if (markMode) stopMarking();
              }}
              title="사람 모양으로 3D 보기 (끌어서 돌려 보기)"
            >
              <IoCubeOutline aria-hidden /> 3D
            </button>
            <button
              type="button"
              className={`fmToggle${showGhost ? " fmToggle--on" : ""}`}
              aria-pressed={showGhost}
              onClick={() => setShowGhost((v) => !v)}
              title="모든 인원의 이전 대형 위치와 이동 경로 보기 (고른 사람은 항상 보여요)"
            >
              <IoLayersOutline aria-hidden /> 이전 대형
            </button>
            <button
              type="button"
              className={`fmToggle${showNext ? " fmToggle--on" : ""}`}
              aria-pressed={showNext}
              onClick={() => setShowNext((v) => !v)}
              title="다음 대형 위치와 지금 자리에서 갈 경로 보기"
            >
              <IoArrowForwardCircleOutline aria-hidden /> 다음 대형
            </button>
            {editMode ? (
              <>
                <button
                  type="button"
                  className={`fmToggle${snap ? " fmToggle--on" : ""}`}
                  aria-pressed={snap}
                  onClick={() => setSnap((v) => !v)}
                  title={`${gridOf(doc.stage) / 2}m 간격에 맞추기`}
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

          <div className={`fmStageWrap${beatFlash ? " fmStageWrap--one" : ""}`}>
            {view3d ? (
              <Formation3DBoundary>
                <Formation3D
                  stage={doc.stage}
                  dancers={doc.dancers}
                  positions={stagePositions}
                  selectedIds={visibleSelection}
                  onSelect={pick3d}
                  previousPositions={
                    showGhost ? (jump ? jump.from : !view.moving && previousFormation ? previousFormation.positions : null) : null
                  }
                  prevCurves={jump ? null : currentFormation?.curves}
                  nextPositions={nextPath.positions}
                  nextFrom={nextPath.from}
                  nextCurves={nextPath.curves}
                  facingRing={facingRing}
                  facingPanel={selDocked ? null : facingPanel}
                  drag={stageEditable ? dancerDrag3d : null}
                  curve={stageEditable && !markMode ? curve3d : null}
                  onSelectArea={(ids) => handleStageSelection(new Set([...visibleSelection, ...ids]))}
                />
              </Formation3DBoundary>
            ) : (
              <FormationStage
                zoomTarget={narrow && !stageFocus ? zoomSlot : null}
                focused={stageFocus}
                onToggleFocus={toggleStageFocus}
                marks={marks}
                stage={doc.stage}
                dancers={doc.dancers}
                positions={stagePositions}
                previousPositions={
                  jump ? jump.from : !view.moving && previousFormation ? previousFormation.positions : null
                }
                showGhost={showGhost}
                prevCurves={jump ? null : currentFormation?.curves}
                nextCurves={nextPath.curves}
                onCurveStart={handleCurveStart}
                onCurve={handleCurve}
                onCurveEnd={handleCurveEnd}
                onCurveReset={handleCurveReset}
                onCurveSplit={handleCurveSplit}
                nextPositions={nextPath.positions}
                nextFrom={nextPath.from}
                nextStart={nextPath.start}
                flipped={flipped}
                selectedIds={visibleSelection}
                canEdit={stageEditable}
                tween={tween > 0 && !playing && !dragging}
                multiSelectMode={multiSelectMode}
                onSelectionChange={handleStageSelection}
                onDragStart={handleDragStart}
                onDrag={handleDrag}
                onDragEnd={handleDragEnd}
                onDancerMenu={editMode && !markMode ? (ids, x, y) => setDancerMenu({ ids, x, y }) : undefined}
                onStageMenu={editMode && !markMode ? (point, x, y) => setStageMenu({ point, x, y }) : undefined}
                markMode={editMode && markMode}
                selectedMarkId={selectedMarkId}
                onMarkAdd={handleMarkAdd}
                onMarkSelect={setSelectedMarkId}
                onMarkMove={handleMarkMove}
                facingRing={facingRing}
                facingPanel={selDocked ? null : facingPanel}
              />
            )}
            {/* 지금 대형 이름: 재생 모드처럼 무대 왼쪽 아래에 겹쳐서 (도구 줄 버튼이 밀리지 않게) */}
            {!stageFocus && !(editMode && markMode) ? (
              <div className={`fmPlayer__name fmPlayer__name--edit${view.moving ? " fmPlayer__name--moving" : ""}`} aria-live="polite">
                <span className="fmPlayer__nameIdx">
                  {currentIndex + 1}
                  <small> / {formationCount}</small>
                </span>
                <strong key={formationLabel(currentFormation, currentIndex)} className="fmPlayer__nameText">
                  {formationLabel(currentFormation, currentIndex)}
                </strong>
                {view.moving ? <span className="fmMovingTag">이동 중</span> : null}
              </div>
            ) : null}
            {currentNote && playing && !stageFocus ? (
              <p key={currentFormation?.id} className="fmStageNote" aria-live="polite">
                {currentNote}
              </p>
            ) : null}
            {editMode && markMode ? (
              <MarkBar
                tool={markTool}
                selected={selectedMark}
                count={marks.length}
                max={MARK_MAX}
                onShape={(shape) => changeMarkTool({ shape })}
                onColor={(color) => changeMarkTool({ color })}
                onRotate={(delta) =>
                  selectedMark && commit(updateMark(doc, selectedMark.id, { rot: (selectedMark.rot || 0) + delta }))
                }
                onSize={(size) => selectedMark && commit(updateMark(doc, selectedMark.id, { size }))}
                onRemove={() => {
                  commit(removeMark(doc, selectedMarkId));
                  setSelectedMarkId(null);
                }}
                onDone={stopMarking}
              />
            ) : null}
            {editSelShown && !selDocked && !dragging ? selectionBar : null}
            {focusOverlay}
            {beatDisplay}
            {countdown != null ? (
              <div className="fmCountdown" role="status" aria-live="assertive">
                <span key={countdown} className="fmCountdown__num">
                  {countdown}
                </span>
              </div>
            ) : null}
          </div>

          {/* 무대 아래 조작 구역: 검은 무대 위에 떠 있는 반투명 패널 */}
          <div className="fmDeck">
            <div className="fmActions">
              <button
                type="button"
                className="fmActions__btn"
                onClick={() => setSheet("dancers")}
                title={editMode ? "인원 추가 · 이름 · 색" : "인원 보기"}
              >
                <IoPeopleOutline aria-hidden /> 인원 {doc.dancers.length}
              </button>
              <button type="button" className="fmActions__btn" onClick={() => setSheet("stage")}>
                <IoResizeOutline aria-hidden /> 무대 설정
              </button>
              <button
                type="button"
                className="fmActions__btn fmCmtBtn fmActions__memo"
                onClick={(e) => openMemo(e)}
                aria-label={hasMemo ? "메모 · 댓글 있음" : "메모 · 댓글"}
              >
                <IoChatbubbleOutline aria-hidden /> 메모 · 댓글
                {hasMemo ? <span className="fmCmtBtn__dot" aria-hidden="true" /> : null}
              </button>
              <span className="fmActions__break" aria-hidden="true" />
              <div className="fmActions__zoom" ref={setZoomSlot} />
            </div>

            {narrow && audioSlot ? createPortal(audioBar, audioSlot) : audioBar}
          </div>

          {toDock(
            <div className={`fmTlDock${tlDown ? " fmTlDock--down" : ""}`}>
              {tlHandle}
              <FormationTimeline
                doc={doc}
                timeMs={clampedTime}
                durationMs={endMs}
                loop={loop}
                activeIndex={currentIndex}
                canEdit={editMode && !playing}
                maxReached={formationCount >= MAX_FORMATIONS}
                onScrub={scrubByUser}
                onSelect={selectFormation}
                onReorder={reorder}
                onDuplicate={duplicateAt}
                onDelete={(index) => void deleteAt(index)}
                onRename={(index, name) => commit(renameFormation(doc, index, name))}
                onAdd={(rect) => setAddMenu(rect)}
                onHoldPreviewStart={handleHoldPreviewStart}
                onHoldPreview={handleHoldPreview}
                onHoldPreviewEnd={handleHoldPreviewEnd}
                tempoMarks={tempoMarks}
                beatGrid={beatGrid}
                commentCounts={commentCounts}
              />
            </div>,
          )}
        </main>
      </div>
      <div className="fmAudioDock" ref={setAudioSlot} />
      <SelDock open={selDocked && editSelShown} strip={landscape}>
        {/* 폰: 3D 설정(몸 높이)은 무대를 가리지 않게 아래 메뉴 위에 */}
        {facingPanel ? <div className="fmSelDock__pose">{facingPanel}</div> : null}
        {selectionBar}
      </SelDock>

      {addMenu ? (
        <AddFormationMenu
          anchor={addMenu}
          currentLabel={formationLabel(currentFormation, currentIndex)}
          onDuplicateCurrent={() => {
            setAddMenu(null);
            duplicateAt(currentIndex);
          }}
          onDuplicateLast={() => {
            setAddMenu(null);
            duplicateAt(formationCount - 1);
          }}
          onPreset={() => {
            setAddMenu(null);
            setPresetOpen(true);
          }}
          onClose={() => setAddMenu(null)}
        />
      ) : null}

      {templateIds && currentFormation ? (
        <PresetModal
          doc={doc}
          base={currentFormation}
          baseLabel={formationLabel(currentFormation, currentIndex)}
          flipped={flipped}
          view3d={view3d}
          onlyIds={templateIds}
          onConfirm={(positions) => {
            const moves = Object.fromEntries(templateIds.map((id) => [id, positions[id]]).filter(([, p]) => p));
            setTemplateIds(null);
            animateNext?.();
            commit(setPositions(doc, currentIndex, moves));
          }}
          onClose={() => setTemplateIds(null)}
        />
      ) : null}
      {presetOpen ? (
        <PresetModal
          doc={doc}
          base={doc.formations[formationCount - 1]}
          baseLabel={formationLabel(doc.formations[formationCount - 1], formationCount - 1)}
          flipped={flipped}
          view3d={view3d}
          onConfirm={(positions) => {
            setPresetOpen(false);
            addPreset(positions);
          }}
          onClose={() => setPresetOpen(false)}
        />
      ) : null}

      {stageMenu ? (
        <StageMenu
          x={stageMenu.x}
          y={stageMenu.y}
          onClose={() => setStageMenu(null)}
          items={[
            {
              key: "mark",
              icon: <MarkIcon shape={markTool.shape} color={markTool.color} />,
              label: markObject(markTool) ? `여기에 ${markObject(markTool).label} 놓기` : "여기에 마킹",
              disabled: marks.length >= MARK_MAX,
              onClick: () => {
                const p = snap ? snapPoint(stageMenu.point, doc.stage) : stageMenu.point;
                commit(addMark(doc, p, markTool.shape, markTool.color).doc);
              },
            },
            { key: "marks", icon: <IoBrushOutline aria-hidden />, label: "마킹 · 사물 편집", onClick: startMarking },
            ...(posClipboard
              ? [{ key: "paste", icon: <IoClipboardOutline aria-hidden />, label: "위치 붙여넣기", onClick: pastePositions }]
              : []),
            {
              key: "all",
              icon: <IoCheckmarkDoneOutline aria-hidden />,
              label: "모두 선택",
              disabled: doc.dancers.length === 0,
              onClick: () => setSelectedIds(new Set(doc.dancers.map((d) => d.id))),
            },
            { key: "stage", icon: <IoResizeOutline aria-hidden />, label: "무대 설정", onClick: () => setSheet("stage") },
          ]}
        />
      ) : null}

      {dancerMenu ? (
        <DancerMenu
          dancers={doc.dancers.filter((d) => dancerMenu.ids.includes(d.id))}
          x={dancerMenu.x}
          y={dancerMenu.y}
          onClose={closeDancerMenu}
          onColor={(color) => commit(updateDancers(doc, dancerMenu.ids, { color }))}
          onRename={(id, name) => commit(updateDancers(doc, [id], { name }))}
          onRemove={() => void removeSelected(dancerMenu.ids)}
          onPose3d={canEdit ? () => openPose(dancerMenu.ids) : undefined}
        />
      ) : null}

      {commentFormation ? (
        <FormationNote
          key={commentFormation.id}
          formation={commentFormation}
          index={commentIndex}
          canEdit={canEdit}
          comments={comments}
          onSave={(text) => commit(setNote(doc, commentIndex, text))}
          anchor={commentFor?.anchor ?? null}
          drop={Boolean(commentFor?.drop)}
          onClose={() => setCommentFor(null)}
        />
      ) : null}
      {exportOpen ? <ExportSheet
          doc={doc}
          modal={modal}
          anchor={exportOpen === true ? null : exportOpen}
          flipped={flipped}
          onClose={() => setExportOpen(false)}
        /> : null}
      {sheet ? (
        <EditorSheet
          title={sheet === "dancers" ? "인원" : sheet === "backups" ? "백업 · 되돌리기" : "무대"}
          side={sheet === "backups" ? "right" : "left"}
          onClose={() => setSheet(null)}
        >
          {sheet === "backups" && (saveState === "error" || saveState === "conflict") ? (
            <div className="fmSaveAlert" role="alert">
              <span>
                {saveState === "conflict" ? "다른 사람이 먼저 수정했어요." : saveError?.long ?? "저장하지 못했어요."}
              </span>
              {saveState === "conflict" ? (
                <button type="button" className="fmBtn fmBtn--small" onClick={() => void load()}>
                  최신본 불러오기
                </button>
              ) : (
                <button type="button" className="fmBtn fmBtn--small" onClick={() => void saveNow(doc)}>
                  다시 저장
                </button>
              )}
            </div>
          ) : null}
          {sheet === "backups" ? (
            <BackupPanel
              choreoId={choreoId}
              canEdit={canEdit}
              modal={modal}
              flushSave={flushSave}
              getVersion={() => versionRef.current}
              onRestored={(choreo) => {
                const restored = pickDoc(choreo);
                versionRef.current = choreo.version;
                savedDocRef.current = restored;
                history.reset(restored);
                setSaveState("saved");
                setSelectedIds(new Set());
                setTimeMs((t) => Math.min(t, totalDurationMs(restored)));
                void queryClient.invalidateQueries({ queryKey: listKey });
              }}
            />
          ) : sheet === "dancers" ? (
            <DancerPanel
              doc={doc}
              members={members}
              selectedIds={visibleSelection}
              canEdit={editMode}
              onSelectDancer={handleSelectDancer}
              onSelectIds={(ids) => setSelectedIds(new Set(ids))}
              onSetCenter={(index, id) => commit(setFormationCenter(doc, index, id))}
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
                canEdit={editMode}
                flipped={flipped}
                onToggleFlipped={toggleFlipped}
                onResize={(stage) => commit(resizeStage(doc, stage))}
                onStartMarking={startMarking}
                onClearMarks={() => commit(setMarks(doc, []))}
                onDelete={async () => {
                  const ok = await modal(`'${doc.title}'을(를) 휴지통으로 옮길까요?\n휴지통에서 되살릴 수 있고, 보관 기간이 지나면 완전히 지워져요.`, "confirm");
                  if (!ok) return;
                  try {
                    await deleteChoreography(choreoId);
                    savedDocRef.current = doc;
                    void queryClient.invalidateQueries({ queryKey: listKey });
                    nav(backTo, { replace: true });
                  } catch (error) {
                    await modal(error.response?.data?.message ?? "삭제하지 못했어요.");
                  }
                }}
              />
            </>
          )}
        </EditorSheet>
      ) : null}
    </div>
  );
};

export default FormationEditor;
