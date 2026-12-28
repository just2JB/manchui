import React from "react";
import { Link } from "react-router-dom";
import FormationHeader from "../shell/FormationHeader";
import { FRONT_COLOR } from "../shell/formationBrand";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import "./FormationNotFound.css";

const FOUR = ["x..x", "x..x", "xxxx", "...x", "...x"];
const ZERO = [".xx.", "x..x", "x..x", "x..x", ".xx."];
const GAP = 7.4;
/** 404 로 선 사람들. 무대는 120 × 90 */
const SPOTS = [FOUR, ZERO, FOUR].flatMap((rows, digit) =>
  rows.flatMap((row, y) =>
    [...row].flatMap((cell, x) => (cell === "x" ? [[11.9 + (digit * 5 + x) * GAP, 30.2 + y * GAP]] : [])),
  ),
);

/** 대형 서비스 안의 없는 주소: 한 줄로 서 있던 사람들이 404 대형으로 선다 (한 번만) */
const FormationNotFound = () => (
  <>
    <FormationHeader />
    <main className="fmHome">
      <div className="fmFirst fmNotFound">
        <svg className="fmFirst__stage" viewBox="0 0 120 90" role="img" aria-label="404">
          {SPOTS.map(([x, y], i) => (
            <circle
              key={`${x} ${y}`}
              cx={x}
              cy={y}
              r="2.5"
              className="fmNotFound__dot"
              fill={i === SPOTS.length - 1 ? FRONT_COLOR : "var(--club-text)"}
              style={{ "--dx": `${11.9 + (i * 96.2) / (SPOTS.length - 1) - x}px`, "--dy": `${78 - y}px` }}
            />
          ))}
        </svg>
        <h1 className="fmFirst__title">{t("페이지를 찾을 수 없어요")}</h1>
        <Link to="/formation" className="fmHome__new fmNotFound__home" data-jelly="chip">
          {t("홈으로")}
        </Link>
      </div>
    </main>
  </>
);

export default FormationNotFound;
