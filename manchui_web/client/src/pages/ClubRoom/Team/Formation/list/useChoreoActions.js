import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { copyChoreography } from "../../../../../api/choreographyApi";
import { useManchuiModal } from "../../../../../hooks/ManchuiModal";
import { dropChoreo, putCreated } from "../../../../../queries/choreoQueries";
import { uniqueTitle } from "../model/choreoList";
import { TITLE_MAX } from "../model/formationModel";
import { t } from "../model/i18n";

/** 복사본 이름. 같은 목록에 없는 이름으로 */
export const copyTitle = (item, list) => uniqueTitle(t("{title} 복사본", { title: item.title }).slice(0, TITLE_MAX), list);

/**
 * 대형 목록에서 하는 일. 끝나면 목록을 다시 받기 전에 바로 반영한다 (queries/choreoQueries).
 * busy: 하는 중인 일 (run 에 준 key). 한 번에 하나만 한다
 */
export function useChoreoActions() {
  const client = useQueryClient();
  const modal = useManchuiModal();
  const [busy, setBusy] = useState(null);
  const fail = (error, text) => modal(error.response?.data?.message ?? text);

  /** failText: 서버가 이유를 주지 않았을 때 알릴 말 */
  const run = async (key, task, failText) => {
    if (busy) return;
    setBusy(key);
    try {
      await task();
    } catch (error) {
      await fail(error, failText);
    } finally {
      setBusy(null);
    }
  };

  /** 만들고 바로 연다. make: 서버에 만들고 그 대형을 돌려준다 */
  const create = (key, make, open) =>
    run(
      key,
      async () => {
        const made = await make();
        putCreated(client, made);
        open(made);
      },
      t("대형을 만들지 못했어요."),
    );

  /** 통째로 복사 (인원 · 대형 · 동선 · 음원까지). to: { teamId, title }, 팀이 없으면 내 대형으로 */
  const copy = (item, to, { doneText = null, failText = t("대형을 복사하지 못했어요.") } = {}) =>
    run(
      item._id,
      async () => {
        putCreated(client, await copyChoreography(item._id, to));
        if (doneText) await modal(doneText);
      },
      failText,
    );

  /** 휴지통으로. 목록에서 바로 빠지고, 실패하면 제자리로 돌아온다 */
  const remove = async (item) => {
    if (!(await modal(t("'{title}'을(를) 휴지통으로 옮길까요?", { title: item.title }), "confirm"))) return;
    try {
      await dropChoreo(client, item._id);
    } catch (error) {
      await fail(error, t("대형을 지우지 못했어요."));
    }
  };

  return { busy, run, create, copy, remove };
}
