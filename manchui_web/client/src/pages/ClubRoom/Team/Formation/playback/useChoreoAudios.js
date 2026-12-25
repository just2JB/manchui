import { useQuery } from "@tanstack/react-query";
import { fetchChoreoAudios } from "../../../../../api/assetsApi";

export const audioListKey = (choreoId) => ["choreography", choreoId, "audios"];

/** 이 대형에 올린 음원 목록 → { assets, storageReady, isPending } */
export default function useChoreoAudios(choreoId) {
  const { data, isPending } = useQuery({
    queryKey: audioListKey(choreoId),
    queryFn: () => fetchChoreoAudios(choreoId),
    staleTime: 30_000,
    enabled: Boolean(choreoId),
  });
  return { assets: data?.assets ?? [], storageReady: data?.storageReady !== false, isPending };
}
