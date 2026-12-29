import React from "react";
import { IoOptionsOutline, IoPause, IoPlay } from "react-icons/io5";
import { formatTime } from "../model/formationModel";
import LiveTime from "./LiveTime";
import { CountQuick, LoopQuick, RateQuick } from "./QuickControls";
import RewindButton from "./RewindButton";
import VolumeControl from "./VolumeControl";
import { t } from "../model/i18n";

/**
 * 재생 화면의 재생 줄 (PC · 폰 가로). play: usePlayback 의 값
 * onOpenSettings: 재생 설정 창 (설정을 펼쳐 둘 자리가 없는 폰 가로에서만)
 */
const PlayerTransport = ({ play, settings, onOpenCount, onOpenSettings }) => {
  const { playing, counting, waiting } = play;
  return (
    <div className="fmPlayer__transport">
      <span className="fmPlayer__time">
        <LiveTime time={play.time} />
      </span>
      <div className="fmPlayer__buttons">
        <RateQuick {...settings} />
        <LoopQuick {...settings} />
        <RewindButton time={play.time} busy={playing || counting} className="fmPlayer__side" onClick={play.rewind} />
        <button
          type="button"
          data-spot="play"
          className={`fmPlayer__play${counting ? " fmPlayer__play--counting" : ""}${waiting ? " fmPlay--waiting" : ""}`}
          onClick={() => void play.toggle()}
          aria-label={playing ? t("일시정지") : counting ? t("카운트 취소") : t("재생")}
          title={t("재생 · 일시정지 (Space)")}
        >
          {playing || counting ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
        </button>
        <VolumeControl {...settings} className="fmPlayer__side" />
        <CountQuick countIn={settings.countIn} onOpen={onOpenCount} />
        {onOpenSettings ? (
          <button
            type="button"
            className="fmPlayer__side"
            data-spot="sound"
            onClick={onOpenSettings}
            aria-label={t("재생 설정 열기")}
            title={t("재생 설정")}
          >
            <IoOptionsOutline aria-hidden />
          </button>
        ) : null}
      </div>
      <span className="fmPlayer__time fmPlayer__time--end">{formatTime(play.endMs)}</span>
    </div>
  );
};

export default PlayerTransport;
