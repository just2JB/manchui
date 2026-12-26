import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SITE_URL, formationHtml, seoFor, withSeo } from "./seoPages.js";

test("주소마다 제목 · 대표 주소", () => {
  assert.equal(seoFor("/").url, `${SITE_URL}/`);
  assert.match(seoFor("/join/").title, /^가입 신청/);
  assert.equal(seoFor("/join/").url, `${SITE_URL}/join`);
  assert.equal(seoFor("/contact?from=nav").url, `${SITE_URL}/contact`);
});

test("목록에 없는 주소는 가까운 윗 주소 정보, 대표 주소는 그대로", () => {
  const form = seoFor("/join/form");
  assert.match(form.title, /^가입 신청/);
  assert.equal(form.url, `${SITE_URL}/join/form`);
  assert.equal(seoFor("/nope").title, seoFor("/").title);
});

const sample = `<head>
    <title>옛 제목</title>
    <meta
      name="description"
      content="옛 설명"
    />
    <link rel="canonical" href="https://maaaaaaanchui.com/" />
    <meta property="og:title" content="옛" />
    <meta
      property="og:description"
      content="옛"
    />
    <meta property="og:url" content="https://maaaaaaanchui.com/" />
</head>`;

test("index.html 의 태그를 바꾼다 (여러 줄 meta 도)", () => {
  const out = withSeo(sample, { ...seoFor("/join"), title: 'A & "B" <C>' });
  assert.match(out, /<title>A &amp; &quot;B&quot; &lt;C><\/title>/);
  assert.match(out, /href="https:\/\/www\.maaaaaaanchui\.com\/join"/);
  assert.match(out, /property="og:url" content="https:\/\/www\.maaaaaaanchui\.com\/join"/);
  assert.match(out, /name="description"\s+content="한양대학교 ERICA/);
  assert.doesNotMatch(out, /옛/);
});

test("바꿀 태그가 없으면 멈춘다", () => {
  assert.throws(() => withSeo("<head><title>x</title></head>", seoFor("/")));
});

test("대형 서비스의 HTML 에는 만취의 이름 · 주소 그림이 없다", async () => {
  const index = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const out = formationHtml(index);
  assert.doesNotMatch(out, /만취|동아리|og-image|manifest/);
  assert.match(out, /<title>FormPlay<\/title>/);
  assert.equal(out.match(/<title>/g).length, 1);
  assert.match(out, /<div id="root"><\/div>/);
  assert.match(out, /src="\/src\/main\.jsx"/);
  assert.throws(() => formationHtml("<head></head>"));
});
