/** 사용법 영상의 그림이 지켜야 할 것. 대형 서비스와 동아리방의 테스트가 같이 쓴다 (helperClips.test.mjs · clubClips.test.mjs) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIP_H, CLIP_W, clipStep } from "./clipKit.js";

const shape = ({ d }, ms) => (typeof d === "string" ? d : d(ms));

/** @param {Record<string, import("./clipKit.js").Clip>} clips @param {{ ids: string[], order: string[], bit: (id: string) => number, jumps?: string[] }} how jumps: 되돌아가는 그림이 있는 영상 */
export function checkClips(clips, { ids, order, bit, jumps = [] }) {
  test("본 영상을 적어 두는 순서가 같다", () => {
    assert.deepEqual(order, ids);
    assert.equal(ids.reduce((sum, id) => sum + bit(id), 0), 2 ** ids.length - 1);
  });
  for (const id of ids) {
    const clip = clips[id];
    test(`${id}: 처음부터 끝까지 그릴 수 있는 모양이다`, () => {
      for (let ms = 0; ms <= clip.ms; ms += 20) {
        clip.layers.forEach((layer, i) => {
          const d = shape(layer, ms);
          assert.match(d, /^M[-\d. MLQHVZhvaclz]*$/, `${id} ${i} ${ms}: ${d}`);
          for (const [, x, y] of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)) {
            assert.ok(Number(x) >= -12 && Number(x) <= CLIP_W + 12 && Number(y) >= -12 && Number(y) <= CLIP_H + 12, `${id} ${i} ${ms}: ${x} ${y}`);
          }
        });
      }
    });
    test(`${id}: 끝나면 처음과 같은 모양이라 이어진다`, () => {
      clip.layers.forEach((layer, i) => assert.equal(shape(layer, clip.ms), shape(layer, 0), `${id} ${i}`));
    });
    test(`${id}: 단계가 차례대로다`, () => {
      const { steps, ms } = clip;
      assert.equal(steps[0].at, 0);
      steps.forEach(({ at, still }, i) => {
        const next = steps[i + 1]?.at ?? ms;
        assert.ok(still > at && still < next && at < next, `${id} ${i}`);
        assert.equal(clipStep(clip, at), i);
        assert.equal(clipStep(clip, still), i);
      });
    });
  }
  test("움직이는 겹은 한 프레임에 멀리 뛰지 않는다", () => {
    for (const id of ids.filter((one) => !jumps.includes(one))) {
      clips[id].layers.forEach((layer, i) => {
        if (typeof layer.d === "string" || !layer.fill || layer.stroke) return;
        for (let ms = 16; ms <= clips[id].ms; ms += 16) {
          const [a, b] = [shape(layer, ms - 16), shape(layer, ms)].map((d) => /^M(-?[\d.]+) (-?[\d.]+)/.exec(d).slice(1).map(Number));
          const gone = [a, b].some(([x, y]) => x === 0 && y === 0);
          assert.ok(gone || Math.hypot(a[0] - b[0], a[1] - b[1]) < 9, `${id} ${i} ${ms}: ${a} → ${b}`);
        }
      });
    }
  });
}
