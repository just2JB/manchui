import React from "react";
import { Link } from "react-router-dom";
import LegalDocument from "../../../components/LegalDocument/LegalDocument";
import { useAuth } from "../../../context/AuthContext";
import { lang, t } from "../../ClubRoom/Team/Formation/model/i18n";
import FormationHeader from "../shell/FormationHeader";
import { useAccountActions } from "../shell/useAccountActions";
import { deleteAccount as en } from "./en/deleteAccount";
import { DOCS, FRAME } from "./formationContact";
import { deleteAccount as ko } from "./ko/deleteAccount";

const PATH = "/formation/delete-account";
const TEXTS = { ko, en };

/** 계정 삭제 안내 (/formation/delete-account). 스토어에 적는 주소라 로그인하지 않아도 열린다 */
const FormationDeleteAccount = () => {
  const { user, sessionReady } = useAuth();
  const { remove } = useAccountActions();
  return (
    <>
      <FormationHeader />
      <LegalDocument
        {...FRAME}
        {...TEXTS[lang()]}
        action={
          user?.account ? (
            <button
              type="button"
              className="legalDoc__action legalDoc__action--danger"
              data-jelly="chip"
              onClick={() => void remove()}
            >
              {t("계정 삭제")}
            </button>
          ) : sessionReady ? (
            <Link
              className="legalDoc__action"
              data-jelly="chip"
              to={`/formation/login?from=${encodeURIComponent(PATH)}`}
              state={{ stay: true }}
            >
              {t("로그인하고 삭제")}
            </Link>
          ) : null
        }
        otherDoc={DOCS.privacy}
      />
    </>
  );
};

export default FormationDeleteAccount;
