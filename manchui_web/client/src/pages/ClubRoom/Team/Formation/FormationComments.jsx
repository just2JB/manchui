import React, { useCallback, useEffect, useRef, useState } from "react";
import { IoArrowUp, IoEllipsisHorizontal, IoFlagOutline, IoPersonRemoveOutline, IoTrashOutline } from "react-icons/io5";
import UserAvatar from "../../../../components/UserAvatar/UserAvatar";
import { useManchuiModal } from "../../../../hooks/ManchuiModal";
import StageMenu from "./StageMenu";
import { timeAgo } from "./timeAgo";

const TEXT_MAX = 500; // 서버 COMMENT_TEXT_MAX
const NONE = [];
const nameOf = (c) => c.authorName || "알 수 없음";

/** 한 대형의 댓글: 볼 수 있는 사람은 누구나 남기고, 쓴 사람과 편집할 수 있는 사람이 지운다. 남의 댓글은 신고 · 차단할 수 있다 */
const FormationComments = ({ comments, formationId, draft, onDraft }) => {
  const modal = useManchuiModal();
  const [busy, setBusy] = useState(false);
  /** 신고 · 차단 메뉴를 연 댓글과 누른 자리 */
  const [menu, setMenu] = useState(null);
  const closeMenu = useCallback(() => setMenu(null), []);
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

  const report = (id) =>
    run(async () => {
      await comments.report(id);
      await modal("신고했어요.\n이 댓글은 이제 보이지 않아요. 운영자가 확인하고 처리할게요.");
    }, "신고하지 못했어요.");
  const block = async (id, name) => {
    if (!(await modal(`${name} 님을 차단할까요?\n이 사람의 댓글이 모두 보이지 않아요. 내 계정의 '차단한 사람'에서 풀 수 있어요.`, "confirm"))) return;
    await run(() => comments.block(id), "차단하지 못했어요.");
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
                  <strong>{nameOf(c)}</strong>
                  <span>{timeAgo(c.createdAt)}</span>
                  {c.canDelete ? (
                    <button type="button" className="fmMemo__del" disabled={busy} onClick={() => void remove(c._id)} aria-label="댓글 지우기">
                      <IoTrashOutline aria-hidden />
                    </button>
                  ) : null}
                  {c.mine ? null : (
                    <button
                      type="button"
                      className="fmMemo__del"
                      disabled={busy}
                      onClick={(e) => {
                        const spot = e.currentTarget.getBoundingClientRect();
                        setMenu({ comment: c, x: spot.left + spot.width / 2, y: spot.top + spot.height / 2 });
                      }}
                      aria-haspopup="menu"
                      aria-label={`${nameOf(c)} 댓글 신고 · 차단`}
                    >
                      <IoEllipsisHorizontal aria-hidden />
                    </button>
                  )}
                </div>
                <p className="fmMemo__text">{c.text}</p>
              </div>
            </article>
          ))
        )}
      </div>
      {menu ? (
        <StageMenu
          x={menu.x}
          y={menu.y}
          label="댓글 메뉴"
          onClose={closeMenu}
          items={[
            { key: "report", icon: <IoFlagOutline aria-hidden />, label: "신고하기", onClick: () => void report(menu.comment._id) },
            {
              key: "block",
              icon: <IoPersonRemoveOutline aria-hidden />,
              label: "차단하기",
              onClick: () => void block(menu.comment._id, nameOf(menu.comment)),
            },
          ]}
        />
      ) : null}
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
