import React, { useEffect, useState } from "react";
import { DEFAULT_HISTORY } from "../MainPage/historyContent";

const MAX_YEARS = 60;
const MAX_ITEMS = 30;

/** 편집용: 한 연도의 항목을 줄바꿈으로 이은 글 */
const toDraft = (history) =>
  history.map((block) => ({ year: block.year, text: block.items.join("\n") }));

const toHistory = (draft) =>
  draft
    .map((block) => ({
      year: block.year.trim(),
      items: block.text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    }))
    .filter((block) => block.year && block.items.length > 0);

const sameHistory = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 메인 '주요 행적' 편집. 연도 하나에 칸 하나, 항목은 한 줄에 하나.
 * savedHistory: 지금 저장된 값 (없으면 기본 문구), onSave(history): 저장
 */
export default function AdminHistoryEditor({ savedHistory, onSave }) {
  const [draft, setDraft] = useState(() => toDraft(savedHistory));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(toDraft(savedHistory));
  }, [savedHistory]);

  const cleaned = toHistory(draft);
  const changed = !sameHistory(cleaned, savedHistory) || cleaned.length !== draft.length;
  const tooMany = cleaned.some((block) => block.items.length > MAX_ITEMS);

  const update = (index, key, value) =>
    setDraft((prev) => prev.map((block, i) => (i === index ? { ...block, [key]: value } : block)));
  const move = (index, delta) =>
    setDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const remove = (index) => setDraft((prev) => prev.filter((_, i) => i !== index));
  const addYear = () =>
    setDraft((prev) => [...prev, { year: String(new Date().getFullYear()), text: "" }]);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(cleaned);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ol className="aSet__rules aSet__history">
        {draft.map((block, index) => {
          const lineCount = block.text.split("\n").filter((line) => line.trim()).length;
          return (
            <li key={index} className="aSet__historyYear">
              <div className="aSet__historyHead">
                <input
                  type="text"
                  className="aSet__input aSet__historyYearInput"
                  value={block.year}
                  onChange={(event) => update(index, "year", event.target.value)}
                  maxLength={30}
                  placeholder="연도 (예: 2027)"
                  aria-label={`${index + 1}번째 연도`}
                />
                <span className="aSet__historyCount" data-over={lineCount > MAX_ITEMS || undefined}>
                  {lineCount}개
                </span>
                <div className="aSet__ruleTools">
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0}
                    aria-label={`${block.year || "연도"} 위로`}>↑</button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === draft.length - 1}
                    aria-label={`${block.year || "연도"} 아래로`}>↓</button>
                  <button type="button" onClick={() => remove(index)}
                    aria-label={`${block.year || "연도"} 지우기`}>✕</button>
                </div>
              </div>
              <textarea
                className="aSet__input aSet__ruleText"
                value={block.text}
                onChange={(event) => update(index, "text", event.target.value)}
                rows={Math.min(8, Math.max(3, lineCount + 1))}
                placeholder={"한 줄에 하나씩\n예: 봄축제 끼페스티벌 1위 대상"}
                aria-label={`${block.year || "연도"} 행적`}
              />
            </li>
          );
        })}
      </ol>
      <div className="aSet__actions aSet__actions--split">
        <div className="aSet__actionsLeft">
          <button type="button" className="aSet__add" onClick={addYear} disabled={draft.length >= MAX_YEARS}>
            + 연도 추가
          </button>
          <button type="button" className="aSet__ghost" onClick={() => setDraft(toDraft(DEFAULT_HISTORY))}>
            기본 문구로
          </button>
        </div>
        <button
          type="button"
          className="aSet__save"
          onClick={() => void save()}
          disabled={saving || !changed || cleaned.length === 0 || tooMany}
        >
          {saving ? "저장 중…" : "저장"}
        </button>
      </div>
      {tooMany ? (
        <p className="aSet__desc aSet__warn">한 연도에 {MAX_ITEMS}개까지 적을 수 있어요.</p>
      ) : null}
    </>
  );
}
