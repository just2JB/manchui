import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../../api/apiClient";

export const myTeamsKey = ["formation", "my-teams"];

/** 내가 속한 팀들과 그 대형 목록 */
export const useMyTeams = () =>
  useQuery({
    queryKey: myTeamsKey,
    queryFn: async () => (await apiClient.get("/api/choreography/my-teams")).data,
    staleTime: 10_000,
  });
