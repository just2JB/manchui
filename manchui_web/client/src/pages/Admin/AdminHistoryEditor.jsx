import React, { useEffect, useMemo, useState } from "react";
import { IoArrowDown, IoArrowUp, IoClose } from "react-icons/io5";
import { DEFAULT_HISTORY, HISTORY_VISIBLE_YEARS, splitAwardHighlights } from "../MainPage/historyContent";
import {
  MAX_ITEM_LENGTH,
  MAX_ITEMS,
  MAX_YEAR_LENGTH,
  addItem,
  cleanHistory,
  moveItem,
  normalizeHistory,
  removeItem,
  removeYear,
  renameYear,
  sameHistory,
  updateItem,
} from "./adminHistoryModel";

const Highlighted = ({ text }) =>
  splitAwardHighlights(text).map((part, i) => (part.strong ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>));

/** 누르면 그 자리에서 고치는 글 (Enter · 바깥 누르기 = 반영, Esc = 취소) */
function InlineText({ value, onCommit, className, label, maxLength, children }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  if (!editing) {
    return (
      <button
        type="button"
        className={className}
        onClick={() => {
          setText(value);
          setEditing(true);
        }}
        aria-label={`${label} 고치기`}
      >
        {children ?? value}
      </button>
    );
  }
  const finish = (commit) => {
    setEditing(false);
    if (commit && text.trim() && text !== value) onCommit(text);
  };
  return (
    <input
      type="text"
      className={`aSet__input ${className}--edit`}
      value={text}
      maxLength={maxLength}
      autoFocus
      aria-label={label}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) finish(true);
        if (event.key === "Escape") finish(false);
      }}
    />
  );
}

/**
 * 메인 '주요 행적' 편집.
 * 맨 위 한 줄로 바로 추가 → 최근 연도부터 한 줄씩 보며 눌러서 고치기 · 옮기기 · 지우기 → 아래 막대에서 한 번에 저장.
 * 연도 순서는 숫자로 자동 정렬 (메인은 오래된 연도부터, 최근 5개만 펼침).
 */
export default function AdminHistoryEditor({ savedHistory, onSave }) {
  const saved = useMemo(() => normalizeHistory(savedHistory), [savedHistory]);
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const thisYear = String(new Date().getFullYear());
  const [quickYear, setQuickYear] = useState(thisYear);
  const [quickText, setQuickText] = useState("");

  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const cleaned = cleanHistory(draft);
  const changed = !sameHistory(cleaned, cleanHistory(saved));
  const overYear = draft.find((block) => block.items.length > MAX_ITEMS);
  const newestFirst = [...draft].reverse();

  const addQuick = (event) => {
    event.preventDefault();
    if (!quickText.trim() || !quickYear.trim()) return;
    setDraft((prev) => addItem(prev, quickYear, quickText));
    setQuickText("");
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave(cleaned);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="aHist">
      <form className="aHist__quick" onSubmit={addQuick}>
        <input
          type="text"
          className="aSet__input aHist__quickYear"
          list="aHistYears"
          value={quickYear}
          maxLength={MAX_YEAR_LENGTH}
          onChange={(event) => setQuickYear(event.target.value)}
          aria-label="연도"
        />
        <datalist id="aHistYears">
          {newestFirst.map((block) => (
            <option key={block.year} value={block.year} />
          ))}
        </datalist>
        <input
          type="text"
          className="aSet__input aHist__quickText"
          value={quickText}
          maxLength={MAX_ITEM_LENGTH}
          onChange={(event) => setQuickText(event.target.value)}
          placeholder="새 행적 (예: 가을축제 동아리 공연 1위 대상)"
          aria-label="새 행적"
        />
        <button type="submit" className="aSet__save" disabled={!quickText.trim() || !quickYear.trim()}>
          추가
        </button>
      </form>

      <ol className="aHist__years">
        {newestFirst.map((block, order) => (
          <li key={block.year} className="aHist__year">
            <div className="aHist__yearHead">
              <InlineText
                value={block.year}
                className="aHist__yearName"
                label={`${block.year} 연도 이름`}
                maxLength={MAX_YEAR_LENGTH}
                onCommit={(next) => setDraft((prev) => renameYear(prev, block.year, next))}
              />
              <span className="aHist__meta" data-over={block.items.length > MAX_ITEMS || undefined}>
                {block.items.length}개{order >= HISTORY_VISIBLE_YEARS ? " · 메인 '더 보기' 안" : ""}
              </span>
              <button
                type="button"
                className="aHist__icon"
                onClick={() => setDraft((prev) => removeYear(prev, block.year))}
                aria-label={`${block.year} 통째로 지우기`}
                title="연도 지우기"
              >
                <IoClose aria-hidden />
              </button>
            </div>
            <ul className="aHist__items">
              {block.items.map((item, index) => (
                <li key={`${index}-${item}`} className="aHist__item">
                  <InlineText
                    value={item}
                    className="aHist__text"
                    label={`${block.year} ${index + 1}번째 행적`}
                    maxLength={MAX_ITEM_LENGTH}
                    onCommit={(next) => setDraft((prev) => updateItem(prev, block.year, index, next))}
                  >
                    {item.trim() ? <Highlighted text={item} /> : <span className="aHist__placeholder">빈 줄</span>}
                  </InlineText>
                  <div className="aHist__tools">
                    <button
                      type="button"
                      className="aHist__icon"
                      onClick={() => setDraft((prev) => moveItem(prev, block.year, index, -1))}
                      disabled={index === 0}
                      aria-label="위로"
                    >
                      <IoArrowUp aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="aHist__icon"
                      onClick={() => setDraft((prev) => moveItem(prev, block.year, index, 1))}
                      disabled={index === block.items.length - 1}
                      aria-label="아래로"
                    >
                      <IoArrowDown aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="aHist__icon"
                      onClick={() => setDraft((prev) => removeItem(prev, block.year, index))}
                      aria-label="지우기"
                    >
                      <IoClose aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <div className="aHist__foot">
        <button type="button" className="aSet__ghost" onClick={() => setDraft(normalizeHistory(DEFAULT_HISTORY))}>
          기본 문구로
        </button>
      </div>

      {changed || saving ? (
        <div className="aHist__bar" role="status">
          <span>{overYear ? `${overYear.year}: 한 연도에 ${MAX_ITEMS}개까지` : "저장 안 한 변경이 있어요"}</span>
          <button type="button" className="aSet__ghost" onClick={() => setDraft(saved)} disabled={saving}>
            되돌리기
          </button>
          <button
            type="button"
            className="aSet__save"
            onClick={() => void save()}
            disabled={saving || cleaned.length === 0 || Boolean(overYear)}
          >
            {saving ? "저장 중…" : "저장"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
