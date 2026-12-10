import React, { useState } from "react";
import { OptionCard, OptionSheet } from "./OptionTiles";
import {
  buildShareFile,
  SHEET_PAGE_SIZE,
  canvasToBlob,
  drawFormationPages,
  safeFileName,
  saveBlob,
  saveBlobs,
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
const ExportSheet = ({ doc, onClose, modal, anchor = null, flipped = false }) => {
  const [names, setNames] = useState(true);
  const [notes, setNotes] = useState(true);
  const [dark, setDark] = useState(true);
  const [audienceTop, setAudienceTop] = useState(flipped);
  const pages = Math.ceil(doc.formations.length / SHEET_PAGE_SIZE);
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
      const sheets = drawFormationPages(doc, { names, notes, dark, flipped: audienceTop });
      const items = [];
      for (const s of sheets) {
        items.push({
          blob: await canvasToBlob(s.canvas),
          name: sheets.length > 1 ? `${base} (${s.from + 1}-${s.to}).png` : `${base}.png`,
        });
      }
      await saveBlobs(items);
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
          <Switch label="다크" checked={dark} onChange={setDark} />
          <Switch label="관객 위" checked={audienceTop} onChange={setAudienceTop} />
        </div>
        <button
          type="button"
          className="fmExport__btn"
          onClick={saveImage}
          disabled={busy != null}
        >
          {busy === "image" ? "만드는 중…" : pages > 1 ? `이미지 ${pages}장 저장` : "이미지 저장"}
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
