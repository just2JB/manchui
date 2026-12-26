import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saveChoreography } from "../../../../../../api/choreographyApi";
import { useManchuiModal } from "../../../../../../hooks/ManchuiModal";
import useEvent from "../../../../../../hooks/useEvent";
import { choreoQuery, putSaved } from "../../../../../../queries/choreoQueries";
import { pickDoc } from "../../model/formationModel";
import { flushSaves, hasUnsaved } from "../../model/saveFlow";
import { k, t } from "../../model/i18n";

const AUTOSAVE_DELAY_MS = 1000;

const LABEL = {
  saved: k("저장됨"),
  dirty: k("저장 대기"),
  saving: k("저장 중…"),
  error: k("저장 실패"),
  conflict: k("다른 사람이 수정함"),
  readonly: k("보기 전용"),
};

/** 다시 보내도 같은 결과인 실패: 이유를 보여 준다 (그 밖의 실패는 null → '저장 실패') */
function reasonOf(error) {
  const { status, data } = error.response ?? {};
  if (status === 413) {
    return {
      short: t("너무 커서 저장 실패"),
      long: t("대형이 너무 커서 저장하지 못했어요. 대형 수나 메모를 줄인 뒤 다시 저장해 주세요."),
    };
  }
  if (status === 400 && typeof data?.message === "string" && data.message) {
    return { short: t("저장 실패"), long: data.message };
  }
  return null;
}

/** 서버가 받지 않은 것이 확실한 실패. 그 밖에는 받아 놓고 답만 못 왔을 수 있다 */
const wasRefused = (error) => error.response?.status >= 400 && error.response.status < 500;

/**
 * 자동 저장: 바뀐 뒤 잠깐 멈추면 저장하고, 화면을 떠날 때 남은 것을 마저 보낸다.
 *
 * opened: 연 대형 { choreography, canEdit }. 갖고 있던 것으로 먼저 열었으면 서버에서 확인한 것이 뒤이어 온다
 * held: 끄는 중이라 저장을 미룬다 · onShow(doc): 화면의 대형을 서버의 것으로 바꿨을 때
 */
