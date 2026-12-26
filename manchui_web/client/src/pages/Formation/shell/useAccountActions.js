import { useNavigate } from "react-router-dom";
import { deleteAccount, unlinkAccount } from "../../../api/formationSession";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 대형 계정으로 하는 일. 안 되면 까닭을 알린다 */
export function useAccountActions() {
  const nav = useNavigate();
  const modal = useManchuiModal();
  const run = async (job, failText) => {
    try {
      await job();
    } catch (error) {
      await modal(error.response?.data?.message ?? failText);
    }
  };

  /** 연동은 동아리방 마이페이지에서만 한다. 여기서는 풀 수만 있다 */
  const unlink = () =>
    run(async () => {
      const ok = await modal(
        t("동아리 계정 연동을 풀까요?\n동아리 팀 대형과 동아리 계정으로 만든 대형이 목록에서 빠져요.\n다시 연동하는 것은 동아리방 마이페이지에서만 할 수 있어요."),
        "confirm",
      );
      if (ok) await unlinkAccount();
    }, t("연동을 풀지 못했어요."));
  const remove = () =>
    run(async () => {
      const ok = await modal(t("계정을 삭제할까요?\n내 대형과 음원이 모두 지워지고 되살릴 수 없어요."), "confirm");
      if (!ok) return;
      await deleteAccount();
      nav("/formation/login", { replace: true, state: { stay: true } });
    }, t("계정을 지우지 못했어요."));
  return { unlink, remove };
}
