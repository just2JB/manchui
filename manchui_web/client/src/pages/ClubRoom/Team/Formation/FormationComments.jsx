import React, { useEffect, useRef, useState } from "react";
import { IoArrowUp, IoTrashOutline } from "react-icons/io5";
import UserAvatar from "../../../../components/UserAvatar/UserAvatar";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import { timeAgo } from "./timeAgo";

const TEXT_MAX = 500; // 서버 COMMENT_TEXT_MAX
const NONE = [];

/** 한 대형의 댓글: 볼 수 있는 사람은 누구나 남기고, 쓴 사람과 편집할 수 있는 사람이 지운다 */
const FormationComments = ({ comments, formationId, draft, onDraft }) => {
  const modal = useManchuiModal();
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const list = comments.byFormation.get(formationId) ?? NONE;

  const run = async (work, failText) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      await modal(error.response?.data?.message ?? failText);
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    void run(async () => {
      await comments.add(formationId, text);
      onDraft("");
    }, "댓글을 남기지 못했어요.");
  };
  const remove = async (id) => {
    if (await modal("댓글을 지울까요?", "confirm")) await run(() => comments.remove(id), "댓글을 지우지 못했어요.");
  };

  // 새 댓글은 맨 아래에 붙는다
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [list.length]);

  return (
    <>
      <div className="fmMemo__list fmMemo__list--comments" ref={listRef}>
        {comments.problem ? (
          <div className="fmMemo__empty" role="alert">
            <p>{comments.problem}</p>
            <button type="button" className="fmPanel__linkBtn" onClick={() => void comments.reload()}>
              다시 시도
            </button>
          </div>
        ) : list.length === 0 ? (
          <p className="fmMemo__empty">{comments.loaded ? "아직 댓글이 없어요" : "불러오는 중…"}</p>
        ) : (
          list.map((c) => (
            <article key={c._id} className={`fmMemo__item${c.mine ? " fmMemo__item--mine" : ""}`}>
              <UserAvatar
                className="fmMemo__avatar"
                size={30}
                user={{ _id: c.authorId, username: c.authorName, avatarVersion: c.authorAvatarVersion }}
              />
              <div className="fmMemo__body">
                <div className="fmMemo__meta">
                  <strong>{c.authorName || "알 수 없음"}</strong>
                  <span>{timeAgo(c.createdAt)}</span>
                  {c.canDelete ? (
                    <button type="button" className="fmMemo__del" disabled={busy} onClick={() => void remove(c._id)} aria-label="댓글 지우기">
                      <IoTrashOutline aria-hidden />
                    </button>
                  ) : null}
                </div>
                <p className="fmMemo__text">{c.text}</p>
              </div>
            </article>
          ))
        )}
      </div>
      <form
        className="fmMemo__composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          className="fmMemo__input"
          value={draft}
          maxLength={TEXT_MAX}
          rows={Math.min(4, Math.max(1, draft.split("\n").length))}
          placeholder="댓글 남기기"
          aria-label="댓글"
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button type="submit" className="fmMemo__send" disabled={!draft.trim() || busy} aria-label="댓글 남기기">
          <IoArrowUp aria-hidden />
        </button>
      </form>
    </>
  );
};

export default FormationComments;
