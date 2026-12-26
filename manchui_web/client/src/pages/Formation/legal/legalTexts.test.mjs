/** 약관 · 방침의 영어 번역이 한국어와 같은 짜임인지 (한쪽만 고친 것을 찾는다) */
import assert from "node:assert/strict";
import { test } from "node:test";

const shape = ({ title, effectiveDate, summary = [], sections }) => ({
  title: Boolean(title),
  date: Boolean(effectiveDate),
  summary: summary.length,
  sections: sections.map(({ id, blocks }) => [
    id,
    ...blocks.map(({ type, items, rows, columns }) =>
      [type, items?.map((item) => typeof item), columns?.length, rows?.map((row) => row.length)].flat(2).join(" "),
    ),
  ]),
});
const texts = (value) => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(texts) : []);

for (const name of ["privacy", "terms", "deleteAccount"]) {
  test(name, async () => {
    const { [name]: ko } = await import(`./ko/${name}.js`);
    const { [name]: en } = await import(`./en/${name}.js`);
    assert.deepEqual(shape(en), shape(ko));
    assert.deepEqual(texts(en).filter((text) => /[가-힣]/.test(text)), []);
    if (ko.effectiveDate) {
      const [y, m, d] = ko.effectiveDate.match(/\d+/g).map(Number);
      assert.equal(en.effectiveDate, new Date(y, m - 1, d).toLocaleDateString("en-US", { dateStyle: "long" }));
    }
  });
}
