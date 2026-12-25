import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/** 연습실 목록에서 빈 방 찾기로 들어간 상태. 주소(?find=1)에 두어 뒤로 가기로 목록에 돌아온다 */
export function useFindView() {
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const nav = useNavigate();
  const address = (open) => {
    const next = new URLSearchParams(searchParams);
    if (open) next.set("find", "1");
    else next.delete("find");
    return `?${next}`;
  };
  return {
    finding: searchParams.get("find") === "1",
    findLink: { to: address(true), state: { fromList: true } },
    /** 목록에서 들어왔으면 뒤로, 주소로 바로 열었으면 목록으로 */
    closeFind: () => (state?.fromList ? nav(-1) : nav(address(false), { replace: true })),
  };
}
