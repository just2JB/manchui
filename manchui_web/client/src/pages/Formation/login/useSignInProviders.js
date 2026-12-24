import { useQuery } from "@tanstack/react-query";
import { fetchProviders } from "../../../api/formationAccountApi";

/** 로그인 버튼에 둘 것. Apple 은 서버에 키를 넣은 뒤에만 보인다 */
export function useSignInProviders() {
  const { data } = useQuery({ queryKey: ["formation-providers"], queryFn: fetchProviders, staleTime: Infinity });
  return data?.includes("apple") ? ["kakao", "google", "apple"] : ["kakao", "google"];
}
