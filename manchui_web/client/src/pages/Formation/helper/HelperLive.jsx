import React from "react";
import { t } from "../../ClubRoom/Team/Formation/model/i18n";
import AskPanel from "./AskPanel";
import ClipCard from "./ClipCard";
import { useHelper } from "./helper";
import HelperLayer from "./HelperLayer";
import { HOW, SPOTS } from "./helperTopics";

/** 화면을 읽어 주는 사람에게: 지금 가리키는 것 */
const Reader = () => {
  const aim = useHelper((now) => now.aim);
  const text = !aim?.topic ? "" : aim.last ? `${t(aim.topic.name)}. ${t(aim.topic.say)}` : `${t(SPOTS[aim.spot])}. ${HOW[aim.spot] ? t(HOW[aim.spot]) : ""}`;
  return (
    <p className="fmHelper__read" role="status">
      {text}
    </p>
  );
};

/** 화면 맨 위에 그리는 도우미의 모든 것: 물어보는 창 · 버튼을 감싸는 젤리 · 사용법 영상 */
const HelperLive = () => {
  const asking = useHelper((now) => now.asking);
  const clip = useHelper((now) => now.clip);
  return (
    <div className="fmHelper">
      {asking ? <AskPanel /> : null}
      <HelperLayer />
      {clip ? <ClipCard {...clip} /> : null}
      <Reader />
    </div>
  );
};

export default HelperLive;
