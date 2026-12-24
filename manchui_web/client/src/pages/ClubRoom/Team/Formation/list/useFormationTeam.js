import { useQuery } from "@tanstack/react-query";
import { fetchFormationTeam } from "../../../../../api/choreographyApi";

/** 대형 서비스의 팀 정보. 동아리방 API 와 달리 대형 계정으로도 받을 수 있다 */
export const formationTeamQuery = (teamId) => ({
  queryKey: ["formation", "team", String(teamId)],
  queryFn: () => fetchFormationTeam(teamId),
});

export const useFormationTeam = (teamId) => useQuery({ ...formationTeamQuery(teamId), enabled: Boolean(teamId) });
