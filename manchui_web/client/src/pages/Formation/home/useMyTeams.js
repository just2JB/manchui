import { useQuery } from "@tanstack/react-query";
import { fetchMyTeamChoreographies } from "../../../api/choreographyApi";
import { myTeamsKey } from "../../../queries/choreoQueries";

/** 내가 속한 팀들과 그 대형 목록 { teams, choreographies } */
export const useMyTeams = () =>
  useQuery({ queryKey: myTeamsKey, queryFn: fetchMyTeamChoreographies, staleTime: 10_000 });
