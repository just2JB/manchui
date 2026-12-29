import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useManchuiModal } from "../../../../../hooks/ManchuiModal";
import useEvent from "../../../../../hooks/useEvent";
import { dropChoreo } from "../../../../../queries/choreoQueries";
import { noteEditor, useHelper } from "../../../../Formation/helper/helper";
import { useAutoClips } from "../../../../Formation/helper/useAutoClips";
import { usePractice } from "../../../../Formation/helper/usePractice";
import { useBeat } from "../beat/useBeat";
import { useBeatOptions } from "../beat/useBeatOptions";
import { useFormationTeam } from "../list/useFormationTeam";
import { shownCountIn } from "../model/countIn";
import { formationTimes, pickDoc, totalDurationMs } from "../model/formationModel";
import useChoreoAudio from "../playback/useChoreoAudio";
import { usePlayback } from "../playback/usePlayback";
import { usePlaybackOptions } from "../playback/usePlaybackOptions";
import { hasPath } from "../stage/geometry";
import { isTypingTarget } from "../ui/isTypingTarget";
import { settleInput, useDismissOutside } from "../ui/useDismiss";
import EditScreen from "./EditScreen";
import PlaybackModals from "./PlaybackModals";
import PlayScreen from "./PlayScreen";
import { useAudioLink } from "./hooks/useAudioLink";
import { useAutosave } from "./hooks/useAutosave";
import { useDancerEdits } from "./hooks/useDancerEdits";
import { useDancerMoves } from "./hooks/useDancerMoves";
import useEditorHistory from "./hooks/useEditorHistory";
import { useEditorScreen } from "./hooks/useEditorScreen";
import useEditorShortcuts from "./hooks/useEditorShortcuts";
import { useFormationEdits } from "./hooks/useFormationEdits";
import { useMarks } from "./hooks/useMarks";
import { usePose } from "./hooks/usePose";
import { useRecentPlay } from "./hooks/useRecentPlay";
import { useSelection } from "./hooks/useSelection";
import { useStageNow } from "./hooks/useStageNow";
import { useViewOptions } from "./hooks/useViewOptions";
import { useWindows } from "./hooks/useWindows";
import "../Formation.css";
import { t } from "../model/i18n";

/** 여기를 누르면 고른 사람을 그대로 둔다: 무대(직접 처리한다) · 고른 사람 메뉴 · 위 막대 · 연습 안내 줄 · 떠 있는 창과 메뉴 */
const SELECTION_KEEP = '.fmStageWrap, .fmSelDock, .fmBar, .fmPractice, [role="dialog"], [role="menu"]';

/**
 * 대형 편집기 · 재생 화면. 상태와 동작은 hooks 에 나눠 두고, 여기서는 그것들을 이어 두 화면 중 하나를 그린다.
 * opened: 연 대형 { choreography, canEdit }. 갖고 있던 것으로 먼저 열었으면 서버에서 확인한 것이 뒤이어 온다
 */
