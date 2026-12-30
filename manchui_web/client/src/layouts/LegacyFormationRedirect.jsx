import { Navigate, useLocation, useParams } from "react-router-dom";

/** 예전 주소 /club/team/:teamId/formation/:choreoId → /formation/team/:teamId/:choreoId (대형 웹으로 보낸다) */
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
