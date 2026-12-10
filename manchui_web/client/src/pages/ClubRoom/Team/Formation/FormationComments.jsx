import React, { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IoArrowUp, IoClose, IoTrashOutline } from "react-icons/io5";
import {
  addFormationComment,
  deleteFormationComment,
} from "../../../../api/choreographyApi";
import { OptionSheet } from "./OptionTiles";
import { formationLabel } from "./formationModel";
import { commentsKey } from "./useFormationComments";
import UserAvatar from "../../../../components/UserAvatar/UserAvatar";

function timeAgo(value) {
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.floor(Math.max(0, Date.now() - t) / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return new Date(t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 한 대형의 메모 (팀원 누구나 남기고, 쓴 사람 · 편집 권한자가 지운다) */
const FormationComments = ({ choreoId, formation, index, comments, modal, anchor = null, drop = false, onClose }) => {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const listRef = useRef(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: commentsKey(choreoId) });
  const add = useMutation({
    mutationFn: (value) => addFormationComment(choreoId, formation.id, value),
    onSuccess: () => {
      setText("");
      void refresh();
    },
    onError: (error) => void modal?.(error.response?.data?.message ?? "메모를 남기지 못했어요."),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteFormationComment(choreoId, id),
    onSuccess: () => void refresh(),
    onError: (error) => void modal?.(error.response?.data?.message ?? "메모를 지우지 못했어요."),
  });
  const submit = () => {
    const value = text.trim();
    if (value && !add.isPending) add.mutate(value);
  };
  // 새 메모가 생기면 맨 아래로
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [comments.length]);

  return (
    <OptionSheet title="메모" onClose={onClose} anchor={anchor} drop={drop}>
      <div className="fmMemo">
        <header className="fmMemo__head">
          <span className="fmMemo__num">{index + 1}</span>
          <strong className="fmMemo__title">{formationLabel(formation, index)}</strong>
          <button type="button" className="fmMemo__close" onClick={onClose} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </header>

        <div className="fmMemo__list" ref={listRef}>
          {comments.length === 0 ? (
            <p className="fmMemo__empty">아직 메모가 없어요</p>
          ) : (
            comments.map((c) => (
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
                      <button
                        type="button"
                        className="fmMemo__del"
                        onClick={async () => {
                          if (await modal?.("메모를 지울까요?", "confirm")) remove.mutate(c._id);
                        }}
                        aria-label="메모 지우기"
                      >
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
            submit();
          }}
        >
          <textarea
            className="fmMemo__input"
            value={text}
            maxLength={500}
            rows={Math.min(4, Math.max(1, text.split("\n").length))}
            placeholder="메모 남기기"
            aria-label="메모"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <button
            type="submit"
            className="fmMemo__send"
            disabled={!text.trim() || add.isPending}
            aria-label="남기기"
          >
            <IoArrowUp aria-hidden />
          </button>
        </form>
      </div>
    </OptionSheet>
  );
};

export default FormationComments;
