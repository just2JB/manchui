import React, { useEffect, useState } from "react";
import { IoChevronBack, IoChevronForward } from "react-icons/io5";
import { OptionCard, OptionSheet } from "./OptionTiles";
import {
  buildShareFile,
  canvasToBlob,
  drawFormationPages,
  drawFormationSheet,
  sheetPages,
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
const ExportSheet = ({ doc, onClose, modal, anchor = null, flipped = false, comments = null }) => {
  const [names, setNames] = useState(true);
  const [notes, setNotes] = useState(true);
  const [dark, setDark] = useState(true);
  const hasMarks = (doc.stage.marks ?? []).length > 0;
  const [marks, setMarks] = useState(true);
  const [audienceTop, setAudienceTop] = useState(flipped);
  const ranges = sheetPages(doc.formations.length);
  const pages = ranges.length;
  const [busy, setBusy] = useState(null);
  const base = safeFileName(doc.title);

  // 미리보기: 고른 옵션으로 한 장씩
  const [previewPage, setPreviewPage] = useState(0);
  const [preview, setPreview] = useState(null);
  const page = Math.min(previewPage, pages - 1);
  // 새 그림이 나오면 그때 앞의 것을 버린다 (바꾸는 동안 빈칸이 안 보이게)
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      const { from, to } = ranges[page];
      const canvas = drawFormationSheet(doc, { names, notes, comments, marks, dark, flipped: audienceTop, from, to, page: page + 1, pages });
      canvas.toBlob((blob) => {
        if (!alive || !blob) return;
        setPreview(URL.createObjectURL(blob));
      }, "image/png");
    }, 60);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ranges 는 doc 에서 나온다
  }, [doc, names, notes, comments, marks, dark, audienceTop, page, pages]);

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
      const sheets = drawFormationPages(doc, { names, notes, comments, marks, dark, flipped: audienceTop });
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
        <div className="fmExport__preview">
          {preview ? <img src={preview} alt="정리표 미리보기" /> : <span className="fmExport__loading">…</span>}
        </div>
        {pages > 1 ? (
          <div className="fmExport__pager">
            <button
              type="button"
              className="fmIconBtn"
              onClick={() => setPreviewPage(Math.max(0, page - 1))}
              disabled={page === 0}
              aria-label="이전 장"
            >
              <IoChevronBack aria-hidden />
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button
              type="button"
              className="fmIconBtn"
              onClick={() => setPreviewPage(Math.min(pages - 1, page + 1))}
              disabled={page >= pages - 1}
              aria-label="다음 장"
            >
              <IoChevronForward aria-hidden />
            </button>
          </div>
        ) : null}
        <div className="fmExport__opts">
          <Switch label="이름" checked={names} onChange={setNames} />
          <Switch label="댓글" checked={notes} onChange={setNotes} />
          {hasMarks ? <Switch label="마킹" checked={marks} onChange={setMarks} /> : null}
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
