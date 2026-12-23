import React, { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { finishReturn, getAccount } from "../../api/formationSession";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { safeInternalPath } from "../../utils/safeInternalPath";

/** 구글 · 카카오 로그인이나 동아리 계정 연동에서 돌아오는 자리: 마치고 보던 화면으로 */
const FormationReturn = () => {
  const navigate = useNavigate();
  const modal = useManchuiModal();
  const [searchParams] = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void finishReturn(Object.fromEntries(searchParams)).then(({ to, error, linked }) => {
      const next = safeInternalPath(to, "/formation");
      if (error && !getAccount()) {
        navigate(`/formation/login?from=${encodeURIComponent(next)}`, { replace: true, state: { error } });
        return;
      }
      navigate(next, { replace: true });
      if (error) void modal(error);
      else if (linked) void modal("동아리 계정과 연동했어요. 이제 동아리 팀의 대형도 볼 수 있어요.");
    });
  }, [searchParams, navigate, modal]);

  return (
    <div className="club-route-session-pending" aria-busy="true">
      확인 중…
    </div>
  );
};

export default FormationReturn;
