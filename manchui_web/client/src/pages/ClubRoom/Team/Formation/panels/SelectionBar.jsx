import React, { useEffect, useState } from "react";
import {
  IoClipboardOutline,
  IoCopyOutline,
  IoExpandOutline,
  IoGridOutline,
  IoPersonOutline,
  IoReorderThreeOutline,
  IoRefreshOutline,
  IoSwapHorizontalOutline,
  IoSwapVerticalOutline,
} from "react-icons/io5";
import {
  SPACING_PRESETS,
  alignSelection,
  flipSelection,
  rotateSelection,
  selectionSpacing,
  selectionLineup,
  defaultSpacingAnchor,
  evenSpacing,
  setSpacing,
  swapSelection,
} from "../model/formationModel";
import { EditorSeat } from "../../../../Formation/helper/HelperSeat";
import { k, t } from "../model/i18n";

const TOOLS = {
  // 간격: 옆 사람과의 거리 (m). 열 때 지금 간격에서 시작
  spacing: { min: 0.3, max: 3, step: 0.05 },
  // 회전은 '칸' 단위: 1칸 = 시계 방향 다음 댄서 자리. 끄는 중엔 사이 값, 놓으면 가까운 칸으로
  rotate: { neutral: 0, step: 0.05 },
  // 정렬은 슬라이더 대신 버튼 줄
  align: { neutral: 0 },
};

const ALIGN_MODES = [
  { mode: "row", label: k("가로 한 줄") },
  { mode: "column", label: k("세로 한 줄") },
  { mode: "spreadX", label: k("가로 간격 맞춤") },
  { mode: "spreadY", label: k("세로 간격 맞춤") },
];

/**
 * 사람을 고르면 무대 아래쪽에 떠 있는 메뉴.
 * - 늘 있는 것: 위치 복사 · 붙여넣기 · 댄서 설정
 * - 두 명 이상: 간격(슬라이더 + 발안발 · 발발 · 발옆발 · 발옆옆발) · 회전(대형 자리를 따라 돌기: 슬라이더 + 한 칸씩) · 좌우 / 앞뒤 뒤집기
 *
 * 슬라이더는 열었을 때의 대형을 기준으로 값을 바로 적용한다.
 * 한 번 끌기 = 되돌리기 한 칸. 다른 곳에서 문서가 바뀌면(되돌리기 등) 슬라이더는 닫힌다.
 * seat: 도우미가 앉은 줄을 덮는 동안에는 여기로 옮겨 앉는다 (폰 세로)
 */
