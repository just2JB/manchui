import React, { useRef, useState } from "react";
import { IoCheckmark, IoGlobeOutline } from "react-icons/io5";
import { useManchuiModal } from "../../../hooks/ManchuiModal";
import { changeLang } from "../../../i18n/formationLang";
import { popJelly } from "../../../utils/jelly";
import { LANGS, lang, t } from "../../ClubRoom/Team/Formation/model/i18n";
import { useMenuDismiss } from "../../ClubRoom/Team/Formation/ui/useDismiss";

const LangList = ({ boxRef, onClose }) => {
  const modal = useManchuiModal();
  useMenuDismiss(boxRef, onClose, { alone: true });
  const pick = async (code) => {
    onClose();
    try {
      await changeLang(code);
    } catch {
      await modal(t("인터넷 연결을 확인하고 새로 고쳐 주세요."));
    }
  };
  return (
    <div ref={popJelly} className="fmAppBar__menu" role="menu" aria-label={t("언어")}>
      {LANGS.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          role="menuitemradio"
          aria-checked={code === lang()}
          lang={code}
          className="fmAppBar__menuItem"
          data-jelly="row"
          onClick={() => void pick(code)}
        >
          {name}
          {code === lang() ? <IoCheckmark aria-hidden /> : null}
        </button>
      ))}
    </div>
  );
};

/** 화면의 말 고르기: 지구본 버튼을 누르면 목록이 뜬다. 고르면 화면 전체를 그 말로 새로 그린다 (FormationLayout) */
const LangMenu = ({ className = "" }) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  return (
    <div ref={boxRef} className={`fmAppBar__lang ${className}`.trim()}>
      <button
        type="button"
        className="fmAppBar__icon"
        data-jelly="icon"
        data-spot="language"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("언어")}
      >
        <IoGlobeOutline aria-hidden />
      </button>
      {open ? <LangList boxRef={boxRef} onClose={() => setOpen(false)} /> : null}
    </div>
  );
};

export default LangMenu;
