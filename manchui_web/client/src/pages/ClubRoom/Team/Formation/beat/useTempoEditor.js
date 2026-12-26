import { useMemo, useRef, useState } from "react";
import useEvent from "../../../../../hooks/useEvent";
import { TEMPO_GAP_MS, cleanBpm, earliestBarOffset, gridSectionAt, sectionBarOffset, tempoGrid } from "../model/formationModel";
import { detectBeat } from "./beatDetect";
import { t } from "../model/i18n";

const IDLE = { analyzing: false, message: "" };

/**
 * 템포 구간 편집. i: 구간 번호 (0 = 곡 처음 bpm · beatOffsetMs, 1~ = tempoChanges[i - 1]).
 * 구간마다 BPM · 1박(곡 전체 기준 ms)이 따로 있어서, 한 구간을 고쳐도 다른 구간 박은 그대로다.
 *
 * getDoc: 가장 최신 문서 (분석하는 몇 초 사이 바뀌었을 수 있다) · onPatch: 그 문서에 넣는다
 * getTimeMs: 재생 위치 · getSource: 분석할 음원 (useChoreoAudio)
 */
export function useTempoEditor({ canEdit, getDoc, onPatch, getTimeMs, endMs, getSource }) {
  const [task, setTask] = useState(IDLE);
  const busyRef = useRef(false);
  const latest = useEvent(() => ({ endMs, getSource }));
  const allowed = useEvent(() => canEdit);
  const patch = useEvent(onPatch);

  const actions = useMemo(() => {
    const say = (message) => setTask((t) => (t.message === message ? t : { ...t, message }));
    const setSection = (doc, i, part) =>
      patch({ tempoChanges: doc.tempoChanges.map((c, k) => (k === i - 1 ? { ...c, ...part } : c)) });

    const removeSection = (i) => {
      if (!allowed() || i < 1) return;
      patch({ tempoChanges: getDoc().tempoChanges.filter((_, k) => k !== i - 1) });
    };

    const changeBpm = (value, i = 0) => {
      if (!allowed()) return;
      const doc = getDoc();
      const bpm = cleanBpm(value);
      if (value !== "" && value != null && bpm == null) {
        say(t("BPM은 30~300 사이로 넣어 주세요."));
        return;
      }
      say("");
      if (i === 0) {
        // 처음 템포를 지우면 구간도 의미가 없다
        if (bpm !== doc.bpm) patch({ bpm, ...(bpm ? {} : { tempoChanges: [] }) });
        return;
      }
      const c = doc.tempoChanges[i - 1];
      if (!bpm) removeSection(i);
      else if (c && bpm !== c.bpm) setSection(doc, i, { bpm, offsetMs: sectionBarOffset(c.offsetMs, c.atMs, bpm) });
    };

    /** 구간 i 의 1박을 offsetMs 자리로. 처음 구간은 그 앞 박들도 살리도록 맨 앞 8카운트로 당겨 둔다 */
    const setOne = (doc, i, offsetMs) => {
      if (i === 0) {
        patch({ beatOffsetMs: earliestBarOffset(offsetMs, doc.bpm) });
        return;
      }
      const c = doc.tempoChanges[i - 1];
      if (c) setSection(doc, i, { offsetMs: sectionBarOffset(offsetMs, c.atMs, c.bpm) });
    };
    /** 지금 재생 위치를 구간 i 의 1박으로 */
    const markBeatOne = (i = 0) => {
      const doc = getDoc();
      if (!allowed() || !doc.bpm) return;
      say("");
      setOne(doc, i, getTimeMs());
    };
    /** 구간 i 의 박만 deltaMs 만큼 */
    const nudgeBeat = (deltaMs, i = 0) => {
      const doc = getDoc();
      if (!allowed() || !doc.bpm) return;
      const from = i === 0 ? doc.beatOffsetMs : doc.tempoChanges[i - 1]?.offsetMs;
      if (from != null) setOne(doc, i, from + deltaMs);
    };

    /** 구간 i(1~) 시작(경계)을 atMs 로. 그 구간 1박은 곡 위 같은 자리에 둔다 */
    const moveSection = (i, atMs) => {
      const { tempoChanges } = getDoc();
      const c = tempoChanges[i - 1];
      if (!allowed() || !c) return;
      const at = Math.round(atMs);
      const before = i === 1 ? 0 : tempoChanges[i - 2].atMs;
      const after = tempoChanges[i]?.atMs ?? Infinity;
      if (at - before < TEMPO_GAP_MS || after - at < TEMPO_GAP_MS || at >= latest().endMs) {
        say(t("곡 처음 · 앞뒤 구간과 0.5초 넘게 떨어져야 해요."));
        return;
      }
      say("");
      setSection(getDoc(), i, { atMs: at, offsetMs: sectionBarOffset(c.offsetMs, at, c.bpm) });
    };

    /**
     * 재생 위치에서 구간을 나눈다. 처음엔 앞 구간 박을 이어받고(나누기만 해서는 안 틀어짐), 그 뒤로는 따로 고친다.
     * 새 구간의 번호를 준다 (못 나누면 null)
     */
    const addSection = () => {
      const { bpm, beatOffsetMs, tempoChanges } = getDoc();
      if (!allowed() || !bpm) return null;
      const atMs = Math.round(getTimeMs());
      const bounds = [0, ...tempoChanges.map((c) => c.atMs)];
      if (atMs >= latest().endMs || bounds.some((b) => Math.abs(b - atMs) < TEMPO_GAP_MS)) {
        say(t("곡 처음 · 다른 구간과 0.5초 넘게 떨어져야 해요."));
        return null;
      }
      const grid = tempoGrid(bpm, beatOffsetMs, tempoChanges);
      const sec = grid[gridSectionAt(atMs, grid)];
      const next = [...tempoChanges, { atMs, bpm: sec.bpm, offsetMs: sectionBarOffset(sec.offset, atMs, sec.bpm) }].sort(
        (a, b) => a.atMs - b.atMs,
      );
      say("");
      patch({ tempoChanges: next });
      return next.findIndex((c) => c.atMs === atMs) + 1;
    };

    /** 구간 i 의 템포를 음원에서 찾는다 */
    const analyze = async (i = 0) => {
      const { audioAssetId, tempoChanges } = getDoc();
      if (!allowed() || !audioAssetId || busyRef.current) return;
      const fromMs = i === 0 ? 0 : (tempoChanges[i - 1]?.atMs ?? 0);
      const toMs = tempoChanges[i]?.atMs ?? Infinity;
      busyRef.current = true;
      setTask({ analyzing: true, message: "" });
      let message = "";
      try {
        const result = await detectBeat(await latest().getSource(), { fromMs, toMs });
        if (!result) throw new Error("no beat");
        // 기다리는 사이 음원이나 그 구간이 바뀌었으면 버린다
        const now = getDoc();
        if (now.audioAssetId !== audioAssetId) message = "";
        else if (i === 0) {
          patch({ bpm: result.bpm, beatOffsetMs: earliestBarOffset(result.offsetMs, result.bpm) });
          message = t("{bpm} BPM · 빠르기가 다르면 ×2 · ÷2", { bpm: result.bpm });
        } else if (now.tempoChanges[i - 1]?.atMs === fromMs) {
          setSection(now, i, { bpm: result.bpm, offsetMs: sectionBarOffset(result.offsetMs, fromMs, result.bpm) });
          message = t("이 구간 {bpm} BPM · 빠르기가 다르면 ×2 · ÷2", { bpm: result.bpm });
        }
      } catch {
        // 기다리는 사이 음원이 바뀌었으면 알릴 것이 없다
        if (getDoc().audioAssetId === audioAssetId) message = t("음원을 분석하지 못했어요. BPM을 직접 넣어 주세요.");
      }
      busyRef.current = false;
      setTask({ analyzing: false, message });
    };

    return { changeBpm, markBeatOne, nudgeBeat, moveSection, addSection, removeSection, analyze };
  }, [allowed, getDoc, getTimeMs, latest, patch]);

  return { ...task, ...actions };
}
