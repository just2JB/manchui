import React, { useEffect, useRef, useState } from "react";
import { IoVolumeHighOutline, IoVolumeLowOutline, IoVolumeMuteOutline } from "react-icons/io5";

/**
 * 볼륨 아이콘 버튼. 누르면 위로 슬라이더가 뜬다.
 * className: 버튼 모양 (재생 버튼 옆 자리에 맞춰 바깥에서 준다)
 */
const VolumeControl = ({ volume, onVolume, className = "" }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const lastRef = useRef(volume > 0 ? volume : 1);
  if (volume > 0) lastRef.current = volume;

  // 바깥을 누르거나 Esc 로 닫기
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Icon = volume <= 0 ? IoVolumeMuteOutline : volume < 0.5 ? IoVolumeLowOutline : IoVolumeHighOutline;

  return (
    <div className="fmVol" ref={wrapRef}>
      <button
        type="button"
        className={className}
        onClick={() => setOpen((v) => !v)}
        onDoubleClick={() => onVolume(volume > 0 ? 0 : lastRef.current)}
        aria-expanded={open}
        aria-label={`볼륨 ${Math.round(volume * 100)}`}
        title="볼륨 (두 번 누르면 음소거)"
      >
        <Icon aria-hidden />
      </button>
      {open ? (
        <div className="fmVol__pop" role="dialog" aria-label="볼륨">
          <input
            type="range"
            className="fmRate__slider fmVol__slider"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onVolume(Number(e.target.value))}
            aria-label="음악 볼륨"
          />
          <span className="fmVol__value">{Math.round(volume * 100)}</span>
        </div>
      ) : null}
    </div>
  );
};

export default VolumeControl;