const Editor = ({ teamId, choreoId, shareKey, opened, backTo }) => {
  const { canEdit } = opened;
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const { data: team } = useFormationTeam(teamId);
  const screen = useEditorScreen();
  const windows = useWindows();

  // 재생 모드(기본) · 편집 모드(?mode=edit). 편집 권한이 없으면 늘 재생 모드
  const [searchParams, setSearchParams] = useSearchParams();
  const editMode = canEdit && searchParams.get("mode") === "edit";

  const [firstDoc] = useState(() => pickDoc(opened.choreography));
  const history = useEditorHistory(firstDoc);
  const { doc, commit } = history;
  // 오래 걸리는 일(음원 올리기 · 템포 분석)이 끝났을 때는 그때의 최신 문서에 넣는다
  const getDoc = useEvent(() => doc);
  const patchDoc = useEvent((part) => commit({ ...doc, ...part }));

  /* ───────── 재생 ───────── */
  const [dragging, setDragging] = useState(false);
  const times = useMemo(() => formationTimes(doc), [doc]);
  const options = usePlaybackOptions();
  const beatOptions = useBeatOptions(doc);
  const audioInfo = useChoreoAudio(doc.audioAssetId);
  const audio = useAudioLink({ getDoc, onPatch: patchDoc });
  const play = usePlayback({
    audioInfo,
    assetId: doc.audioAssetId,
    formationsEnd: times[times.length - 1].end,
    grid: beatOptions.countGrid,
    settings: { ...options, ...beatOptions },
    onStart: () => setDragging(false),
    onFail: () => modal(t("음원을 재생하지 못했어요.")),
  });
  const beat = useBeat({
    doc,
    canEdit,
    options: beatOptions,
    play,
    rate: options.rate,
    audioInfo,
    getDoc,
    onPatch: patchDoc,
    onOpen: () => windows.open("beat"),
  });
  /** 재생 줄 · 재생 설정 창이 같이 쓰는 값과 바꾸기 */
  const settings = {
    rate: options.rate,
    onRate: options.setRate,
    volume: options.volume,
    onVolume: options.setVolume,
    soundSync: options.soundSync,
    onSoundSync: options.setSoundSync,
    loop: play.loop,
    onLoopPoint: play.setLoopPoint,
    onLoopToggle: play.setLoopOn,
    onLoopClear: play.clearLoop,
    countIn: shownCountIn(options.countdownSec, Boolean(beatOptions.countGrid) && beatOptions.countInBeats),
    onCountdownSec: options.setCountdownSec,
    beat: beat.props,
  };
  useRecentPlay({ playing: play.playing, choreoId, teamId, title: doc.title, team });

  /* ───────── 저장 ───────── */
  const selection = useSelection(doc.dancers);
  const save = useAutosave({
    choreoId,
    shareKey,
    opened,
    history,
    held: dragging,
    onShow: (next) => {
      selection.clear();
      play.setTime(Math.min(play.time.get(), totalDurationMs(next)));
    },
  });
  const goBack = () => nav(backTo, { replace: true });
  const moveToTrash = async () => {
    if (!(await modal(t("'{title}'을(를) 휴지통으로 옮길까요?", { title: doc.title }), "confirm"))) return;
    try {
      await dropChoreo(queryClient, choreoId);
      // 떠나면서 지운 대형을 저장하려 하지 않게
      save.forget();
      goBack();
    } catch (error) {
      await modal(error.response?.data?.message ?? t("삭제하지 못했어요."));
    }
  };

  /* ───────── 무대 · 편집 ───────── */
  const view = useViewOptions(editMode);
  const now = useStageNow({ doc, times, play, view });
  const [snapping, setSnapping] = useState(true);
  // 이동 중이거나 재생 중에는 무대를 고칠 수 없다 (대형에 멈췄을 때만)
  const editable = editMode && now.settled && !play.playing && !play.counting;
  const marks = useMarks({ history, editMode, snap: snapping, view3d: view.view3d });
  const moves = useDancerMoves({ history, now, snap: snapping, selection, editable, onDragging: setDragging });
  const pose = usePose({
    history,
    index: now.index,
    selection,
    view3d: view.view3d,
    ready: editMode && !now.moving && !play.playing && !marks.on,
  });
  const formations = useFormationEdits({ history, editMode, goTo: now.goTo, onDragging: setDragging });
  const dancers = useDancerEdits({ history, editMode, selection });
  const startMarking = () => {
    windows.close("panel");
    selection.clear();
    view.flatten();
    marks.start();
  };

  /* ───────── 화면 ───────── */
  const [focused, setFocused] = useState(false);
  const focus = { on: focused, toggle: useCallback(() => setFocused((on) => !on), []) };
  const [folded, setFolded] = useState(false);
  // 도우미가 가리키는 버튼이 타임라인에 가리면 그동안 내리거나 올려 둔다
  const deck = useHelper((helper) => helper.deck);
  const fold = { down: deck ? deck === "down" : folded, toggle: () => setFolded(!folded) };
  // 고른 사람 메뉴. 폰은 무대를 가리지 않게 맨 아래(재생 줄 · 타임라인 자리)에 띄운다
  const picking = editable && !marks.on && selection.ids.size > 0;
  const docked = screen.narrow && !focused;
  const player = !editMode && !screen.tall;

  const switchMode = (mode) => {
    // 적던 대형 이름을 먼저 반영한다
    if (isTypingTarget(document.activeElement)) settleInput();
    selection.clear();
    windows.close("panel", "add", "preset", "stageMenu", "dancerMenu", "playback");
    // 공유 열쇠(key)와 돌아갈 곳(back)은 주소를 바꿔도 이어 준다
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        if (mode === "edit") next.set("mode", "edit");
        else next.delete("mode");
        return next;
      },
      { replace: true, state: { back: backTo } },
    );
  };

  /* ───────── 도우미 ───────── */
  const practice = usePractice({ doc, now, play, selection, view, windows, dragging, editMode, marking: marks.on }, choreoId);
  /** 휠 동선을 보여 주는 버튼: 다음 대형으로 가는 길, 없으면 이전 대형에서 온 길 */
  const [came, goes] = [doc.formations[now.index - 1], doc.formations[now.index + 1]];
  const bends = useMemo(
    () => (hasPath(now.formation.positions, goes?.positions) ? "next" : hasPath(came?.positions, now.formation.positions) ? "ghost" : null),
    [came, now.formation, goes],
  );
  useAutoClips(editMode && !practice, view, bends);
  const calm = useEvent(() => {
    play.stop();
    if (play.counting) void play.toggle();
    marks.stop();
    view.flatten();
    selection.clear();
    if (now.moving) now.select(now.index);
  });
  const leaveTo = useEvent((go) => void save.leave(go));
  const unpick = selection.clear;
  const people = doc.dancers.length;
  useEffect(
    () => noteEditor({ canEdit, people, view3d: view.view3d, bends, calm, unpick, leave: leaveTo }),
    [canEdit, people, view.view3d, bends, calm, unpick, leaveTo],
  );

  // 무대 밖(재생 줄 · 타임라인 · 버튼 줄 등)을 누르면 고르기를 푼다
  useDismissOutside(selection.ids.size > 0, {
    root: ".fmEditor",
    keep: SELECTION_KEEP,
    onDismiss: selection.clear,
  });
  useEditorShortcuts({
    history,
    editMode,
    editable,
    flipped: view.flipped,
    focused,
    onUnfocus: () => setFocused(false),
    play,
    now,
    selection,
    marks,
    moves,
    dancers,
  });

  const classes = ["fmEditor", player && "fmPlayer", focused && "fmEditor--focus", docked && picking && "fmEditor--selDocked"];
  const shared = {
    canEdit,
    focus,
    fold,
    now,
    play,
    view,
    selection,
    beat,
    settings,
    audioStatus: audioInfo.status,
    windows,
    practice,
    onBack: () => void save.leave(goBack),
  };
  return (
    <div className={classes.filter(Boolean).join(" ")}>
      <PlaybackModals
        history={history}
        choreoId={choreoId}
        canEdit={canEdit}
        windows={windows}
        settings={settings}
        audio={audio}
        flipped={view.flipped}
      />
      {player ? (
        <PlayScreen
          {...shared}
          doc={doc}
          landscape={screen.landscape}
          audio={audio}
          onEdit={() => switchMode("edit")}
        />
      ) : (
        <EditScreen
          {...shared}
          history={history}
          choreoId={choreoId}
          members={team?.members ?? []}
          editMode={editMode}
          screen={screen}
          snap={{ on: snapping, toggle: () => setSnapping(!snapping) }}
          dragging={dragging}
          editable={editable}
          picking={picking}
          docked={docked}
          marks={marks}
          moves={moves}
          pose={pose}
          formations={formations}
          dancers={dancers}
          save={save}
          onMode={switchMode}
          onStartMarking={startMarking}
          onTrash={() => void moveToTrash()}
        />
      )}
    </div>
  );
};

export default Editor;
