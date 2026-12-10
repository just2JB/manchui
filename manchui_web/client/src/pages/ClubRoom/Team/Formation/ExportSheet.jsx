import React, { useState } from "react";
import { OptionCard, OptionSheet } from "./OptionTiles";
import {
  buildShareFile,
  canvasToBlob,
  drawFormationSheet,
  safeFileName,
  saveBlob,
} from "./formationShare";

const Switch = ({ label, checked, onChange }) => (
  <label className={`fmPill${checked ? " fmPill--on" : ""}`}>
    <span className="fmPill__text">{label}</span>
    <input
      type="checkbox"
      role="switch"
      className="fmPill__input"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
    <span className="fmPill__track" aria-hidden="true">
      <span className="fmPill__thumb" />
    </span>
  </label>
);

/** 내보내기: 정리표 이미지 · 데이터 파일 */
const ExportSheet = ({ doc, onClose, modal, anchor = null }) => {
  const [names, setNames] = useState(true);
  const [notes, setNotes] = useState(true);
  const [busy, setBusy] = useState(null);
  const base = safeFileName(doc.title);

  const run = async (kind, job) => {
    if (busy) return;
    setBusy(kind);
    try {
      await job();
    } catch (error) {
      await modal?.(error?.message || "내보내지 못했어요.");
    } finally {
      setBusy(null);
    }
  };

  const saveImage = () =>
    run("image", async () => {
      const blob = await canvasToBlob(
        drawFormationSheet(doc, { names, notes }),
      );
      await saveBlob(blob, `${base}.png`);
    });
  const saveFile = () =>
    run("file", async () => {
      const blob = new Blob([JSON.stringify(buildShareFile(doc), null, 2)], {
        type: "application/json",
      });
      await saveBlob(blob, `${base}.json`);
    });

  return (
    <OptionSheet title="내보내기" onClose={onClose} anchor={anchor} drop>
      <OptionCard title="정리표 이미지">
        <div className="fmExport__opts">
          <Switch label="이름" checked={names} onChange={setNames} />
          <Switch label="메모" checked={notes} onChange={setNotes} />
        </div>
        <button
          type="button"
          className="fmExport__btn"
          onClick={saveImage}
          disabled={busy != null}
        >
          {busy === "image" ? "만드는 중…" : "이미지 저장"}
        </button>
      </OptionCard>
      <OptionCard title="데이터 파일">
        <button
          type="button"
          className="fmExport__btn"
          onClick={saveFile}
          disabled={busy != null}
        >
          {busy === "file" ? "만드는 중…" : "파일 저장"}
        </button>
      </OptionCard>
    </OptionSheet>
  );
};

export default ExportSheet;
