import React, { useCallback, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import PracticeBar from "../../../../Formation/helper/PracticeBar";
import { MARK_MAX } from "../model/formationModel";
import MarkBar from "../panels/MarkBar";
import PosePanel from "../panels/PosePanel";
import SelectionBar from "../panels/SelectionBar";
import AudioBar from "../playback/AudioBar";
import StageWrap from "../stage/StageWrap";
import InSlot from "../ui/InSlot";
import EditorBar from "./EditorBar";
import EditorModals from "./EditorModals";
import SelDock from "./SelDock";
import StageActions from "./StageActions";
import { NowName, NowNote, StageStatus } from "./StageInfo";
import StagePane from "./StagePane";
import StageTools from "./StageTools";
import TimelineDock from "./TimelineDock";

/**
 * 편집 화면. 폰 세로는 재생 모드도 같은 뼈대를 쓴다 (모드를 바꿔도 무대 · 타임라인 · 버튼 자리가 그대로).
 *
 * screen: useEditorScreen 의 값 · focus: 무대 전체 보기 · fold: 폰 가로의 타임라인 접기 · snap: 칸에 맞추기
 * editable: 무대를 고칠 수 있는 때 (대형에 멈췄을 때) · picking: 고른 사람 메뉴를 보일 때 · docked: 그 메뉴를 맨 아래 칸에
 * practice: 도우미의 사용법 연습 (usePractice). 연습 중이 아니면 null
 */
const EditScreen = ({
  history,
  choreoId,
  members,
  canEdit,
  editMode,
  screen,
  focus,
  fold,
  snap,
  dragging,
  editable,
  picking,
  docked,
  now,
  play,
  view,
  selection,
  beat,
  settings,
  audioStatus,
  marks,
  moves,
  pose,
  formations,
  dancers,
  save,
  windows,
  practice,
  onBack,
  onMode,
  onStartMarking,
  onTrash,
}) => {
  const { doc, commit } = history;
  const { narrow, landscape, tall } = screen;
  const { open } = windows;
  const [zoomSlot, setZoomSlot] = useState(null); // 폰: 확대 · 축소를 버튼 줄로
  const [dock, setDock] = useState(null); // 폰: 재생 줄(가로는 타임라인까지)을 그릴 맨 아래 칸
  const ids = [...selection.ids];

  const selectOnStage = useEvent((picked) => {
    selection.set(picked);
    // 대형 사이(이동 중)에 멈춰 있으면 고칠 수 없다: 도착할 대형으로 옮겨 가서 바로 고칠 수 있게 한다
    if (editMode && !play.playing && now.moving && picked.size > 0) now.select(now.index);
  });
  const openDancerMenu = useCallback((menuIds, x, y) => open("dancerMenu", { ids: menuIds, x, y }), [open]);
  const openStageMenu = useCallback((point, x, y) => open("stageMenu", { point, x, y }), [open]);
  const openAddMenu = useCallback((anchor) => open("add", { anchor }), [open]);
  // 연습에서는 오래 누르고 있어도 메뉴가 가로막지 않는다
  const menus = editMode && !marks.on && (!practice || practice.ended);
  const asleep = play.playing || play.counting;
  const renameFormation = (id, name) => {
    const index = doc.formations.findIndex((one) => one.id === id);
    if (index >= 0) formations.rename(index, name);
  };

  const posePanel = pose.on ? <PosePanel pose={pose} /> : null;
  const selectionBar = picking ? (
    <SelectionBar
      doc={doc}
      index={now.index}
      ids={ids}
      canPaste={moves.canPaste}
      onCopy={moves.copy}
      onPaste={moves.paste}
      onOpenDancer={(rect) => openDancerMenu(ids, rect.left + rect.width / 2, rect.top)}
      onPreview={history.preview}
      onFinish={history.finishPreview}
      onCommit={commit}
      onAnimate={now.animateNext}
      onTemplate={() => open("preset", { ids })}
      seat={docked && tall}
    />
  ) : null;

  return (
    <>
      <EditorBar
        history={history}
        canEdit={canEdit}
        editMode={editMode}
        tall={tall}
        save={save}
        windows={windows}
        asleep={asleep}
        onBack={onBack}
        onMode={onMode}
      />

      <div className="fmBody">
        <main className="fmMain">
          {practice ? (
            <PracticeBar practice={practice} asleep={asleep} />
          ) : (
            <StageTools stage={doc.stage} editMode={editMode} view={view} snap={snap} selection={selection} />
          )}

          <StageWrap time={play.time} flashGrid={beat.flashGrid}>
            <StagePane
              doc={doc}
              now={now}
              view={view}
              selection={selection}
              onSelect={selectOnStage}
              onSelectArea={(area) => selectOnStage(new Set([...ids, ...area]))}
              drag={editable ? moves.drag : null}
              curve={editable && !marks.on ? moves.curve : null}
              facingRing={pose.ring}
              facingPanel={docked ? null : posePanel}
              mirrored={!editMode && view.mirrored}
              zoomTarget={narrow && !focus.on ? zoomSlot : null}
              focused={focus.on}
              onToggleFocus={focus.toggle}
              multiSelectMode={editMode && selection.adding}
              onDancerMenu={menus ? openDancerMenu : undefined}
              onStageMenu={menus ? openStageMenu : undefined}
              markMode={marks.on}
              selectedMarkId={marks.selected?.id}
              onMarkAdd={marks.press}
              onMarkSelect={marks.select}
              onMarkMove={marks.move}
            />
            {/* 도구 줄 버튼이 밀리지 않게 무대 왼쪽 아래에 겹쳐 둔다 */}
            {focus.on || marks.on ? null : (
              <div className="fmPlayer__name">
                <NowName now={now} onRename={editMode ? renameFormation : null} />
              </div>
            )}
            {/* 끄는 동안은 옮길 자리를 가리지 않게 숨긴다 */}
            {focus.on || dragging ? null : <NowNote now={now} low={beat.counted} />}
            {marks.on ? (
              <MarkBar
                tool={marks.tool}
                selected={marks.selected}
                count={marks.count}
                max={MARK_MAX}
                onShape={(shape) => marks.changeTool({ shape })}
                onColor={(color) => marks.changeTool({ color })}
                onRotate={marks.rotate}
                onSize={(size) => marks.edit({ size })}
                onRemove={marks.remove}
                onDone={marks.stop}
              />
            ) : null}
            {docked || dragging ? null : selectionBar}
            <StageStatus now={now} play={play} beat={beat} focused={focus.on} />
          </StageWrap>

          {/* 무대 아래 조작 구역: 검은 무대 위에 떠 있는 반투명 패널 */}
          <div className="fmDeck">
            <StageActions
              dancerCount={doc.dancers.length}
              canEdit={canEdit}
              editMode={editMode}
              now={now}
              settings={settings}
              windows={windows}
              zoomRef={setZoomSlot}
              seat={tall}
              asleep={asleep}
            />
            <InSlot slot={narrow ? dock : null}>
              <AudioBar
                quick={!narrow}
                choreoId={choreoId}
                canEdit={canEdit}
                assetId={doc.audioAssetId}
                audioStatus={audioStatus}
                play={play}
                settings={settings}
                settingsOpen={Boolean(windows.shown.playback)}
                onOpenSettings={(e) => windows.openAt("playback", e)}
              />
            </InSlot>
          </div>

          <TimelineDock
            slot={landscape ? dock : null}
            fold={fold}
            play={play}
            now={now}
            beat={beat}
            doc={doc}
            canEdit={editMode && !play.playing}
            maxReached={formations.full}
            onReorder={formations.reorder}
            onDuplicate={formations.duplicate}
            onDelete={formations.remove}
            onRename={formations.rename}
            onAdd={openAddMenu}
            onHoldPreviewStart={formations.startHold}
            onHoldPreview={formations.changeHold}
            onHoldPreviewEnd={formations.endHold}
          />
        </main>
      </div>
      <div className="fmAudioDock" ref={setDock} />
      <SelDock open={docked && picking} strip={landscape}>
        {/* 폰: 3D 설정(몸 높이)은 무대를 가리지 않게 아래 메뉴 위에 */}
        {posePanel ? <div className="fmSelDock__pose">{posePanel}</div> : null}
        {selectionBar}
      </SelDock>

      <EditorModals
        history={history}
        choreoId={choreoId}
        members={members}
        canEdit={canEdit}
        editMode={editMode}
        now={now}
        view={view}
        selection={selection}
        marks={marks}
        moves={moves}
        pose={pose}
        formations={formations}
        dancers={dancers}
        save={save}
        windows={windows}
        onStartMarking={onStartMarking}
        onTrash={onTrash}
      />
    </>
  );
};

export default EditScreen;
