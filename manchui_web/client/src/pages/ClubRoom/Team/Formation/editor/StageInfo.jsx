import React from "react";
import LiveBeat from "../beat/LiveBeat";
import FocusOverlay from "./FocusOverlay";
import { t } from "../model/i18n";

/* 무대 위에 겹쳐 보이는 것들 */

/** 지금 대형의 번호와 이름. 이동 중에도 도착할 대형 이름을 바로 보여 주고, 이동 중인 것은 작은 표시로 */
export const NowName = ({ now }) => (
  <span className="fmPlayer__namePill" aria-live="polite">
    <span className="fmPlayer__nameIdx">
      {now.index + 1}
      <small> / {now.count}</small>
    </span>
    <strong key={now.label} className="fmPlayer__nameText">
      {now.label}
    </strong>
    {now.moving ? <span className="fmMovingTag">{t("이동 중")}</span> : null}
  </span>
);

/** 지금 대형의 메모. low: 좁은 화면에서 카운트 자리 아래로 (숫자가 나올 때마다 오르내리지 않게 켜 뒀는지로 정한다) */
export const NowNote = ({ now, low }) =>
  now.note ? (
    <p key={now.formation.id} className={`fmStageNote${low ? " fmStageNote--low" : ""}`} aria-live="polite">
      {now.note}
    </p>
  ) : null;

/** 전체 보기의 이름 · 재생 조절, 오른쪽 위 박자 카운트, 가운데 시작 카운트 */
export const StageStatus = ({ now, play, beat, focused }) => (
  <>
    {focused ? <FocusOverlay now={now} play={play} /> : null}
    <LiveBeat
      time={play.time}
      grid={beat.countGrid}
      variant={beat.display}
      enabled={beat.enabled}
      marked={beat.clicking}
      onOpen={beat.props.onOpen}
    />
    {play.counting ? (
      <div className="fmCountdown" role="status" aria-live="assertive">
        <span key={play.countdown} className="fmCountdown__num">
          {play.countdown}
        </span>
      </div>
    ) : null}
  </>
);
