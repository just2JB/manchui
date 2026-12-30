import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { apiClient, isLoggedOutError } from "../api/apiClient";
import Loading from "../components/Loading/Loading";
import { useAuth } from "../context/AuthContext";
import { useClubTheme } from "../hooks/useClubTheme";
import { WAKING, useSlow } from "../hooks/useSlow";
import { readRecentPlays, recordRecentPlay } from "../pages/ClubRoom/Team/Formation/list/recentPlays";
import { peekSummary } from "../queries/choreoQueries";
import { clubKeys } from "../queries/clubQueryKeys";
import { movedTo } from "../utils/formationSite";
import "../pages/ClubRoom/clubPalette.css";
import "../pages/ClubRoom/NotFound/ClubNotFound.css";
import "./MovedFormation.css";

/** 홈의 '최근 재생한 안무'에 올린다. 새 웹에서 재생했는지는 여기서 알 수 없어, 연 것을 적는다 */
function noteOpened(client, userId, pathname) {
  const [, teamId, id] = /^\/formation\/team\/([^/]+)\/([^/]+)\/?$/.exec(pathname) ?? [];
  if (!id) return;
  const known = readRecentPlays(userId).find((item) => item.id === id);
  const title = peekSummary(client, id)?.title ?? known?.title;
  const team = client.getQueryData(clubKeys.team(teamId))?.team ?? { name: known?.teamName, teamColor: known?.teamColor };
  if (title) recordRecentPlay(userId, { id, teamId, title, teamName: team.name ?? "", teamColor: team.teamColor ?? null });
}

/**
 * 대형을 새 웹에서 연다 (VITE_FORMATION_URL 이 있을 때의 /formation 아래 모든 주소).
 * 다른 사이트라 동아리방의 로그인이 이어지지 않으므로, 로그인해 있으면 잠깐 쓰는 표를 받아 들려 보낸다 (서버 utils/formation/clubEntry.js).
 */
const MovedFormation = () => {
  const location = useLocation();
  const client = useQueryClient();
  const userId = useAuth().user?._id;
  const { theme } = useClubTheme();
  const [failed, setFailed] = useState(false);
  const slow = useSlow(!failed);

  const open = useCallback(async () => {
    const { url, enterUrl } = movedTo(location, theme);
    try {
      const { data } = enterUrl ? await apiClient.post("/api/formation-auth/club/ticket") : {};
      if (data) noteOpened(client, userId, location.pathname);
      window.location.replace(data ? enterUrl(data.ticket) : url);
    } catch (error) {
      // 로그인하지 않은 사람은 새 웹에서 로그인한다
      if (isLoggedOutError(error)) window.location.replace(url);
      else setFailed(true);
    }
  }, [location, client, userId, theme]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void open();
  }, [open]);

  if (!failed) {
    return (
      <main className="movedFormation">
        <Loading overlay={false} label={slow ? WAKING : "대형 여는 중"} />
      </main>
    );
  }
  return (
    <main className="movedFormation">
      <div className="clubNotFound" role="alert">
        <h1 className="clubNotFound__title">대형을 열지 못했어요</h1>
        <p className="clubNotFound__desc">인터넷 연결을 확인하고 다시 열어 주세요.</p>
        <button
          type="button"
          className="clubNotFound__home"
          onClick={() => {
            setFailed(false);
            void open();
          }}
        >
          다시 열기
        </button>
        <a className="movedFormation__leave" href="/club">
          동아리방으로
        </a>
      </div>
    </main>
  );
};

export default MovedFormation;
