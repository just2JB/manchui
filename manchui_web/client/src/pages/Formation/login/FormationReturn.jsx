import React, { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { finishReturn, getAccount } from "../../../api/formationSession";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { safeInternalPath } from "../../../utils/safeInternalPath";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 로그인 회사에서 돌아오는 자리: 로그인이나 연결을 마치고 보던 화면으로 */
const FormationReturn = () => {
  const navigate = useNavigate();
  const modal = useManchuiModal();
  const [searchParams] = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const askMerge = ({ count, linked, message }) => {
      const lines = [
        t("두 계정을 하나로 합칠까요?"),
        message,
        count > 0 && t("그 계정의 대형 {n}개를 지금 계정으로 옮겨요.", { n: count }),
        linked && t("동아리 계정 연동도 함께 옮겨요."),
        t("되돌릴 수 없어요."),
      ];
      return modal(lines.filter(Boolean).join("\n"), "confirm");
    };
    void finishReturn(Object.fromEntries(searchParams), askMerge).then(({ to, error }) => {
      const next = safeInternalPath(to, "/formation");
      if (error && !getAccount()) {
        navigate(`/formation/login?from=${encodeURIComponent(next)}`, { replace: true, state: { error, stay: true } });
        return;
      }
      navigate(next, { replace: true });
      if (error) void modal(error);
    });
  }, [searchParams, navigate, modal]);

  return (
    <div className="club-route-session-pending" aria-busy="true">
      {t("확인 중…")}
    </div>
  );
};

export default FormationReturn;
