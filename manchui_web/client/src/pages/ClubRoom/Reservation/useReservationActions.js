import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { serverUrl } from "../../../api/apiClient";
import { useReservationMutations } from "../../../queries/useClubQueries";

function buildShareUrl(reservationId) {
  const base = typeof window !== "undefined" ? window.location.origin : "";
  return `${base}/club/reservation/share/${reservationId}`;
}

/** 내 예약 공유 · 취소 (예약 탭 · 마이페이지가 같이 씀) */
export function useReservationActions() {
  const modal = useManchuiModal();
  const { deleteReservation } = useReservationMutations();

  const handleCancel = async (id) => {
    if (!serverUrl) return;
    const ok = await modal("이 예약을 취소할까요?", "confirm");
    if (!ok) return;
    try {
      await deleteReservation.mutateAsync(id);
      await modal("예약이 취소되었습니다.", "alert");
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "취소에 실패했습니다.";
      await modal(msg, "alert");
    }
  };

  const handleShare = async (id) => {
    const url = buildShareUrl(id);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: "동아리방 예약",
          text: "예약 정보를 확인해 주세요.",
          url,
        });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      await modal("공유 링크를 복사했습니다.", "alert");
    } catch {
      try {
        window.prompt("아래 링크를 복사해 주세요:", url);
      } catch {
        await modal("링크 복사에 실패했습니다.", "alert");
      }
    }
  };

  return { handleShare, handleCancel };
}
