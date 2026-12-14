import React, { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_HISTORY, HISTORY_VISIBLE_YEARS, splitAwardHighlights } from "../MainPage/historyContent";
import { cleanHistory, historyToText, normalizeHistory, parseHistoryText, sameHistory } from "./adminHistoryModel";

const Highlighted = ({ text }) =>
  splitAwardHighlights(text).map((part, i) => (part.strong ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>));

/**
 * 메인 '주요 행적' 편집: 메모장처럼 한 칸에 쓰고, 옆(폰은 아래)에서 메인 순서대로 미리 본다.
 * 연도 줄(2026) 아래에 한 줄씩. 최근 연도를 위에 쓰고, 저장은 오래된 연도부터 (메인은 최근 5개만 펼침).
 */
export default function AdminHistoryEditor({ savedHistory, onSave }) {
  const saved = useMemo(() => cleanHistory(normalizeHistory(savedHistory)), [savedHistory]);
  const savedText = useMemo(() => historyToText(saved), [saved]);
  const [text, setText] = useState(savedText);
  const [saving, setSaving] = useState(false);
  const areaRef = useRef(null);

  useEffect(() => {
    setText(savedText);
  }, [savedText]);

  const { history, errors } = useMemo(() => parseHistoryText(text), [text]);
  const changed = !sameHistory(history, saved);
  const hidden = Math.max(0, history.length - HISTORY_VISIBLE_YEARS);
  const lineCount = text.split("\n").length;

  /** 바꾼 글을 넣고 커서를 그 자리에 */
  const replaceText = (next, caretStart, caretEnd = caretStart) => {
    setText(next);
    requestAnimationFrame(() => {
      const area = areaRef.current;
      if (!area) return;
      area.focus();
      area.setSelectionRange(caretStart, caretEnd);
    });
  };

  /** 올해 연도 줄 바로 아래에 빈 줄을 만들고 커서를 둔다 (올해 줄이 없으면 맨 위에 새로) */
  const addThisYear = () => {
    const year = String(new Date().getFullYear());
    const lines = text.split("\n");
    const at = lines.findIndex((line) => line.trim() === year || line.trim() === `${year}년`);
    if (at >= 0) {
      lines.splice(at + 1, 0, "");
      replaceText(lines.join("\n"), lines.slice(0, at + 1).join("\n").length + 1);
      return;
    }
    replaceText(text.trim() ? `${year}\n\n\n${text}` : `${year}\n`, year.length + 1);
  };

  /** 고른 글자를 **굵게** (한 줄 안에서만) */
  const boldSelection = () => {
    const area = areaRef.current;
    if (!area) return;
    const { selectionStart: start, selectionEnd: end } = area;
    const picked = text.slice(start, end);
    if (!picked.trim() || picked.includes("\n")) return;
    replaceText(`${text.slice(0, start)}**${picked}**${text.slice(end)}`, start + 2, end + 2);
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave(history);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="aHist">
      <div className="aHist__grid">
        <div className="aHist__write">
          <div className="aHist__tools">
            <button type="button" className="aSet__ghost" onClick={addThisYear}>
              올해 행적 추가
            </button>
            <button
              type="button"
              className="aSet__ghost"
              onMouseDown={(event) => event.preventDefault()}
              onClick={boldSelection}
              title="고른 글자를 굵게 (Ctrl+B)"
            >
              <strong>굵게</strong>
            </button>
          </div>
          <textarea
            ref={areaRef}
            className="aSet__input aHist__area"
            value={text}
            rows={Math.min(28, Math.max(12, lineCount + 1))}
            spellCheck={false}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
                event.preventDefault();
                boldSelection();
              }
            }}
            aria-label="주요 행적: 연도 줄 아래에 한 줄씩"
            aria-describedby="aHistHelp"
            aria-invalid={errors.length > 0 || undefined}
          />
          <p id="aHistHelp" className="aHist__help">
            연도는 숫자만 한 줄 (2026 · 2012~2022), 그 아래 한 줄에 행적 하나. 대상 · 우수상 · 장려상 · 대표는 저절로 굵게, 다른 말은
            고르고 &lsquo;굵게&rsquo;.
          </p>
          {errors.length ? (
            <ul className="aHist__errors" role="alert">
              {errors.map((error) => (
                <li key={`${error.line}-${error.message}`}>
                  {error.line ? `${error.line}번째 줄: ` : ""}
                  {error.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <section className="aHist__preview" aria-label="메인 미리보기">
          <p className="aHist__previewHead">메인 미리보기</p>
          {hidden ? (
            <p className="aHist__hidden">
              &lsquo;더 보기&rsquo; 안: {history.slice(0, hidden).map((block) => block.year).join(" · ")}
            </p>
          ) : null}
          {history.length ? (
            <ol className="aHist__years">
              {history.slice(hidden).map((block) => (
                <li key={block.year}>
                  <h4>{block.year}</h4>
                  <ul>
                    {block.items.map((item, index) => (
                      <li key={`${index}-${item}`}>
                        <Highlighted text={item} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          ) : (
            <p className="aHist__empty">아직 쓴 행적이 없어요.</p>
          )}
        </section>
      </div>

      <div className="aHist__foot">
        <button type="button" className="aSet__ghost" onClick={() => setText(historyToText(DEFAULT_HISTORY))}>
          기본 문구로
        </button>
      </div>

      {changed || saving ? (
        <div className="aHist__bar" role="status">
          <span>{errors.length ? "빨간 줄을 고쳐야 저장할 수 있어요" : "저장 안 한 변경이 있어요"}</span>
          <button type="button" className="aSet__ghost" onClick={() => setText(savedText)} disabled={saving}>
            되돌리기
          </button>
          <button
            type="button"
            className="aSet__save"
            onClick={() => void save()}
            disabled={saving || history.length === 0 || errors.length > 0}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
