import React, { useRef, useState } from "react";
import {
  IoChevronBack,
  IoChevronForward,
  IoClose,
  IoVolumeHighOutline,
  IoVolumeLowOutline,
  IoVolumeMuteOutline,
} from "react-icons/io5";

/** 좌우 버튼 한 번에 바뀌는 볼륨 (0~1) */
const VOLUME_STEP = 0.1;
const clampVolume = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;

/**
 * 볼륨 아이콘 버튼. 누르면 배속과 같은 말풍선: 좌우 버튼으로 10씩, 가운데를 누르면 음소거 · 되돌리기.
 * className: 버튼 모양 (재생 버튼 옆 자리에 맞춰 바깥에서 준다)
 */
const VolumeControl = ({ volume, onVolume, className = "" }) => {
  const [open, setOpen] = useState(false);
  const lastRef = useRef(volume > 0 ? volume : 1);
  if (volume > 0) lastRef.current = volume;

  const Icon = volume <= 0 ? IoVolumeMuteOutline : volume < 0.5 ? IoVolumeLowOutline : IoVolumeHighOutline;
  const percent = Math.round(volume * 100);

  return (
    <span className="fmLoopPop__wrap">
      <button
        type="button"
        className={className}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`볼륨 ${percent}`}
        title="볼륨"
      >
        <Icon aria-hidden />
      </button>
      {open ? (
        <span className="fmLoopPop" role="group" aria-label="볼륨">
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onVolume(clampVolume(volume - VOLUME_STEP))}
            disabled={volume <= 0}
            aria-label="작게"
          >
            <IoChevronBack aria-hidden />
          </button>
          <button
            type="button"
            className="fmLoopPop__btn"
            onClick={() => onVolume(volume > 0 ? 0 : lastRef.current)}
            title={volume > 0 ? "음소거" : "소리 켜기"}
            aria-label={`지금 볼륨 ${percent}, 눌러서 ${volume > 0 ? "음소거" : "소리 켜기"}`}
          >
            {volume > 0 ? percent : "음소거"}
          </button>
          <button
            type="button"
            className="fmLoopPop__icon"
            onClick={() => onVolume(clampVolume(volume + VOLUME_STEP))}
            disabled={volume >= 1}
            aria-label="크게"
          >
            <IoChevronForward aria-hidden />
          </button>
          <button type="button" className="fmLoopPop__icon" onClick={() => setOpen(false)} aria-label="닫기">
            <IoClose aria-hidden />
          </button>
        </span>
      ) : null}
    </span>
  );
};

export default VolumeControl;
