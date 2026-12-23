import React from "react";
import { IoLogoApple, IoLogoGooglePlaystore } from "react-icons/io5";
import { storesFor } from "./appStores";

/** 앱 설치 안내. 스토어 주소가 없으면(출시 전) 아무것도 보이지 않는다 */
const AppInstall = () => {
  const stores = storesFor(navigator);
  if (stores.length === 0) return null;
  return (
    <section className="fmInstall" aria-label="앱 설치">
      <p className="fmInstall__text">
        <strong>앱으로도 쓸 수 있어요</strong>
        로그인하지 않아도 대형을 만들고, 연습 영상을 띄워 놓고 맞춰 볼 수 있어요.
      </p>
      <div className="fmInstall__stores">
        {stores.map(({ key, label, url }) => (
          <a key={key} className="fmInstall__store" href={url} target="_blank" rel="noopener noreferrer">
            {key === "ios" ? <IoLogoApple aria-hidden /> : <IoLogoGooglePlaystore aria-hidden />}
            {label}에서 받기
          </a>
        ))}
      </div>
    </section>
  );
};

export default AppInstall;
