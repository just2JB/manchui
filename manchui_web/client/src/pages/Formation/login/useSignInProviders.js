import { useQuery } from "@tanstack/react-query";
import { fetchProviders } from "../../../api/formationAccountApi";

const ALL = ["kakao", "google", "apple"];

/** 로그인 버튼에 둘 것. 버튼이 나중에 끼어들지 않게 처음부터 모두 두고, 서버에 Apple 키가 없다고 답할 때만 뺀다 */
export function useSignInProviders() {
  const { data } = useQuery({ queryKey: ["formation-providers"], queryFn: fetchProviders, staleTime: Infinity });
  return !data || data.includes("apple") ? ALL : ALL.filter((one) => one !== "apple");
}
