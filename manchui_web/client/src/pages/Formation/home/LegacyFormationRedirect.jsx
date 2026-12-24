import { Navigate, useLocation, useParams } from "react-router-dom";

/** 예전 주소 /club/team/:teamId/formation/:choreoId → 대형 서비스 /formation/team/:teamId/:choreoId */
const LegacyFormationRedirect = () => {
  const { teamId, choreoId } = useParams();
  const { search } = useLocation();
  return (
    <Navigate
      to={`/formation/team/${teamId}/${choreoId}${search}`}
      state={{ back: `/club/team/${teamId}?tab=formation` }}
      replace
    />
  );
};

export default LegacyFormationRedirect;
