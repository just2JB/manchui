import React from "react";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import AskPanel from "./AskPanel";
import ClipCard from "./ClipCard";
import { useHelper } from "./helper";
import HelperLayer from "./HelperLayer";
import { PackContext, usePack } from "./pack";

/** 화면을 읽어 주는 사람에게: 지금 가리키는 것 */
const Reader = () => {
  const aim = useHelper((now) => now.aim);
  const { spots, how } = usePack();
  const read = ({ topic, spot, last }) => (last ? [topic.name, topic.end ?? topic.say] : [spots[spot] ?? topic.names?.[spot] ?? "", how[spot] ?? ""]);
  const text = aim?.topic ? read(aim).filter(Boolean).map((words) => `${t(words)}.`).join(" ") : "";
  return (
    <p className="fmHelper__read" role="status">
      {text}
    </p>
  );
};

/** 화면 맨 위에 그리는 도우미의 모든 것: 물어보는 창 · 버튼을 감싸는 젤리 · 사용법 영상 @param {{ pack: import("./pack").Pack }} props */
const HelperLive = ({ pack }) => {
  const asking = useHelper((now) => now.asking);
  const clip = useHelper((now) => now.clip);
  return (
    <PackContext.Provider value={pack}>
      <div className={`fmHelper ${pack.className ?? ""}`.trim()}>
        {asking ? <AskPanel /> : null}
        <HelperLayer />
        {clip ? <ClipCard {...clip} /> : null}
        <Reader />
      </div>
    </PackContext.Provider>
  );
};

export default HelperLive;
