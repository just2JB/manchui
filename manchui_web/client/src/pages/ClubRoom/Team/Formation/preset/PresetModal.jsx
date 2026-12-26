import { useState } from "react";
import { createPortal } from "react-dom";
import { IoChevronForward, IoClose } from "react-icons/io5";
import { useBackdrop, useEscape } from "../ui/useDismiss";
import PresetDancers from "./PresetDancers";
import PresetPicker from "./PresetPicker";
import PresetPreview from "./PresetPreview";
import usePreset from "./usePreset";
import { t } from "../model/i18n";

/**
 * 프리셋 고르기: 미리보기와 고르기 칸을 넓은 화면과 폰 가로에서는 나란히, 폰 세로에서는 위아래로 놓는다.
 * - base · baseLabel: 앞 대형의 자리와 이름
 * - onlyIds: 있으면 고른 사람만 배치. 나머지는 지금 자리 그대로
 * - onConfirm(positions)
 */
export default function PresetModal({ doc, base, baseLabel, flipped, view3d, onlyIds, onConfirm, onClose }) {
  const preset = usePreset({ doc, base, onlyIds });
  const [dancersOpen, setDancersOpen] = useState(false);
  const { joined, only } = preset;
  const title = only ? t("고른 사람 프리셋 배치") : t("프리셋으로 대형 추가");

  useEscape(() => onClose());
  const backdrop = useBackdrop(onClose);

  return createPortal(
    <div className="fmPreset" role="presentation" {...backdrop}>
      <div className="fmPreset__dialog fmPs" role="dialog" aria-modal="true" aria-label={title}>
        <header className="fmPs__head">
          <div className="fmPs__title">
            <h2>{title}</h2>
            <span>{t("{n}명 참여", { n: joined.length })}</span>
          </div>
          <button type="button" className="fmIconBtn" onClick={onClose} aria-label={t("닫기")}>
            <IoClose aria-hidden />
          </button>
        </header>

        {doc.dancers.length === 0 ? (
          <p className="fmPreset__empty">{t("아직 댄서가 없어요")}</p>
        ) : (
          <div className="fmPs__body">
            <PresetPreview doc={doc} preset={preset} base={base} baseLabel={baseLabel} flipped={flipped} view3d={view3d} />
            <div className="fmPs__controls">
              {dancersOpen ? (
                <PresetDancers preset={preset} dancers={doc.dancers} onBack={() => setDancersOpen(false)} />
              ) : (
                <>
                  <PresetPicker preset={preset} />
                  {only ? null : (
                    <button type="button" className="fmPs__section fmPs__more" onClick={() => setDancersOpen(true)}>
                      <span className="fmPs__moreText">
                        <strong className="fmPs__label">{t("댄서 설정")}</strong>
                        <span className="fmPs__hint">
                          {[
                            t("{at}/{all}명 참여", { at: joined.length, all: doc.dancers.length }),
                            t("센터 {name}", { name: preset.center?.name ?? t("자동") }),
                          ].join(" · ")}
                        </span>
                      </span>
                      <IoChevronForward aria-hidden className="fmPs__moreIcon" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        <footer className="fmPs__foot">
          <button type="button" className="fmPs__btn" onClick={onClose}>
            {t("취소")}
          </button>
          <button
            type="button"
            className="fmPs__btn fmPs__btn--primary"
            disabled={!preset.item || joined.length === 0}
            onClick={() => onConfirm(preset.positions)}
          >
            {only ? t("이렇게 배치") : t("이 대형 추가")}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
