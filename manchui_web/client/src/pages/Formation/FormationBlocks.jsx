import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IoArrowBack } from "react-icons/io5";
import { fetchBlocks, unblock } from "../../api/formationModerationApi";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import FormationHeader from "./FormationHeader";

const blocksKey = ["formation", "blocks"];

/** 댓글에서 차단한 사람: 보고 풀기 (앱 BlocksScreen.tsx 와 같은 것) */
const FormationBlocks = () => {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({ queryKey: blocksKey, queryFn: fetchBlocks, refetchOnMount: "always" });
  const [busy, setBusy] = useState(false);

  const release = async (block) => {
    setBusy(true);
    try {
      await unblock(block._id);
      queryClient.setQueryData(blocksKey, (now) => now?.filter((b) => b._id !== block._id));
      // 다시 보여야 할 댓글이 있다
      void queryClient.invalidateQueries({ queryKey: ["formationComments"] });
    } catch (error) {
      await modal(error.response?.data?.message ?? "차단을 풀지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <FormationHeader />
      <main className="fmHome fmTrash">
        <div className="fmHome__head">
          <button type="button" className="fmHome__back" onClick={() => nav("/formation")} aria-label="목록으로">
            <IoArrowBack aria-hidden />
          </button>
          <h1 className="fmHome__teamName">차단한 사람</h1>
        </div>
        <p className="fmTrash__hint">차단한 사람의 댓글은 나에게 보이지 않아요. 그 사람은 내 대형에 댓글을 남길 수 없어요.</p>
        {isError ? (
          <p className="fmHome__empty">차단한 사람을 불러오지 못했어요.</p>
        ) : !data ? (
          <p className="fmHome__empty">불러오는 중…</p>
        ) : data.length === 0 ? (
          <p className="fmHome__empty">차단한 사람이 없어요.</p>
        ) : (
          <ul className="fmTrash__list fmTrash__section">
            {data.map((block) => (
              <li key={block._id} className="fmTrash__item fmTrash__item--short">
                <p className="fmTrash__name fmTrash__info">{block.name}</p>
                <div className="fmTrash__actions">
                  <button type="button" className="fmTrash__btn" disabled={busy} onClick={() => void release(block)}>
                    차단 풀기
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
};

export default FormationBlocks;
