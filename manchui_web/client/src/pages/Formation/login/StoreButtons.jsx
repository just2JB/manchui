import React from "react";
import { IoLogoApple, IoLogoGooglePlaystore } from "react-icons/io5";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 앱을 받는 버튼. stores: storesFor 의 open */
const StoreButtons = ({ stores }) => (
  <div className="fmInstall__stores">
    {stores.map(({ key, label, url }) => (
      <a key={key} className="fmInstall__store" data-jelly="wide" href={url} target="_blank" rel="noopener noreferrer">
        {key === "ios" ? <IoLogoApple aria-hidden /> : <IoLogoGooglePlaystore aria-hidden />}
        {t("{label}에서 받기", { label })}
      </a>
    ))}
  </div>
);

export default StoreButtons;
