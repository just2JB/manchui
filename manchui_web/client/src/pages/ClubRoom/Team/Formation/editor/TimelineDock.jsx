import React from "react";
import { IoChevronDown, IoChevronUp } from "react-icons/io5";
import FormationTimeline from "../timeline/FormationTimeline";
import InSlot from "../ui/InSlot";
import { t } from "../model/i18n";

/**
 * 타임라인 칸. 폰 가로에서는 화면 맨 아래 칸(slot)에 그리고, 손잡이로 내렸다 올린다.
 * fold: { down, toggle } · 나머지는 FormationTimeline 에 그대로
 */
const TimelineDock = ({ slot, fold, play, now, beat, ...timeline }) => (
  <InSlot slot={slot}>
    <div className={`fmTlDock${fold.down ? " fmTlDock--down" : ""}`}>
      <button
        type="button"
        className="fmTlDock__handle"
        onClick={fold.toggle}
        aria-label={fold.down ? t("타임라인 올리기") : t("타임라인 내리기")}
        aria-expanded={!fold.down}
      >
        {fold.down ? <IoChevronUp aria-hidden /> : <IoChevronDown aria-hidden />}
      </button>
      <FormationTimeline
        time={play.time}
        durationMs={play.endMs}
        loop={play.loop}
        activeIndex={now.index}
        onScrub={now.scrub}
        onSelect={now.select}
        tempoMarks={beat.tempoMarks}
        beatGrid={beat.grid}
        {...timeline}
      />
    </div>
  </InSlot>
);

export default TimelineDock;
