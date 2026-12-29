import React from "react";
import { IoClose, IoPlayCircleOutline } from "react-icons/io5";
import { showClip } from "../../../../Formation/helper/helper";
import { LEVELS } from "../model/formationModel";
import { t } from "../model/i18n";

/** 3D 설정: 고른 사람들의 몸 높이 (서기 · 숙이기 · 앉기). 방향은 무대 위 원을 돌려서 정한다. pose: usePose 의 값 */
const PosePanel = ({ pose }) => (
  <div className="fm3dPose" data-spot="pose3d" role="dialog" aria-label={t("3D 설정")}>
    <div className="fm3dPose__head">
      <span className="fm3dPose__title">{pose.title}</span>
      <button type="button" className="fm3dPose__close" onClick={pose.close} aria-label={t("3D 설정 닫기")}>
        <IoClose aria-hidden />
      </button>
    </div>
    <div className="fmPose__levels" role="group" aria-label={t("몸 높이")}>
      {LEVELS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`fmPose__level${pose.level === value ? " fmPose__level--on" : ""}`}
          aria-pressed={pose.level === value}
          onClick={() => pose.changeLevel(value)}
        >
          {t(label)}
        </button>
      ))}
    </div>
    <div className="fm3dPose__foot">
      <p className="fm3dPose__hint">{t("돌려서 방향 바꾸기")}</p>
      <button type="button" className="fm3dPose__clip" onClick={() => showClip("pose")} aria-label={t("사용법 영상")} title={t("사용법 영상")}>
        <IoPlayCircleOutline aria-hidden />
      </button>
    </div>
  </div>
);

export default PosePanel;
