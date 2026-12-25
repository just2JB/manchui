import React from "react";
import { IoLogoApple, IoLogoGooglePlaystore } from "react-icons/io5";
import { storesFor } from "./appStores";
import { SERVICE_NAME } from "../shell/formationBrand";

/** 앱 설치 안내. 스토어 주소가 없으면(출시 전) 아무것도 보이지 않는다 */
const AppInstall = () => {
  const stores = storesFor(navigator);
  if (stores.length === 0) return null;
  return (
    <section className="fmInstall" aria-label="앱 설치">
      <p className="fmInstall__text">
        <strong>{SERVICE_NAME} 앱</strong>
        로그인 없이 만들고, 연습 영상과 함께 재생
      </p>
      <div className="fmInstall__stores">
        {stores.map(({ key, label, url }) => (
          <a
            key={key}
            className="fmInstall__store"
            data-jelly="wide"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {key === "ios" ? <IoLogoApple aria-hidden /> : <IoLogoGooglePlaystore aria-hidden />}
            {label}에서 받기
          </a>
        ))}
      </div>
    </section>
  );
};

export default AppInstall;
