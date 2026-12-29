import React, { useRef } from "react";
import usePopover from "../ui/usePopover";
import { IoVolumeHighOutline, IoVolumeLowOutline, IoVolumeMuteOutline } from "react-icons/io5";
import { t } from "../model/i18n";

/**
 * 볼륨 아이콘 버튼. 누르면 위로 슬라이더가 뜬다.
 * className: 버튼 모양 (재생 버튼 옆 자리에 맞춰 바깥에서 준다)
 */
const VolumeControl = ({ volume, onVolume, className = "" }) => {
  const { open, setOpen, wrapRef } = usePopover();
  const lastRef = useRef(volume > 0 ? volume : 1);
  if (volume > 0) lastRef.current = volume;

  const Icon = volume <= 0 ? IoVolumeMuteOutline : volume < 0.5 ? IoVolumeLowOutline : IoVolumeHighOutline;

  return (
    <div className="fmVol" ref={wrapRef}>
      <button
        type="button"
        className={className}
        data-spot="volume"
        onClick={() => setOpen((v) => !v)}
        onDoubleClick={() => onVolume(volume > 0 ? 0 : lastRef.current)}
        aria-expanded={open}
        aria-label={t("볼륨 {n}", { n: Math.round(volume * 100) })}
        title={t("볼륨 (두 번 누르면 음소거)")}
      >
        <Icon aria-hidden />
      </button>
      {open ? (
        <div className="fmVol__pop" role="dialog" aria-label={t("볼륨")}>
          <input
            type="range"
            className="fmRate__slider fmVol__slider"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            aria-label={t("음악 볼륨")}
          />
          <span className="fmVol__value">{Math.round(volume * 100)}</span>
        </div>
      ) : null}
    </div>
  );
};

export default VolumeControl;
