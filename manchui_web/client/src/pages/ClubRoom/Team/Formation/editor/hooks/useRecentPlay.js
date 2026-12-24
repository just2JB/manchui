import { useEffect } from "react";
import { useAuth } from "../../../../../../context/AuthContext";
import { recordRecentPlay } from "../../list/recentPlays";

/** 팀 대형을 재생하면 홈의 '최근 재생한 안무'에 올린다. team: 그 팀의 정보 (아직 못 받았으면 없음) */
export function useRecentPlay({ playing, choreoId, teamId, title, team }) {
  const { user } = useAuth();
  const userId = user?._id ? String(user._id) : null;
  const teamName = team?.name ?? "";
  const teamColor = team?.teamColor ?? null;
  useEffect(() => {
    if (!playing || !title || !teamId) return;
    recordRecentPlay(userId, { id: choreoId, teamId, title, teamName, teamColor });
  }, [playing, userId, choreoId, teamId, title, teamName, teamColor]);
}
