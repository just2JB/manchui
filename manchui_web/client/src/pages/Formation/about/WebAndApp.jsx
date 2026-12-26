import React from "react";
import { IoCheckmark } from "react-icons/io5";
import StoreButtons from "../login/StoreButtons";
import { storesFor } from "../login/appStores";
import { k, t } from "../../ClubRoom/Team/Formation/model/i18n";

/** 소개 안에서 이 부분으로 오는 주소 (/formation/about#app) */
export const APP_ID = "app";

/** 웹과 앱에서 다른 것. 되고 안 되는 것은 true · false 로 적는다 */
const ROWS = [
  { name: k("쓰는 곳"), web: k("PC · 폰 브라우저"), app: k("폰 · 태블릿") },
  { name: k("로그인#항목"), web: k("필요"), app: k("클라우드를 쓸 때만") },
  { name: k("저장하는 곳"), web: k("클라우드"), app: k("기기 · 클라우드") },
  { name: k("대형 짜기 · 재생"), web: true, app: true },
  { name: k("팀 대형 같이 편집"), web: true, app: true },
  { name: k("인터넷 없이 쓰기"), web: false, app: true },
  { name: k("연습 영상과 함께 재생"), web: false, app: true },
  { name: k("영상 · 음원 플레이어"), web: false, app: true },
];

const Cell = ({ value }) => {
  if (value === true) return <IoCheckmark className="fmBoth__yes" role="img" aria-label={t("있음#표")} />;
  if (value === false) return <span className="fmBoth__no" role="img" aria-label={t("없음#표")} />;
  return t(value);
};

/** 웹과 앱의 차이와 앱 받기 */
const WebAndApp = () => {
  const { open, soon } = storesFor(navigator);
  return (
    <section id={APP_ID} className="fmBoth" aria-labelledby="fmBoth-title">
      <div className="fmBoth__text">
        <h2 id="fmBoth-title" className="fmAbout__heading">
          {t("PC에서는 웹, 연습실에서는 앱")}
        </h2>
        <p>{t("클라우드에 올린 대형은 웹과 앱에서 이어서 편집.")}</p>
      </div>
      <table className="fmBoth__table">
        <thead>
          <tr>
            <td />
            <th scope="col">{t("웹")}</th>
            <th scope="col">{t("앱")}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ name, web, app }) => (
            <tr key={String(name)}>
              <th scope="row">{t(name)}</th>
              <td>
                <Cell value={web} />
              </td>
              <td>
                <Cell value={app} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="fmBoth__get">
        {open.length > 0 ? (
          <StoreButtons stores={open} />
        ) : (
          <p className="fmBoth__soon">{t("{stores} 출시 준비 중", { stores: soon.join(" · ") })}</p>
        )}
      </div>
    </section>
  );
};

export default WebAndApp;
