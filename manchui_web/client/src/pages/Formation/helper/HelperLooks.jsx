import React, { useEffect, useRef } from "react";
import { bounceJelly } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { HELPER_COLORS, HELPER_RINGS, useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import RingSample from "./RingSample";
import "./helper.css";

/** 도우미의 색 · 캐릭터 · 테두리. 고르면 큰 캐릭터가 바로 바뀌며 출렁인다. 색이 정해진 서비스는 캐릭터를 크게 놓고 고른다 */
const HelperLooks = ({ looks }) => {
  const { figures, colored, inkOf, color, setColor, figureAt, setFigure, ringAt, setRing, ink, figure, own } = useHelperLook(looks);
  const bigRef = useRef(null);
  const changed = useRef(false);
  const change = (set) => (i) => {
    changed.current = true;
    set(i);
  };
  // 새로 고른 캐릭터가 큰 캐릭터가 된 다음에 출렁인다
  useEffect(() => {
    if (changed.current) bounceJelly(bigRef.current);
    changed.current = false;
  }, [color, figureAt]);
  return (
    <div className="fmLooks">
      {colored ? (
        <div className="fmLooks__top">
          <span ref={bigRef} className="fmLooks__big">
            <JellyBody size={72} color={ink} figure={figure} />
          </span>
          <Picks
            name="fm-helper-color"
            title={t("도우미 색")}
            className="fmLooks__swatches"
            at={color}
            onPick={change(setColor)}
            items={HELPER_COLORS.map(([value, name]) => ({
              key: value,
              name: t(name),
              show: <span className="fmLooks__paint" style={{ background: value }} />,
            }))}
          />
        </div>
      ) : null}
      <h2 className="fmLooks__title">{t("캐릭터")}</h2>
      <Picks
        name="fm-helper-figure"
        title={t("캐릭터")}
        className={`fmLooks__tiles${colored ? "" : " fmLooks__tiles--big"}`}
        at={figureAt}
        onPick={change(setFigure)}
        items={figures.map((one, i) => ({
          key: one.key,
          name: t(one.name),
          show: colored ? (
            <JellyBody size={28} color={inkOf(one)} figure={one.key} />
          ) : (
            <>
              <span ref={i === figureAt ? bigRef : undefined} className="fmLooks__big">
                <JellyBody size={56} color={inkOf(one)} figure={one.key} />
              </span>
              <span className="fmLooks__name">{t(one.name)}</span>
            </>
          ),
        }))}
      />
      <h2 className="fmLooks__title">{t("테두리")}</h2>
      <Picks
        name="fm-helper-ring"
        title={t("테두리")}
        className="fmLooks__tiles"
        at={ringAt}
        onPick={setRing}
        items={HELPER_RINGS.map(({ look, name }) => ({
          key: look ?? "own",
          name: t(name),
          show: (
            <>
              <RingSample look={look ?? own} color={ink} width={40} />
              {look ? null : <span className="fmLooks__auto">{t("맞춤")}</span>}
            </>
          ),
        }))}
      />
    </div>
  );
};

/** 하나를 고르는 그림들. items: { key, name, show }[] */
const Picks = ({ name, title, className, at, onPick, items }) => (
  <div className={className} role="radiogroup" aria-label={title}>
    {items.map((one, i) => (
      <label key={one.key} className="fmLooks__pick" title={one.name}>
        <input type="radio" name={name} checked={i === at} onChange={() => onPick(i)} aria-label={one.name} />
        {one.show}
      </label>
    ))}
  </div>
);

export default HelperLooks;
