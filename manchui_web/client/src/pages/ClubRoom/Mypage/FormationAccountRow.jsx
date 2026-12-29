import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MdOutlineKeyboardArrowRight } from "react-icons/md";
import {
  fetchFormationAccount,
  PROVIDER_LABEL,
  startFormationLink,
  unlinkFormationAccount,
} from "../../../api/formationAccountApi";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { readTripMessage } from "../../../utils/signInTrip";
import { SERVICE_NAME } from "../../Formation/shell/formationBrand";
import { useSignInProviders } from "../../Formation/login/useSignInProviders";

const accountKey = ["formation-account"];

/** 내 정보의 한 줄: 대형 서비스의 계정(구글 · 카카오 · Apple)과 연동하고 푼다 */
const FormationAccountRow = () => {
  const manchuiModal = useManchuiModal();
  const queryClient = useQueryClient();
  const providers = useSignInProviders();
  const [searchParams, setSearchParams] = useSearchParams();
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: account, isPending, isError, refetch } = useQuery({ queryKey: accountKey, queryFn: fetchFormationAccount });

  // 로그인 회사에 다녀온 결과
  const [result, setResult] = useState(() => {
    const error = searchParams.get("formationLinkError");
    if (error) return readTripMessage(error, "연동하지 못했어요. 다시 해 주세요.");
    if (!searchParams.get("formationLink")) return null;
    return `${SERVICE_NAME} 계정과 연동했어요. ${SERVICE_NAME}에서 만취 팀의 대형도 볼 수 있어요.`;
  });
  useEffect(() => {
    if (!result) return;
    setResult(null);
    const next = new URLSearchParams(searchParams);
    next.delete("formationLink");
    next.delete("formationLinkError");
    setSearchParams(next, { replace: true });
    void manchuiModal(result);
  }, [result, searchParams, setSearchParams, manchuiModal]);

  const run = async (job, fallback) => {
    setBusy(true);
    try {
      await job();
    } catch (error) {
      await manchuiModal(error.response?.data?.message ?? fallback);
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    const ok = await manchuiModal(
      `연동을 풀까요?\n· ${SERVICE_NAME} 계정으로 로그인하면 만취 팀의 대형과 만취 계정으로 만든 내 대형이 보이지 않아요.\n· ${SERVICE_NAME} 계정으로 만든 대형은 그 계정에 남아요.`,
      "confirm",
    );
    if (!ok) return;
    await run(async () => {
      await unlinkFormationAccount();
      await queryClient.invalidateQueries({ queryKey: accountKey });
      void queryClient.invalidateQueries({ queryKey: ["choreography"] });
    }, "연동을 풀지 못했어요.");
  };

  const onClick = () => {
    if (isError) void refetch();
    else if (account) void unlink();
    else setChoosing((v) => !v);
  };
  const value = isPending
    ? "확인 중…"
    : isError
      ? "다시 불러오기"
      : account
        ? `${account.email || account.name} · 연동 풀기`
        : "연동하기";

  return (
    <li className="mypageHub__menuItem">
      <button
        type="button"
        className="mypageHub__menuRow"
        data-spot="my-formation"
        onClick={onClick}
        disabled={busy || isPending}
        aria-expanded={account ? undefined : choosing}
      >
        <span className="editProfile__label">{SERVICE_NAME} 계정</span>
        <span className={`editProfile__value${account || isPending ? "" : " editProfile__value--action"}`}>{value}</span>
        <MdOutlineKeyboardArrowRight className="mypageHub__menuRowArrow" aria-hidden />
      </button>
      {choosing && !account ? (
        <div className="editProfile__choose">
          <p>{SERVICE_NAME}에 로그인할 때 쓰는 것을 골라 주세요. 아직 계정이 없으면 새로 만들어요.</p>
          <div>
            {providers.map((provider) => (
              <button
                key={provider}
                type="button"
                disabled={busy}
                onClick={() => void run(() => startFormationLink(provider), "연동을 시작하지 못했어요.")}
              >
                {PROVIDER_LABEL[provider]}로 연동
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </li>
  );
};

export default FormationAccountRow;
