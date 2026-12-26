import React from "react";
import { IoBrushOutline, IoCheckmarkDoneOutline, IoClipboardOutline, IoResizeOutline } from "react-icons/io5";
import { useManchuiModal } from "../../../../../hooks/ManchuiModal";
import {
  formationLabel,
  markObject,
  resizeStage,
  setFormationCenter,
  setMarks,
} from "../model/formationModel";
import AddFormationMenu from "../panels/AddFormationMenu";
import BackupPanel from "../panels/BackupPanel";
import DancerMenu from "../panels/DancerMenu";
import DancerPanel from "../panels/DancerPanel";
import StageSettings from "../panels/StageSettings";
import PresetModal from "../preset/PresetModal";
import { MarkIcon } from "../stage/MarkGlyph";
import PopMenu from "../ui/PopMenu";
import EditorSheet from "./EditorSheet";
import SaveAction from "./SaveAction";
import { k, t } from "../model/i18n";

const PANEL_TITLE = { dancers: k("인원"), stage: k("무대 설정"), backups: k("백업 · 되돌리기") };

/** 저장이 막혔을 때 백업 시트 맨 위 안내 */
const SaveAlert = ({ save }) => (
  <div className="fmSaveAlert" role="alert">
    <span>
      {save.status === "conflict" ? t("다른 사람이 먼저 수정했어요.") : (save.detail ?? t("저장하지 못했어요."))}
    </span>
    <SaveAction save={save} />
  </div>
);

/** 편집 화면에서 여는 메뉴 · 시트: 대형 추가 · 프리셋 · 무대 메뉴 · 댄서 메뉴 · 인원 · 무대 · 백업 */
const EditorModals = ({
  history,
  choreoId,
  members,
  canEdit,
  editMode,
  now,
  view,
  selection,
  marks,
  moves,
  pose,
  formations,
  dancers,
  save,
  windows,
  onStartMarking,
  onTrash,
}) => {
  const modal = useManchuiModal();
  const { doc, commit } = history;
  const { shown, open, close } = windows;
  const { add, preset, stageMenu, dancerMenu, panel } = shown;
  const last = now.count - 1;

  return (
    <>
      {add ? (
        <AddFormationMenu
          anchor={add.anchor}
          currentLabel={now.label}
          onDuplicateCurrent={() => {
            close("add");
            formations.duplicate(now.index);
          }}
          onDuplicateLast={() => {
            close("add");
            formations.duplicate(last);
          }}
          onPreset={() => {
            close("add");
            open("preset");
          }}
          onClose={() => close("add")}
        />
      ) : null}

      {/* ids 가 있으면 고른 사람만 지금 대형에서, 없으면 맨 뒤에 새 대형으로 */}
      {preset ? (
        <PresetModal
          doc={doc}
          base={(preset.ids ? now.formation : doc.formations[last]).positions}
          baseLabel={preset.ids ? now.label : formationLabel(doc.formations[last], last)}
          flipped={view.flipped}
          view3d={view.view3d}
          onlyIds={preset.ids ?? null}
          onConfirm={(positions) => {
            close("preset");
            if (preset.ids) moves.arrange(preset.ids, positions);
            else formations.append(positions);
          }}
          onClose={() => close("preset")}
        />
      ) : null}

      {stageMenu ? (
        <PopMenu
          label={t("무대 메뉴")}
          x={stageMenu.x}
          y={stageMenu.y}
          onClose={() => close("stageMenu")}
          items={[
            {
              key: "mark",
              icon: <MarkIcon shape={marks.tool.shape} color={marks.tool.color} />,
              label: markObject(marks.tool) ? t("여기에 {label} 놓기", { label: t(markObject(marks.tool).label) }) : t("여기에 마킹"),
              disabled: marks.full,
              onClick: () => marks.place(stageMenu.point),
            },
            { key: "marks", icon: <IoBrushOutline aria-hidden />, label: t("마킹 · 사물 편집"), onClick: onStartMarking },
            ...(moves.canPaste
              ? [{ key: "paste", icon: <IoClipboardOutline aria-hidden />, label: t("위치 붙여넣기"), onClick: moves.paste }]
              : []),
            {
              key: "all",
              icon: <IoCheckmarkDoneOutline aria-hidden />,
              label: t("모두 선택"),
              disabled: doc.dancers.length === 0,
              onClick: () => selection.set(doc.dancers.map((d) => d.id)),
            },
            {
              key: "stage",
              icon: <IoResizeOutline aria-hidden />,
              label: t("무대 설정"),
              onClick: () => open("panel", { name: "stage" }),
            },
          ]}
        />
      ) : null}

      {dancerMenu ? (
        <DancerMenu
          dancers={doc.dancers.filter((d) => dancerMenu.ids.includes(d.id))}
          x={dancerMenu.x}
          y={dancerMenu.y}
          onClose={() => close("dancerMenu")}
          onColor={(color) => dancers.recolor(dancerMenu.ids, color)}
          onRename={dancers.rename}
          onRemove={() => void dancers.remove(dancerMenu.ids)}
          onPose3d={canEdit ? () => pose.open(dancerMenu.ids) : undefined}
        />
      ) : null}

      {panel ? (
        <EditorSheet
          title={t(PANEL_TITLE[panel.name])}
          count={panel.name === "dancers" ? doc.dancers.length : undefined}
          side={panel.name === "backups" ? "right" : "left"}
          tall={panel.name === "dancers"}
          onClose={() => close("panel")}
        >
          {panel.name === "backups" ? (
            <>
              {save.stuck ? <SaveAlert save={save} /> : null}
              <BackupPanel
                choreoId={choreoId}
                canEdit={canEdit}
                modal={modal}
                flushSave={save.flush}
                getVersion={save.getVersion}
                onRestored={save.showRestored}
              />
            </>
          ) : panel.name === "dancers" ? (
            <DancerPanel
              doc={doc}
              members={members}
              selectedIds={selection.ids}
              canEdit={editMode}
              onSelectDancer={selection.pick}
              onSelectIds={selection.set}
              onSetCenter={(index, id) => commit(setFormationCenter(doc, index, id))}
              onRename={dancers.rename}
              onColor={dancers.recolor}
              onRemove={(ids) => void dancers.remove(ids)}
              onAddMembers={dancers.addMembers}
              onAddGuest={dancers.addGuest}
            />
          ) : (
            <StageSettings
              stage={doc.stage}
              canEdit={editMode}
              flipped={view.flipped}
              onToggleFlipped={view.toggle.flipped}
              onResize={(stage) => commit(resizeStage(doc, stage))}
              onStartMarking={onStartMarking}
              onClearMarks={() => commit(setMarks(doc, []))}
              onDelete={onTrash}
            />
          )}
        </EditorSheet>
      ) : null}
    </>
  );
};

export default EditorModals;
