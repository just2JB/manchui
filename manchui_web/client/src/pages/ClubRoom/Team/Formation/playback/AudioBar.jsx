import React from "react";
import {
  IoMusicalNotes,
  IoOptionsOutline,
  IoPause,
  IoPlay,
  IoRepeat,
  IoStopwatchOutline,
} from "react-icons/io5";
import { formatRate, formatTime } from "../model/formationModel";
import LiveTime from "./LiveTime";
import RewindButton from "./RewindButton";
import { LoopQuick, RateQuick } from "./QuickControls";
import useChoreoAudios from "./useChoreoAudios";
import VolumeControl from "./VolumeControl";
import { t } from "../model/i18n";

/**
 * 편집 화면의 재생 줄: 시간 · 재생 버튼 · 볼륨 · 음원 이름 (누르면 재생 설정 창).
 * play: usePlayback 의 값 · settings: 재생 설정 (Editor.jsx) · quick: 넓은 화면은 배속 · 구간 반복을 재생 줄에 바로
 */
const AudioBar = ({
  choreoId,
  canEdit,
  assetId,
  audioStatus,
  play,
  settings,
  settingsOpen,
  onOpenSettings,
  quick = false,
}) => {
  // waiting: 재생 준비 중 (버튼에 도는 표시)
  const { time, playing, counting, waiting } = play;
  const { rate, loop, countIn } = settings;
  const { assets } = useChoreoAudios(choreoId);
  const current = assets.find((a) => a._id === assetId);
  const currentLabel = current ? current.title || current.originalName : assetId ? t("음원") : null;
  const statusText =
    audioStatus === "loading" ? t("불러오는 중…") : audioStatus === "error" ? t("음원을 불러오지 못했어요") : null;

  return (
    <div className="fmAudio">
      <span className="fmAudio__time">
        <LiveTime time={time} /> <span>/ {formatTime(play.endMs)}</span>
      </span>

      <div className="fmAudio__controls">
        {/* 재생 버튼이 가운데 오게 양쪽에 하나씩: 왼쪽 구간 반복, 오른쪽 배속 */}
        {quick ? <LoopQuick {...settings} /> : null}
        <RewindButton time={time} busy={playing || counting} className="fmAudio__rewind" onClick={play.rewind} />
        <button
          type="button"
          data-spot="play"
          className={`fmAudio__play${counting ? " fmAudio__play--counting" : ""}${waiting ? " fmPlay--waiting" : ""}`}
          onClick={() => void play.toggle()}
          aria-label={playing ? t("일시정지") : counting ? t("카운트 취소") : t("재생")}
          title={playing ? t("일시정지 (Space)") : counting ? t("카운트 취소 (Space)") : t("재생 (Space)")}
        >
          {playing || counting ? <IoPause aria-hidden /> : <IoPlay aria-hidden />}
        </button>
        <VolumeControl {...settings} className="fmAudio__rewind" />
        {quick ? <RateQuick {...settings} /> : null}
      </div>

      <div className="fmAudio__pick">
        <button
          type="button"
          data-spot="sound"
          className={`fmAudio__track${assetId ? " fmAudio__track--on" : ""}`}
          onClick={onOpenSettings}
          aria-expanded={settingsOpen}
          title={t("재생 설정 (음원 · 배속 · 반복 구간 · 카운트다운)")}
          aria-label={t("재생 설정 열기")}
        >
          <IoMusicalNotes aria-hidden />
          <span className="fmAudio__trackName">
            {statusText ?? currentLabel ?? (canEdit ? t("음원 연결") : t("음원 없음"))}
          </span>
          {rate !== 1 ? <span className="fmAudio__chip">{formatRate(rate)}</span> : null}
          {loop.on && loop.start != null && loop.end != null ? (
            <span className="fmAudio__chip" aria-label={t("구간 반복 중")}>
              <IoRepeat aria-hidden />
            </span>
          ) : null}
          {countIn.on ? (
            <span className="fmAudio__chip" aria-label={t("{text} 카운트", { text: countIn.text })}>
              <IoStopwatchOutline aria-hidden />
              {countIn.text}
            </span>
          ) : null}
          {/* 눌러서 배속·반복·카운트를 바꿀 수 있다는 표시 */}
          <span className="fmAudio__gear" aria-hidden="true">
            <IoOptionsOutline />
          </span>
        </button>
      </div>
    </div>
  );
};

export default AudioBar;
