import { useMemo, useState } from "react";
import { presetCatalog, spotsSpacingEven } from "../model/formationModel";
import { findPreset, placePreset } from "../model/presetPlace";

/** 간격 (%): 100 이 프리셋 그대로 */
const PERCENT = { min: 10, max: 300, step: 10 };
const ORIGINAL = { percent: 100, gap: null };

/**
 * 프리셋 창에서 고르고 있는 것: 참여하는 사람 · 배치 · 센터 · 간격과, 그대로 넣었을 때의 자리(positions).
 * - base: 앞 대형의 자리 (고른 사람만 옮길 때는 지금 대형)
 * - onlyIds: 고른 사람만 배치할 때 그 사람들. 아니면 null
 */
export default function usePreset({ doc, base, onlyIds }) {
  const { stage, dancers } = doc;
  const only = onlyIds != null;
  const [pickedIds, setPickedIds] = useState(() => dancers.map((d) => d.id));
  const [choice, setChoice] = useState({ categoryId: null, itemKey: null });
  const [centerPick, setCenterPick] = useState(null);
  /** gap: 옆 사람과의 가로 간격(m). 정하면 % 대신 쓴다 */
  const [spacing, setSpacing] = useState(ORIGINAL);

  const joinedIds = useMemo(() => new Set(onlyIds ?? pickedIds), [onlyIds, pickedIds]);
  const joined = useMemo(() => dancers.filter((d) => joinedIds.has(d.id)), [dancers, joinedIds]);
  const rest = useMemo(() => dancers.filter((d) => !joinedIds.has(d.id)), [dancers, joinedIds]);
  const withSides = !only && rest.length > 0 && joined.length > 0;
  const catalog = useMemo(() => presetCatalog(joined.length, stage, { withSides }), [joined.length, stage, withSides]);
  const { item, category } = useMemo(() => findPreset(catalog, choice), [catalog, choice]);
  const centerId = centerPick && joinedIds.has(centerPick) ? centerPick : null;
  const { percent, gap } = spacing;
  const positions = useMemo(
    () => placePreset({ item, stage, base, joined, rest, centerId, spread: percent / 100, gap, only }),
    [item, stage, base, joined, rest, centerId, percent, gap, only],
  );

  const allJoined = rest.length === 0;
  return {
    only,
    joined,
    allJoined,
    isJoined: (id) => joinedIds.has(id),
    toggleJoined: (id) => setPickedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    toggleAll: () => setPickedIds(allJoined ? [] : dancers.map((d) => d.id)),

    catalog,
    item,
    category,
    pickCategory: (c) => setChoice({ categoryId: c.id, itemKey: c.items[0].key }),
    pickItem: (itemKey) => setChoice((prev) => ({ ...prev, itemKey })),

    center: centerId ? joined.find((d) => d.id === centerId) : null,
    /** 무대 가운데 앞에 세울 사람. 참여하지 않는 사람이나 빈 곳(null)이면 푼다 */
    pickCenter: (id) => setCenterPick(id && joinedIds.has(id) ? id : null),

    positions,
    spacing: {
      label: gap ? `${gap}m` : `${percent}%`,
      original: percent === 100 && !gap,
      canNarrow: gap != null || percent > PERCENT.min,
      canWiden: gap != null || percent < PERCENT.max,
      step: (by) =>
        setSpacing({ percent: Math.min(PERCENT.max, Math.max(PERCENT.min, (gap ? 100 : percent) + by * PERCENT.step)), gap: null }),
      reset: () => setSpacing(ORIGINAL),
      gap,
      setGap: (next) => setSpacing((prev) => ({ ...prev, gap: next })),
      /** 옆 사람과의 간격이 고른 배치만 가로 간격을 정할 수 있다 */
      even: item != null && spotsSpacingEven(item.spots),
    },
  };
}
