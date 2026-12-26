import React from "react";
import StoreButtons from "./StoreButtons";
import { storesFor } from "./appStores";
import { SERVICE_NAME } from "../shell/formationBrand";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 로그인 화면의 앱 설치 안내. 받을 스토어가 없으면(출시 전) 아무것도 보이지 않는다 */
const AppInstall = () => {
  const { open } = storesFor(navigator);
  if (open.length === 0) return null;
  return (
    <section className="fmInstall" aria-label={t("앱 설치")}>
      <p className="fmInstall__text">
        <strong>{t("{name} 앱", { name: SERVICE_NAME })}</strong>
        {t("로그인 없이 만들고, 연습 영상과 함께 재생")}
      </p>
      <StoreButtons stores={open} />
    </section>
  );
};

export default AppInstall;
