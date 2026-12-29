import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { CONNECTIONS, disconnectProvider, goConnect, refreshAccount } from "../../../api/formationSession";
import { useAuth } from "../../../context/AuthContext";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { WAKING } from "../../../hooks/useSlow";
import { ProviderMark } from "../login/ProviderButton";
import { providerName } from "../login/providerName";
import { useProviderTrip } from "../login/useProviderTrip";
import { useSignInProviders } from "../login/useSignInProviders";
import FormationHeader from "../shell/FormationHeader";
import PageHead from "./PageHead";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

const ORDER = ["kakao", "google", "apple"];

/** 로그인 방법: 지금 계정에 다른 회사의 로그인을 연결하고 푼다. 어느 것으로 로그인해도 같은 계정이다 */
const FormationConnections = () => {
  const { account } = useAuth().user;
  const modal = useManchuiModal();
  const offered = useSignInProviders();
  const { busy, slow, start } = useProviderTrip(goConnect);
  const [removing, setRemoving] = useState(false);

  // 앱이나 다른 기기에서 바꿨을 수 있다. 못 받으면 지난번 것을 그대로 보인다
  const accountId = account?._id;
  useEffect(() => {
    if (accountId) refreshAccount().catch(() => {});
  }, [accountId]);

  // 동아리방에 로그인해 둔 계정으로 쓰는 중이다: 대형 계정으로 로그인한 뒤에 연결한다
  if (!account) return <Navigate to={`/formation/login?from=${encodeURIComponent(CONNECTIONS)}`} state={{ stay: true }} replace />;

  const mine = account.providers;
  const tell = (error, fallback) => modal(error.response?.data?.message ?? fallback);
  const connect = (provider) => start(provider).catch((error) => tell(error, t("서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.")));
  const disconnect = async (provider) => {
    const ok = await modal(
      t("{name} 연결을 풀까요?\n이제 {name} 로그인으로는 이 계정에 들어올 수 없어요.\n다른 기기에서는 로그아웃돼요.", { name: providerName(provider) }),
      "confirm",
    );
    if (!ok) return;
    setRemoving(true);
    try {
      await disconnectProvider(provider);
    } catch (error) {
      await tell(error, t("연결을 풀지 못했어요."));
    } finally {
      setRemoving(false);
    }
  };

  /** 하나 남은 것을 풀면 다시 들어올 길이 없다 */
  const actionOf = (provider) => {
    const on = mine.includes(provider);
    if (on && mine.length === 1) return <span className="fmRow__state">{t("사용 중")}</span>;
    const text = on ? t("연결 풀기") : t("연결");
    return (
      <button
        type="button"
        className={on ? "fmRow__btn fmRow__btn--quiet" : "fmRow__btn"}
        data-jelly="chip"
        disabled={busy !== null || removing}
        aria-busy={busy === provider}
        aria-label={`${providerName(provider)} ${text}`}
        onClick={() => void (on ? disconnect(provider) : connect(provider))}
      >
        {busy === provider ? t("여는 중") : text}
      </button>
    );
  };

  return (
    <>
      <FormationHeader />
      <main className="fmHome fmHome--narrow">
        <PageHead backLabel={t("목록으로")}>{t("로그인 방법")}</PageHead>
        <ul className="fmRows">
          {ORDER.filter((provider) => offered.includes(provider) || mine.includes(provider)).map((provider) => (
            <li key={provider} className="fmRow">
              <span className={`fmRow__mark fmAuth__provider--${provider}`} aria-hidden="true">
                <ProviderMark provider={provider} size={18} />
              </span>
              <div className="fmRow__info">
                <p className="fmRow__name">{providerName(provider)}</p>
                {account.logins?.[provider] ? <p className="fmRow__meta">{account.logins[provider]}</p> : null}
              </div>
              {actionOf(provider)}
            </li>
          ))}
        </ul>
        {slow ? (
          <p className="fmAuth__note" role="status">
            {t(WAKING)}
          </p>
        ) : null}
      </main>
    </>
  );
};

export default FormationConnections;
