import React from "react";
import { Link } from "react-router-dom";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import { DOCS } from "./formationContact";

/** 화면 맨 아래의 약관 · 방침 링크. children: 앞에 더 둘 링크 */
const LegalLinks = ({ children }) => (
  <p className="fmLegal">
    {children}
    {Object.values(DOCS).map(({ to, label }) => (
      <Link key={to} to={to} data-jelly="chip">
        {t(label)}
      </Link>
    ))}
  </p>
);

export default LegalLinks;
