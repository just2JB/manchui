import React, { useMemo, useState } from "react";
import { IoCubeOutline } from "react-icons/io5";
import { TbArrowsMaximize, TbArrowsMinimize } from "react-icons/tb";
import { SPACING_PRESETS } from "../model/formationModel";
import { fixedFrames } from "../model/stageFrames";
import FormationStage from "../stage/FormationStage";
import Formation3DBoundary from "../stage3d/Formation3DBoundary";
import { t } from "../model/i18n";

const Formation3D = React.lazy(() => import("../stage3d/Formation3D"));

const NOBODY = new Set();

/** 무대 왼쪽 아래: 간격 좁히기 · 넓히기. 숫자를 누르면 원래대로 */
function SpacingPill({ spacing }) {
  const step = (by, Icon, label, enabled) => (
    <button type="button" className="fmPs__spreadBtn" onClick={() => spacing.step(by)} disabled={!enabled} aria-label={label} title={label}>
      <Icon aria-hidden />
    </button>
  );
  return (
    <div className="fmPs__spread" role="group" aria-label={t("간격")}>
      {step(-1, TbArrowsMinimize, t("간격 좁히기"), spacing.canNarrow)}
      <button
        type="button"
        className="fmPs__spreadValue"
        onClick={spacing.reset}
        disabled={spacing.original}
        title={t("원래 간격으로")}
        aria-label={t("간격 {label}, 누르면 원래대로", { label: spacing.label })}
      >
        {spacing.label}
      </button>
      {step(1, TbArrowsMaximize, t("간격 넓히기"), spacing.canWiden)}
    </div>
  );
}

/**
 * 프리셋 창의 미리보기: 실제 무대에 놓인 모습 · 간격 · 앞 대형과 비교. 사람을 누르면 센터가 된다.
 * view3d: 3D 로 시작
 */
export default function PresetPreview({ doc, preset, base, baseLabel, flipped, view3d }) {
  const [show3d, setShow3d] = useState(view3d);
  const [compare, setCompare] = useState(true);
  const { item, positions, spacing, pickCenter } = preset;
  const frames = useMemo(() => fixedFrames(positions), [positions]);
  const centerId = preset.center?.id;
  const selectedIds = useMemo(() => (centerId ? new Set([centerId]) : NOBODY), [centerId]);
  const ghost = compare ? base : null;

  return (
    <section className="fmPs__preview" aria-label={t("미리보기")}>
      <div className="fmPs__stage fmPreset__stage">
        {show3d ? (
          <Formation3DBoundary>
            <Formation3D
              stage={doc.stage}
              dancers={doc.dancers}
              frames={frames}
              ghost={ghost}
              selectedIds={selectedIds}
              onSelect={pickCenter}
            />
          </Formation3DBoundary>
        ) : (
          <FormationStage
            stage={doc.stage}
            dancers={doc.dancers}
            frames={frames}
            ghost={ghost}
            flipped={flipped}
            selectedIds={selectedIds}
            onSelectionChange={(ids) => pickCenter([...ids][0] ?? null)}
          />
        )}
        <button
          type="button"
          className={`fmPs__view3d${show3d ? " fmPs__view3d--on" : ""}`}
          aria-pressed={show3d}
          onClick={() => setShow3d((v) => !v)}
          title={t("3D 로 보기")}
        >
          <IoCubeOutline aria-hidden /> 3D
        </button>
        <SpacingPill spacing={spacing} />
      </div>

      {spacing.even ? (
        <div className="fmPs__gaps" role="group" aria-label={t("가로 간격")}>
          {SPACING_PRESETS.map(({ label, value }) => {
            const on = spacing.gap === value;
            return (
              <button
                key={value}
                type="button"
                className={`fmPs__gap${on ? " fmPs__gap--on" : ""}`}
                aria-pressed={on}
                onClick={() => spacing.setGap(on ? null : value)}
                title={t("옆 사람과 {value}m", { value })}
              >
                {t(label)}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="fmPs__caption">
        <span className="fmPs__captionText">
          {compare ? <span className="fmPs__from">{baseLabel} →</span> : null}
          <strong>{item ? [item.presetLabel, item.label].filter(Boolean).join(" · ") : "—"}</strong>
        </span>
        <button
          type="button"
          className={`fmPs__toggle${compare ? " fmPs__toggle--on" : ""}`}
          aria-pressed={compare}
          onClick={() => setCompare((v) => !v)}
        >
          {t("이전 대형과 비교")}
        </button>
      </div>
    </section>
  );
}