export function useAutosave({ choreoId, shareKey, opened, history, held, onShow }) {
  const modal = useManchuiModal();
  const queryClient = useQueryClient();
  const { canEdit } = opened;
  const { doc, reset } = history;
  const [state, setState] = useState("saved");
  /** 다시 눌러도 안 되는 실패의 이유 { short, long } */
  const [reason, setReason] = useState(null);

  const versionRef = useRef(opened.choreography.version);
  /** 서버에 있는 문서. 보내고 답을 못 받아 모르면 null */
  const savedDocRef = useRef(doc);
  const failedDocRef = useRef(null);
  const runningRef = useRef(null); // 가는 중인 저장 (끝나면 성공 여부)
  const leavingRef = useRef(false); // 나가려고 저장을 기다리는 중
  const leftRef = useRef(false); // 이미 화면을 떠났다
  const latest = useEvent(() => ({ doc, canEdit, saveState: state }));
  const shown = useEvent(onShow);

  const save = useCallback(
    (target) => {
      // 겹쳐 보내지 않는다. 그사이 고친 것은 자동 저장이나 flush 가 이어서 보낸다
      if (runningRef.current) return runningRef.current;
      if (!canEdit || !target || target === savedDocRef.current) return Promise.resolve(true);
      const send = async () => {
        setState("saving");
        try {
          const saved = await saveChoreography(choreoId, { ...target, version: versionRef.current });
          versionRef.current = saved.version;
          savedDocRef.current = target;
          setReason(null);
          setState("saved");
          putSaved(queryClient, choreoId, target, saved);
          return true;
        } catch (error) {
          if (error.response?.status === 409) {
            setState("conflict");
          } else {
            failedDocRef.current = target;
            if (!wasRefused(error)) savedDocRef.current = null;
            setReason(reasonOf(error));
            setState("error");
          }
          return false;
        } finally {
          runningRef.current = null;
        }
      };
      runningRef.current = send();
      return runningRef.current;
    },
    [canEdit, choreoId, queryClient],
  );

  // 바뀐 뒤 잠깐 멈추면 저장. 끄는 중 · 충돌 · 저장 중에는 기다린다
  useEffect(() => {
    if (!canEdit) return undefined;
    if (doc === savedDocRef.current) {
      // 되돌려서 저장된 것과 같아졌다
      if (state === "dirty" || state === "error") setState("saved");
      return undefined;
    }
    if (state === "conflict" || state === "saving") return undefined;
    // 실패한 그 내용은 자동으로 다시 보내지 않는다 ('다시 저장' 버튼 또는 다음 변경 때)
    if (state === "error" && doc === failedDocRef.current) return undefined;
    if (state !== "error") setState("dirty");
    if (held) return undefined;
    const timer = window.setTimeout(() => void save(doc), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [doc, canEdit, state, save, held]);

  // 저장 안 된 채로 창을 닫으려 하면 경고
  useEffect(() => {
    if (!canEdit || doc === savedDocRef.current) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
    // state: 저장이 끝나면 다시 본다
  }, [doc, canEdit, state]);

  /** 서버의 대형으로 바꾼다 (고치던 것과 되돌리기 기록은 버린다) */
  const show = useCallback(
    (choreography) => {
      const next = pickDoc(choreography);
      versionRef.current = choreography.version;
      savedDocRef.current = next;
      reset(next);
      setState("saved");
      shown(next);
      return next;
    },
    [reset, shown],
  );
  const reload = useCallback(async () => {
    try {
      const { choreography } = await queryClient.fetchQuery({ ...choreoQuery(choreoId, shareKey), staleTime: 0 });
      show(choreography);
    } catch (error) {
      // 지워졌거나 볼 수 없게 됐으면 바깥(FormationEditor)이 알린다
      if ([403, 404].includes(error.response?.status)) return;
      await modal(error.response?.data?.message ?? t("최신 내용을 불러오지 못했어요."));
    }
  }, [queryClient, choreoId, shareKey, show, modal]);
  /** 백업으로 되돌린 대형 */
  const showRestored = useCallback(
    (choreography) => {
      const { version, updatedAt } = choreography;
      putSaved(queryClient, choreoId, show(choreography), { version, updatedAt });
    },
    [queryClient, choreoId, show],
  );

  // 갖고 있던 대형을 먼저 보여 준 뒤 서버에서 더 새것이 왔으면 바꾼다.
  // 그사이 고친 것이 있으면 그대로 두고, 저장할 때 다른 사람이 먼저 고쳤다고 알린다 (409)
  useEffect(() => {
    const { choreography } = opened;
    const touched = latest().doc !== savedDocRef.current || runningRef.current;
    if (choreography.version > versionRef.current && !touched) show(choreography);
  }, [opened, latest, show]);

  // 다른 사람이 먼저 저장했을 때
  useEffect(() => {
    if (state !== "conflict") return undefined;
    let cancelled = false;
    void (async () => {
      const ok = await modal(
        t("다른 사람이 이 대형을 먼저 수정했어요.\n최신 내용을 불러올까요? 지금 바꾼 내용은 사라져요."),
        "confirm",
      );
      if (ok && !cancelled) void reload();
    })();
    return () => {
      cancelled = true;
    };
  }, [state, modal, reload]);

  /** 가는 중인 저장까지 기다려 남은 변경을 모두 저장한다 (last 를 안 주면 그때의 최신 문서) */
  const flush = useCallback(
    (last) =>
      flushSaves(
        () => runningRef.current,
        () => save(last ?? latest().doc),
      ),
    [save, latest],
  );
  const needsFlush = useCallback(
    () => hasUnsaved({ ...latest(), savedDoc: savedDocRef.current, saving: Boolean(runningRef.current) }),
    [latest],
  );
  // 뒤로 가기 제스처 등으로 화면을 떠날 때 남은 변경을 마저 보낸다
  useEffect(() => {
    leftRef.current = false;
    return () => {
      leftRef.current = true;
      if (needsFlush()) void flush(latest().doc);
    };
  }, [flush, needsFlush, latest]);

  /** 남은 변경을 버린다 (떠날 때 보내지 않는다) */
  const forget = useCallback(() => {
    savedDocRef.current = latest().doc;
  }, [latest]);
  /** 남은 변경을 저장하고 go 로 나간다. 저장하지 못했으면 나갈지 묻는다 */
  const leave = useCallback(
    async (go) => {
      // 저장을 기다리는 동안 또 눌러도 한 번만 나간다
      if (leavingRef.current) return;
      if (needsFlush()) {
        leavingRef.current = true;
        const ok = await flush();
        leavingRef.current = false;
        // 기다리는 사이 브라우저 뒤로 가기로 먼저 떠났으면 그 화면을 그대로 둔다
        if (leftRef.current) return;
        if (!ok && !(await modal(t("저장하지 못한 변경이 있어요. 그래도 나갈까요?"), "confirm"))) return;
        if (!ok) forget();
      }
      go();
    },
    [needsFlush, flush, modal, forget],
  );

  const status = canEdit ? state : "readonly";
  const failed = status === "error" ? reason : null;
  return {
    /** saved · dirty · saving · error · conflict · readonly */
    status,
    label: failed?.short ?? t(LABEL[status]),
    /** 실패 이유를 자세히 (다시 눌러도 안 되는 실패만) */
    detail: failed?.long,
    /** 사람이 눌러야 풀리는 상태 */
    stuck: status === "error" || status === "conflict",
    retry: () => save(doc),
    reload,
    flush,
    leave,
    forget,
    showRestored,
    getVersion: useCallback(() => versionRef.current, []),
  };
}
