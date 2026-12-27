import React, { Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { setFormationShareKey } from "../../../../api/apiClient";
import { useAuth } from "../../../../context/AuthContext";
import { lazyPart } from "../../../../layouts/lazyPage";
import { choreoQuery, peekSummary } from "../../../../queries/choreoQueries";
import { isEditorLoaded, loadEditor } from "./editor/loadEditor";
import OpeningCover from "./editor/opening/OpeningCover";
import { forgetRecentPlay } from "./list/recentPlays";
import "./Formation.css";
import { t } from "./model/i18n";

const Editor = lazyPart(loadEditor);

/**
 * 대형 하나를 열어 편집기에 넘긴다.
 * 주소: 개인 대형 /formation/me/:choreoId (공유 링크면 ?key=) · 팀 대형 /formation/team/:teamId/:choreoId
 */
const FormationEditor = () => {
  const { teamId = null, choreoId } = useParams();
  const { search } = useLocation();
  const shareKey = teamId ? null : new URLSearchParams(search).get("key");
  // key: 다른 대형이면 처음부터 다시 연다
  return <Opening key={`${choreoId} ${shareKey ?? ""}`} teamId={teamId} choreoId={choreoId} shareKey={shareKey} />;
};

const Opening = ({ teamId, choreoId, shareKey }) => {
  const nav = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const { user } = useAuth();
  const userId = user?._id ? String(user._id) : null;
  // 뒤로 가면 돌아갈 곳: 열어 준 화면(동아리방 팀 화면 · 대형 서비스 팀 화면), 없으면 대형 서비스의 목록
  const from = location.state?.back;
  const opener = typeof from === "string" && from.startsWith("/") && !from.startsWith("//");
  const backTo = opener ? from : teamId ? `/formation/team/${teamId}` : "/formation";
  const goBack = useCallback(() => nav(backTo, { replace: true }), [nav, backTo]);

  // 대형 · 음원을 받기 전에 (안쪽 화면의 요청보다도 먼저) 걸어 둔다
  useLayoutEffect(() => {
    setFormationShareKey(shareKey);
    return () => setFormationShareKey(null);
  }, [shareKey]);

  const { data, error, refetch } = useQuery(choreoQuery(choreoId, shareKey));
  const [listed] = useState(() => peekSummary(client, choreoId));
  const belongs = !data || String(data.choreography.teamId ?? "") === (teamId ?? "");
  // 지워졌거나 볼 수 없게 된 대형. 갖고 있던 것을 먼저 보여 줬어도 여기서 막는다
  const lost = !belongs || [403, 404].includes(error?.response?.status);
  const opened = lost ? null : data;
  const loaded = useEditorCode();
  const [drawn, setDrawn] = useState(false);
  const edit = new URLSearchParams(location.search).get("mode") === "edit" && opened?.canEdit !== false;

  useEffect(() => {
    if (lost) forgetRecentPlay(userId, choreoId);
  }, [lost, userId, choreoId]);

  // 편집기는 그릴 것이 많다: 덮는 화면이 먼저 움직이기 시작하고, 편집기는 그 아래에서 이어서 그린다
  const ready = useDeferredValue(Boolean(opened), false);

  if (lost || (error && !opened)) {
    return (
      <div className="fmEditor fmEditor--message" role="alert">
        <p>{(belongs && error.response?.data?.message) || t("대형을 불러오지 못했어요.")}</p>
        {lost ? null : (
          <button type="button" className="fmBtn" onClick={() => void refetch()}>
            {t("다시 불러오기")}
          </button>
        )}
        <button type="button" className="fmBtn" onClick={goBack}>
          {t("돌아가기")}
        </button>
      </div>
    );
  }
  return (
    <>
      <Suspense fallback={null}>
        {ready && opened ? (
          <>
            <Editor teamId={teamId} choreoId={choreoId} shareKey={shareKey} opened={opened} backTo={backTo} />
            <Drawn onChange={setDrawn} />
          </>
        ) : null}
      </Suspense>
      <OpeningCover
        listed={listed}
        choreography={opened?.choreography}
        edit={edit}
        waiting={!opened || !loaded}
        drawn={drawn}
        onBack={goBack}
      />
    </>
  );
};

/** 편집기 코드를 받았는지 */
function useEditorCode() {
  const [loaded, setLoaded] = useState(isEditorLoaded);
  useEffect(() => {
    let here = true;
    // 못 받으면 편집기를 그리는 쪽에서 알린다
    loadEditor().then(
      () => here && setLoaded(true),
      () => {},
    );
    return () => {
      here = false;
    };
  }, []);
  return loaded;
}

/** 곁의 편집기가 화면에 있는지 알린다 (편집기 코드를 받는 동안에는 아직 없다) */
const Drawn = ({ onChange }) => {
  useEffect(() => {
    onChange(true);
    return () => onChange(false);
  }, [onChange]);
  return null;
};

export default FormationEditor;
