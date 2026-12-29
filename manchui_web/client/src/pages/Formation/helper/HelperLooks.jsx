import React, { useRef } from "react";
import { bounceJelly } from "../../../utils/jelly";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { HELPER_COLORS, HELPER_FIGURES, HELPER_RINGS, useHelperLook } from "./helperLook";
import JellyBody from "./JellyBody";
import RingSample from "./RingSample";
import "./helper.css";

/** 도우미의 색 · 캐릭터 · 테두리. 고르면 큰 캐릭터가 바로 바뀌며 출렁인다 */
const HelperLooks = () => {
  const { color, setColor, figureAt, setFigure, ringAt, setRing, ink, figure, own } = useHelperLook();
  const bigRef = useRef(null);
  const change = (set) => (i) => {
    set(i);
    bounceJelly(bigRef.current);
  };
  return (
    <div className="fmLooks">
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
      <h2 className="fmLooks__title">{t("캐릭터")}</h2>
      <Picks
        name="fm-helper-figure"
        title={t("캐릭터")}
        className="fmLooks__tiles"
        at={figureAt}
        onPick={change(setFigure)}
        items={HELPER_FIGURES.map(({ key, name }) => ({ key, name: t(name), show: <JellyBody size={28} color={ink} figure={key} /> }))}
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
