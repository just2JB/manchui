import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IoTrashOutline } from "react-icons/io5";
import {
  addFormationComment,
  deleteFormationComment,
} from "../../../../api/choreographyApi";
import EditorSheet from "./EditorSheet";
import { formationLabel } from "./formationModel";
import { commentsKey } from "./useFormationComments";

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

/** 한 대형의 댓글 창 */
const FormationComments = ({ choreoId, formation, index, comments, modal, onClose }) => {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: commentsKey(choreoId) });
  const add = useMutation({
    mutationFn: (value) => addFormationComment(choreoId, formation.id, value),
    onSuccess: () => {
      setText("");
      void refresh();
    },
    onError: (error) => void modal?.(error.response?.data?.message ?? "댓글을 남기지 못했어요."),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteFormationComment(choreoId, id),
    onSuccess: () => void refresh(),
    onError: (error) => void modal?.(error.response?.data?.message ?? "댓글을 지우지 못했어요."),
  });
  const submit = () => {
    const value = text.trim();
    if (value && !add.isPending) add.mutate(value);
  };

  return (
    <EditorSheet title={`${index + 1}. ${formationLabel(formation, index)}`} side="right" onClose={onClose}>
      <ul className="fmCmt__list">
        {comments.map((c) => (
          <li key={c._id} className="fmCmt">
            <div className="fmCmt__head">
              <strong>{c.authorName || "알 수 없음"}</strong>
              <span>{timeAgo(c.createdAt)}</span>
              {c.canDelete ? (
                <button
                  type="button"
                  className="fmCmt__del"
                  onClick={async () => {
                    if (await modal?.("댓글을 지울까요?", "confirm")) remove.mutate(c._id);
                  }}
                  aria-label="댓글 지우기"
                >
                  <IoTrashOutline aria-hidden />
                </button>
              ) : null}
            </div>
            <p className="fmCmt__text">{c.text}</p>
          </li>
        ))}
      </ul>
      <form
        className="fmCmt__form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          className="fmCmt__input"
          value={text}
          maxLength={500}
          rows={Math.min(5, Math.max(2, text.split("\n").length))}
          placeholder="댓글"
          aria-label="댓글"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="submit" className="fmCmt__send" disabled={!text.trim() || add.isPending}>
          {add.isPending ? "…" : "남기기"}
        </button>
      </form>
    </EditorSheet>
  );
};

export default FormationComments;
