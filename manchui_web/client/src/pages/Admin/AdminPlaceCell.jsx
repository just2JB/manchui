import React, { useEffect, useRef, useState } from "react";
import { IoCheckmark, IoClose } from "react-icons/io5";

/**
 * 표 칸 안에서 바로 연습실 바꾸기.
 * Enter 저장, Esc 취소.
 * 빈 칸으로 저장하면 미정으로 되돌린다.
 */
export default function AdminPlaceCell({
  value = "",
  busy = false,
  onSave,
  onCancel,
}) {
  const [draft, setDraft] = useState(value);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const save = (next) => onSave(String(next ?? "").trim());

  return (
    <span className="aPlaceCell">
      <input
        ref={inputRef}
        type="text"
        className="aPlaceCell__input"
        value={draft}
        autoComplete="off"
        maxLength={40}
        disabled={busy}
        placeholder="연습실 (비우면 미정)"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            save(draft);
          }
          if (event.key === "Escape") onCancel();
        }}
        aria-label="연습실"
      />
      <button
        type="button"
        className="aPlaceCell__btn aPlaceCell__btn--ok"
        onClick={() => save(draft)}
        disabled={busy}
        aria-label="저장"
      >
        <IoCheckmark aria-hidden />
      </button>
      <button
        type="button"
        className="aPlaceCell__btn"
        onClick={onCancel}
        disabled={busy}
        aria-label="취소"
      >
        <IoClose aria-hidden />
      </button>
    </span>
  );
}