const SelectionBar = ({
  doc,
  index,
  ids,
  canPaste,
  onCopy,
  onPaste,
  onOpenDancer,
  onPreview,
  onFinish,
  onCommit,
  onAnimate,
  onTemplate,
  seat = false,
}) => {
  const multi = ids.length >= 2;
  // { kind, value, base, last, gestureStart, key }
  const [tool, setTool] = useState(null);
  // 위치 복사 · 붙여넣기 했다는 짧은 안내
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 1800);
    return () => clearTimeout(timer);
  }, [notice]);
  const selectionKey = `${index}:${ids.join(",")}`;

  // 대형 · 선택이 바뀌었거나 다른 곳에서 문서가 바뀌면 슬라이더를 닫는다
  if (tool && (tool.key !== selectionKey || tool.last !== doc || !multi)) {
    setTool(null);
  }
  const active = tool && tool.key === selectionKey && tool.last === doc && multi ? tool : null;
  // 가로줄로 섰을 때만: 같은 간격이면 발안발 · 발발 등, 다르면 "간격 고르게"
  const lineup = active?.kind === "spacing" ? selectionLineup(doc, index, ids) : null;

  const toggleTool = (kind) =>
    setTool(
      active?.kind === kind
        ? null
        : {
            kind,
            value:
              kind === "spacing"
                ? Math.round((selectionSpacing(doc, index, ids) ?? 1) * 20) / 20
                : TOOLS[kind].neutral,
            base: doc,
            last: doc,
            gestureStart: null,
            key: selectionKey,
            // 간격 기준 사람 (제자리 고정)
            anchor: kind === "spacing" ? defaultSpacingAnchor(doc, index, ids) : null,
          },
    );

  const count = ids.length;
  const apply = (base, kind, value) =>
    kind === "spacing" ? setSpacing(base, index, ids, value, active?.anchor) : rotateSelection(base, index, ids, value);
  // 회전 값은 -n ~ n 칸 안에서 돈다 (n칸 = 한 바퀴 = 제자리)
  const wrapSteps = (v) => {
    let w = v;
    while (w > count) w -= 2 * count;
    while (w < -count) w += 2 * count;
    return w;
  };

  const handleSlide = (raw) => {
    if (!active) return;
    const value = Number(raw);
    const next = apply(active.base, active.kind, value);
    onPreview(next);
    setTool({ ...active, value, last: next, gestureStart: active.gestureStart ?? doc });
  };
  const finishSlide = () => {
    if (!active?.gestureStart) return;
    if (active.kind === "rotate") {
      // 놓으면 가장 가까운 칸(댄서 자리)에 딱 맞춘다
      const value = Math.round(active.value);
      const next = apply(active.base, "rotate", value);
      onAnimate?.();
      onPreview(next);
      onFinish(active.gestureStart);
      setTool({ ...active, value, last: next, gestureStart: null });
      return;
    }
    onFinish(active.gestureStart);
    setTool({ ...active, gestureStart: null });
  };
  /** 회전 한 칸: 시계(+1) / 반시계(-1) */
  const rotateStep = (delta) => {
    if (!active) return;
    const value = wrapSteps(Math.round(active.value) + delta);
    const next = apply(active.base, "rotate", value);
    onAnimate?.();
    onCommit(next);
    setTool({ ...active, value, last: next, gestureStart: null });
  };

  /** 간격 바로 정하기 (발안발 · 발발 · 발옆발 · 발옆옆발) */
  const spacingTo = (value) => {
    if (!active) return;
    const next = setSpacing(active.base, index, ids, value, active.anchor);
    onAnimate?.();
    onCommit(next);
    setTool({ ...active, value, last: next, gestureStart: null });
  };

  /** 간격 고르게 (기준 사람은 제자리) */
  const evenOut = () => {
    if (!active) return;
    const next = evenSpacing(doc, index, ids, active.anchor);
    if (next === doc) return;
    onAnimate?.();
    onCommit(next);
    const value = Math.round((selectionSpacing(next, index, ids) ?? active.value) * 20) / 20;
    setTool({ ...active, value, base: next, last: next, gestureStart: null });
  };

  const alignBy = (mode) => {
    if (!active) return;
    const next = alignSelection(doc, index, ids, mode);
    if (next === doc) return;
    onAnimate?.();
    onCommit(next);
    setTool({ ...active, base: next, last: next, gestureStart: null });
  };

  const spec = active && active.kind !== "align"
    ? active.kind === "spacing"
      ? { ...TOOLS.spacing, max: Math.max(TOOLS.spacing.max, active.value) }
      : { ...TOOLS.rotate, min: -count, max: count }
    : null;
  const rounded = active ? Math.round(active.value) : 0;
  const label = active
    ? active.kind === "spacing"
      ? `${Number(active.value).toFixed(2)}m`
      : rounded === 0
        ? t("제자리")
        : rounded > 0
          ? t("시계 {n}칸", { n: rounded })
          : t("반시계 {n}칸", { n: -rounded })
    : "";

  return (
    <div className={`fmSelBar${multi ? "" : " fmSelBar--single"}`} role="toolbar" aria-label={t("고른 {n}명 메뉴", { n: ids.length })}>
      {notice ? (
        <div className="fmSelBar__notice" role="status">
          {notice}
        </div>
      ) : null}
      {active?.kind === "align" ? (
        <div className="fmSelBar__slider fmSelBar__align" role="group" aria-label={t("정렬")}>
          {ALIGN_MODES.map((m) => (
            <button key={m.mode} type="button" className="fmSelBar__alignBtn" onClick={() => alignBy(m.mode)}>
              {t(m.label)}
            </button>
          ))}
        </div>
      ) : active?.kind === "spacing" ? (
        // 간격: 위 줄 슬라이더, 아래 줄 기준 사람 · 바로 정하기 (한 줄에 다 넣으면 슬라이더가 찌그러진다)
        <div className="fmSelBar__slider fmSelBar__spacing">
          <div className="fmSelBar__line">
            <span className="fmSelBar__sliderName">{t("간격")}</span>
            <input
              type="range"
              className="fmSelBar__range"
              min={spec.min}
              max={spec.max}
              step={spec.step}
              value={active.value}
              onChange={(e) => handleSlide(e.target.value)}
              onPointerUp={finishSlide}
              onKeyUp={finishSlide}
              onBlur={finishSlide}
              aria-label={t("옆 사람과의 간격")}
            />
            <span className="fmSelBar__value">{label}</span>
          </div>
          <div className="fmSelBar__line fmSelBar__line--opts">
            <label className="fmSelBar__anchor" title={t("기준 사람은 제자리")}>
              <span>{t("기준")}</span>
              <select
                value={active.anchor ?? ""}
                onChange={(e) => setTool({ ...active, anchor: e.target.value })}
                aria-label={t("간격 기준 사람")}
              >
                {doc.dancers
                  .filter((d) => ids.includes(d.id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </label>
            {lineup === "uneven" ? (
              <button type="button" className="fmSelBar__alignBtn fmSelBar__even" onClick={evenOut} title={t("기준 사람은 제자리, 나머지를 같은 간격으로")}>
                {t("간격 고르게")}
              </button>
            ) : lineup === "even" ? (
              <div className="fmSelBar__presets" role="group" aria-label={t("간격 바로 정하기")}>
                {SPACING_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`fmSelBar__alignBtn${Math.abs(active.value - p.value) < 0.01 ? " fmSelBar__alignBtn--on" : ""}`}
                    onClick={() => spacingTo(p.value)}
                    title={t("옆 사람과 {value}m", { value: p.value })}
                  >
                    {t(p.label)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : active ? (
        <div className="fmSelBar__slider">
          <button
            type="button"
            className="fmSelBar__step"
            onClick={() => rotateStep(-1)}
            aria-label={t("반시계 방향으로 한 칸")}
            title={t("반시계 한 칸: 모두 앞 사람 자리로")}
          >
            <IoRefreshOutline aria-hidden className="fmSelBar__ccw" />
          </button>
          <input
            type="range"
            className="fmSelBar__range"
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={active.value}
            onChange={(e) => handleSlide(e.target.value)}
            onPointerUp={finishSlide}
            onKeyUp={finishSlide}
            onBlur={finishSlide}
            aria-label={t("회전 칸 수")}
          />
          <span className="fmSelBar__value">{label}</span>
          <button
            type="button"
            className="fmSelBar__step"
            onClick={() => rotateStep(1)}
            aria-label={t("시계 방향으로 한 칸")}
            title={t("시계 한 칸: 모두 다음 사람 자리로")}
          >
            <IoRefreshOutline aria-hidden />
          </button>
        </div>
      ) : null}

      <div className="fmSelBar__row">
        <span className="fmSelBar__count">{t("{n}명", { n: ids.length })}</span>
        {seat ? <EditorSeat className="fmSelBar__seat" /> : null}
        {multi ? (
          <>
            {/* 묶음: 떠 있는 막대에서는 그냥 한 줄, 폰 세로 아래 칸에서는 제목 붙은 묶음 */}
            <div className="fmSelBar__cat" role="group" aria-label={t("모양")}>
            <span className="fmSelBar__catName" aria-hidden>{t("모양")}</span>
            <BarButton spot="bar-spacing" icon={<IoExpandOutline />} label={t("간격")} on={active?.kind === "spacing"} onClick={() => toggleTool("spacing")} />
            {ids.length === 2 ? (
              // 두 명은 회전 = 자리 바꾸기
              <BarButton
                spot="bar-swap"
                icon={<IoRefreshOutline />}
                label={t("자리 바꾸기")}
                onClick={() => {
                  onAnimate?.();
                  onCommit(swapSelection(doc, index, ids));
                }}
              />
            ) : (
              <BarButton spot="bar-rotate" icon={<IoRefreshOutline />} label={t("회전")} on={active?.kind === "rotate"} onClick={() => toggleTool("rotate")} />
            )}
            <BarButton spot="bar-align" icon={<IoReorderThreeOutline />} label={t("정렬")} on={active?.kind === "align"} onClick={() => toggleTool("align")} />
            {onTemplate && ids.length >= 3 ? (
              <BarButton spot="bar-preset" icon={<IoGridOutline />} label={t("프리셋")} onClick={onTemplate} />
            ) : null}
            <BarButton
              spot="bar-flip"
              icon={<IoSwapHorizontalOutline />}
              label={t("좌우 뒤집기")}
              onClick={() => {
                onAnimate?.();
                onCommit(flipSelection(doc, index, ids, true));
              }}
            />
            <BarButton
              icon={<IoSwapVerticalOutline />}
              label={t("앞뒤 뒤집기")}
              onClick={() => {
                onAnimate?.();
                onCommit(flipSelection(doc, index, ids, false));
              }}
            />
            </div>
            <span className="fmSelBar__sep" aria-hidden />
          </>
        ) : null}
        <div className="fmSelBar__group" role="group" aria-label={t("위치")}>
          <span className="fmSelBar__groupName" aria-hidden>
            {t("위치")}
          </span>
          <BarButton
            spot="bar-copy"
            icon={<IoCopyOutline />}
            label={t("위치 복사#단추")}
            onClick={() => {
              onCopy();
              setNotice(t("{n}명 위치 복사 · 다른 대형에서 붙여넣기", { n: ids.length }));
            }}
          />
          <BarButton
            icon={<IoClipboardOutline />}
            label={t("위치 붙여넣기#단추")}
            disabled={!canPaste}
            onClick={() => {
              onPaste();
              setNotice(t("복사한 위치로 옮겼어요"));
            }}
          />
        </div>
        <div className="fmSelBar__cat" role="group" aria-label={t("댄서")}>
          <span className="fmSelBar__catName" aria-hidden>{t("댄서")}</span>
          <BarButton
            spot="dancer-set"
            icon={<IoPersonOutline />}
            label={t("댄서 설정#단추")}
            onClick={(e) => onOpenDancer(e.currentTarget.getBoundingClientRect())}
          />
        </div>
      </div>
    </div>
  );
};

/** spot: 도우미가 가리킬 이름 */
const BarButton = ({ icon, label, on, disabled, spot, onClick }) => (
  <button
    type="button"
    data-spot={spot}
    className={`fmSelBar__btn${on ? " fmSelBar__btn--on" : ""}`}
    onClick={onClick}
    disabled={disabled}
    aria-pressed={on ?? undefined}
    title={label}
  >
    <span className="fmSelBar__icon" aria-hidden>
      {icon}
    </span>
    <span className="fmSelBar__label">{label}</span>
  </button>
);

export default SelectionBar;
